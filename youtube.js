import { Innertube, Log } from 'youtubei.js';

Log.setLevel(Log.Level.NONE);
const t = (...args) => globalThis.voceroI18n?.t(...args) ?? args[0];

// Acepta la URL del directo (watch, live, shorts, youtu.be o YouTube Studio).
export function parseYoutubeUrl(input) {
  const value = String(input ?? '').trim();
  return value.match(/(?:youtube\.com\/(?:watch\?(?:[^#\s]*&)?v=|live\/|shorts\/|video\/)|youtu\.be\/)([\w-]{11})(?![\w-])/)?.[1] ?? null;
}

function toComment(item) {
  const author = item.author ?? {};
  // Los emojis se omiten; solo se lee el texto.
  const text = (item.message?.runs ?? []).filter((run) => !run.emoji).map((run) => run.text).join('');
  // La insignia de miembro es la única con imagen propia del canal.
  const member = [...(author.badges ?? [])].some((badge) => badge.custom_thumbnail?.length);
  return {
    platform: 'youtube',
    name: (author.name ?? t('alguien')).replace(/^@/, ''),
    text,
    member,
    moderator: Boolean(author.is_moderator),
  };
}

export function createYoutube({ onComment, onStatus, log }) {
  let client = null;
  let chat = null;
  let target = null;
  let timer = null;
  let retries = 0;
  let generation = 0; // descarta lo que llegue de conexiones anteriores

  function close() {
    generation += 1;
    clearTimeout(timer);
    chat?.stop();
    chat = null;
  }

  function stop(message) {
    target = null;
    close();
    onStatus('off', message);
  }

  function retry(reason) {
    close();
    if (retries >= 10) return stop(t('{reason}. No se pudo reconectar; pulsa Conectar', { reason }));
    const wait = Math.min(5 * 2 ** retries, 60);
    retries += 1;
    onStatus('connecting', t('{reason}. Reintento {n} en {s} s…', { reason, n: retries, s: wait }));
    timer = setTimeout(() => open(true), wait * 1000);
  }

  async function open(isRetry) {
    close();
    const current = generation;
    const stale = () => current !== generation;
    onStatus('connecting', t('Conectando con YouTube…'));
    try {
      client ??= await Innertube.create();
      const info = await client.getInfo(target);
      if (stale()) return;
      if (!info?.livechat || !(info.basic_info.is_live || info.basic_info.is_upcoming)) {
        return stop(t(isRetry ? 'El live de YouTube terminó' : 'Ese enlace no es un directo con chat'));
      }

      const since = Date.now();
      const seen = new Set();
      chat = info.getLiveChat();
      let filtered = false;
      chat.on('start', () => {
        if (stale()) return;
        if (filtered) return;
        filtered = true;
        chat.applyFilter('LIVE_CHAT'); // todo el chat, no solo los "destacados"
        retries = 0;
        onStatus('on', t('Conectado a YouTube: {title}', { title: info.basic_info.title }));
      });
      chat.on('chat-update', (action) => {
        if (stale() || action.type !== 'AddChatItemAction') return;
        const item = action.item;
        if (item?.type !== 'LiveChatTextMessage' && item?.type !== 'LiveChatPaidMessage') return;
        // No se lee el historial ni los mensajes repetidos.
        if (item.timestamp < since || seen.has(item.id)) return;
        seen.add(item.id);
        if (seen.size > 500) seen.delete(seen.values().next().value);
        onComment(toComment(item));
      });
      chat.on('error', (err) => { if (!stale()) log('Error del chat de YouTube:', err?.message ?? err); });
      chat.on('end', () => { if (!stale()) retry(t('YouTube cerró el chat')); });
      chat.start();
    } catch (err) {
      if (stale()) return;
      log('Fallo al conectar con YouTube:', err?.message ?? err);
      retry(t('No se pudo conectar con YouTube'));
    }
  }

  return {
    connect(videoId) {
      target = videoId;
      retries = 0;
      return open(false);
    },
    disconnect: () => stop(t('YouTube desconectado')),
  };
}

// Acepta @canal, el nombre o la URL del canal.
export function parseChannel(input) {
  const value = String(input ?? '').trim();
  const path = value.match(/youtube\.com\/(@[^/?#\s]+|channel\/[\w-]+|c\/[^/?#\s]+)/)?.[1]
    ?? (/^@?[^/?#\s:]{3,60}$/.test(value) ? `@${value.replace(/^@/, '')}` : null);
  return path ? `https://www.youtube.com/${path}` : null;
}

// Directos que el canal tiene activos ahora mismo (los ocultos no aparecen).
let searchClient = null;
export async function findLives(channelUrl) {
  searchClient ??= await Innertube.create();
  const endpoint = await searchClient.resolveURL(channelUrl);
  // Algunos canales responden con una redirección (…/channel/UC…) en lugar del identificador.
  let id = endpoint.payload.browseId ?? endpoint.payload.url?.match(/\/channel\/(UC[\w-]+)/)?.[1];
  if (!id && endpoint.payload.url) id = (await searchClient.resolveURL(endpoint.payload.url)).payload.browseId;
  if (!id) throw new Error('no se encontró el canal');
  const channel = await searchClient.getChannel(id);
  if (!channel.has_live_streams) return [];
  const tab = await channel.getLiveStreams();
  const isLive = (item) => item.is_live || item.content_image?.overlays?.some((overlay) =>
    overlay.badges?.some((badge) => badge.badge_style === 'THUMBNAIL_OVERLAY_BADGE_STYLE_LIVE'));
  return [...(tab.page.contents_memo?.get('LockupView') ?? []), ...tab.videos]
    .filter(isLive)
    .map((item) => item.content_id ?? item.video_id ?? item.id)
    .filter((id, i, all) => /^[\w-]{11}$/.test(id) && all.indexOf(id) === i)
    .slice(0, 10);
}
