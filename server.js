import { createServer } from 'node:http';
import { appendFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { format } from 'node:util';
import { TikTokLiveConnection, WebcastEvent, ControlEvent, UserOfflineError, RoomIdRouteConfig } from 'tiktok-live-connector';
import { MsEdgeTTS, OUTPUT_FORMAT } from 'msedge-tts';
import { createYoutube, parseYoutubeUrl, parseChannel, findLives } from './youtube.js';
import { createTwitch, parseTwitchChannel } from './twitch.js';
import { findUpdate } from './updates.js';
import './public/i18n.js';

const PORT = Number(process.env.PORT) || 3000;
// La app pasa el idioma del sistema; con npm start se toma el de la configuración regional.
const { voceroI18n } = globalThis;
voceroI18n.lang = voceroI18n.of(process.env.VOCERO_LANG || Intl.DateTimeFormat().resolvedOptions().locale);
const { t, lang } = voceroI18n;
// El respaldo de Euler para buscar la sala es de pago: sin plan solo añade errores.
RoomIdRouteConfig.skipFetchRoomIdFromEulerRoute = !process.env.EULER_API_KEY;

const HOSTS = new Set([`localhost:${PORT}`, `127.0.0.1:${PORT}`]);

// La app de escritorio lo pone en su carpeta de datos: la del programa es de solo lectura.
const LOG_FILE = process.env.VOCERO_LOG || new URL('./tts.log', import.meta.url);

function log(...args) {
  const line = `${new Date().toLocaleString('sv')} ${format(...args)}`;
  console.log(line);
  try { appendFileSync(LOG_FILE, line + '\n'); } catch {}
}

process.on('uncaughtException', (err) => log('Error no controlado:', err));
process.on('unhandledRejection', (err) => log('Promesa rechazada:', err));
process.on('exit', (code) => log(`Servidor cerrado (código ${code})`));
for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(signal, () => { log('Señal', signal); process.exit(0); });

const clients = new Set();
let connection = null;
let status = { state: 'off', message: t('Desconectado') };

function send(event, data) {
  for (const res of clients) res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
}

const history = []; // últimos comentarios, para la ventana del chat
const recent = new Map();
let blocked = []; // palabras que manda el panel

function publish(comment) {
  // El mismo comentario puede llegar por dos directos que comparten chat.
  const now = Date.now();
  for (const [key, time] of recent) if (now - time > 10_000) recent.delete(key);
  const key = `${comment.platform ?? 'tiktok'}|${comment.name}|${comment.text}`;
  if (recent.has(key)) return;
  recent.set(key, now);

  const full = `${comment.name} ${comment.text}`.toLowerCase();
  const entry = { platform: 'tiktok', ...comment, time: now, blocked: blocked.some((w) => full.includes(w)) };
  history.push(entry);
  if (history.length > 50) history.shift();
  send('comment', entry);
}

function setStatus(state, message) {
  status = { state, message };
  log(message);
  send('status', status);
}

function toComment(data) {
  const user = data.user ?? {};
  const identity = data.userIdentity ?? {};
  const followStatus = Number(user.followInfo?.followStatus ?? user.followStatus ?? 0);
  return {
    user: user.uniqueId ?? user.displayId ?? '',
    name: user.nickname || user.uniqueId || t('alguien'),
    text: data.comment ?? data.content ?? '',
    follower: Boolean(identity.isFollowerOfAnchor || identity.isMutualFollowingWithAnchor || followStatus > 0),
    moderator: Boolean(identity.isModeratorOfAnchor),
  };
}

let target = null; // usuario al que se quiere seguir conectado
let retryTimer = null;
let retries = 0;
let lastData = 0;
let roomId = ''; // sala ya encontrada, para no buscarla otra vez al reconectar

async function closeConnection() {
  const old = connection;
  connection = null;
  if (old) await old.disconnect().catch(() => {});
}

async function disconnect() {
  target = null;
  clearTimeout(retryTimer);
  await closeConnection();
}

async function reconnect(reason) {
  if (!target) return;
  clearTimeout(retryTimer);
  await closeConnection();
  if (!target) return;
  if (retries >= 10) {
    target = null;
    return setStatus('off', t('{reason}. No se pudo reconectar; pulsa Conectar', { reason }));
  }
  // Espera creciente para no agotar el límite del servidor de firmas.
  const wait = Math.min(5 * 2 ** retries, 60);
  retries += 1;
  setStatus('connecting', t('{reason}. Reintento {n} en {s} s…', { reason, n: retries, s: wait }));
  retryTimer = setTimeout(() => open(target, true), wait * 1000);
}

async function connect(username) {
  await disconnect();
  target = username;
  retries = 0;
  roomId = '';
  await open(username, false);
}

async function open(username, isRetry) {
  await closeConnection();
  if (target !== username) return;
  // processInitialData: false evita leer el historial del chat al conectar.
  const current = new TikTokLiveConnection(username, {
    processInitialData: false,
    apiKey: process.env.EULER_API_KEY || undefined,
  });
  connection = current;
  const active = () => connection === current;

  current.on(WebcastEvent.CHAT, (data) => active() && publish(toComment(data)));
  current.on(ControlEvent.DECODED_DATA, () => { lastData = Date.now(); });
  current.on(WebcastEvent.STREAM_END, () => {
    if (!active()) return;
    disconnect();
    setStatus('off', t('El live terminó'));
  });
  current.on(ControlEvent.DISCONNECTED, ({ code, reason } = {}) => {
    if (!active()) return;
    log(`TikTok cerró la conexión (código ${code ?? '?'} ${reason ?? ''})`);
    reconnect(t('Se perdió la conexión'));
  });
  current.on(ControlEvent.ERROR, (err) => log('Error de TikTok:', err?.info ?? '', err?.exception ?? err));

  setStatus('connecting', t('Conectando con @{user}…', { user: username }));
  try {
    const state = await current.connect(isRetry && roomId ? roomId : undefined);
    if (!active()) return;
    retries = 0;
    roomId = state?.roomId ?? '';
    lastData = Date.now();
    setStatus('on', t('Conectado a @{user}', { user: username }));
  } catch (err) {
    log('Fallo al conectar:', err);
    if (!active()) return;
    const offline = err instanceof UserOfflineError;
    const message = t(offline ? '@{user} no está en vivo' : 'No se pudo conectar con @{user}', { user: username });
    roomId = '';
    // TikTok a veces bloquea la búsqueda de la sala; eso se arregla reintentando.
    const temporary = !offline && !String(err?.message).includes('cancelled') && !JSON.stringify(err?.config?.requestErrs?.map(String) ?? []).includes('user_not_found');
    if (isRetry || temporary) return reconnect(message);
    await disconnect();
    setStatus('off', message);
  }
}

// Una conexión puede quedarse muda sin avisar: si no llega nada en 90 s, se reabre.
setInterval(() => {
  if (status.state === 'on' && Date.now() - lastData > 90_000) reconnect(t('TikTok dejó de enviar datos'));
}, 10_000).unref();

// Mantiene viva la conexión con el panel.
setInterval(() => send('ping', 1), 15_000).unref();

// Un lector por cada directo de YouTube que se agregue desde el panel.
const youtube = new Map(); // id -> { reader, status }
let ytCount = 0;

function addYoutube(id, url) {
  const entry = { status: { id, url, state: 'off', message: t('Desconectado') } };
  const name = `YouTube ${++ytCount}:`;
  entry.reader = createYoutube({
    log: (...args) => log(name, ...args),
    onComment: publish,
    onStatus: (state, message) => {
      if (youtube.get(id) !== entry) return; // ya se quitó del panel
      entry.status = { ...entry.status, state, message };
      send('yt-status', entry.status);
      log(name, message);
    },
  });
  youtube.set(id, entry);
  return entry;
}

let twStatus = { state: 'off', message: t('Desconectado') };
const twitch = createTwitch({
  log,
  onComment: publish,
  onStatus: (state, message) => {
    twStatus = { state, message };
    send('tw-status', twStatus);
    log(message);
  },
});

let edgeVoices = null;
async function allVoices() {
  edgeVoices ??= await new MsEdgeTTS().getVoices();
  return edgeVoices;
}

// El panel solo ofrece las voces en español; las demás se usan para comentarios en otras escrituras.
let voices = null;
async function listVoices() {
  if (!voices) {
    const all = await allVoices();
    voices = all
      .filter((v) => v.Locale.startsWith('es-') || (lang === 'en' && v.Locale.startsWith('en-')))
      .map((v) => ({ id: v.ShortName, locale: v.Locale, gender: v.Gender }))
      .sort((a, b) => a.id.localeCompare(b.id));
  // En inglés van primero las voces en inglés.
    if (lang === 'en') voices.sort((a, b) => a.locale.startsWith('es') - b.locale.startsWith('es'));
  }
  return voices;
}

const escapeXml = (s) =>
  s.replace(/[<>&'"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;' })[c]);

async function synthesize(text, voice, rate, pitch) {
  const tts = new MsEdgeTTS({ synthesisTimeoutMs: 15000 });
  try {
    await tts.setMetadata(voice, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3);
    const { audioStream } = tts.toStream(escapeXml(text), { rate, pitch: `${pitch >= 0 ? '+' : ''}${pitch}Hz` });
    const chunks = [];
    for await (const chunk of audioStream) chunks.push(chunk);
    return Buffer.concat(chunks);
  } finally {
    tts.close();
  }
}

async function readJson(req) {
  let body = '';
  for await (const chunk of req) {
    body += chunk;
    if (body.length > 10_000) throw new Error('Petición demasiado grande');
  }
  return JSON.parse(body || '{}');
}

async function page(res, name) {
  const html = await readFile(new URL(`./public/${name}`, import.meta.url), 'utf8');
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
  res.end(html.replace('<html lang="es">', `<html lang="${lang}">`));
}

function json(res, code, data) {
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(data));
}

export const server = createServer(async (req, res) => {
  // Solo se atienden peticiones del propio panel local.
  const origin = req.headers.origin;
  if (!HOSTS.has(req.headers.host) || (origin && !HOSTS.has(origin.replace(/^http:\/\//, '')))) {
    return json(res, 403, { error: 'Prohibido' });
  }

  const url = new URL(req.url, 'http://localhost');
  const route = `${req.method} ${url.pathname}`;
  try {
    if (route === 'GET /') {
      return page(res, 'index.html');
    }
    if (route === 'GET /chat') {
      return page(res, 'chat.html');
    }
    if (route === 'GET /i18n.js') {
      res.writeHead(200, { 'Content-Type': 'text/javascript; charset=utf-8' });
      return res.end(await readFile(new URL('./public/i18n.js', import.meta.url)));
    }
    if (route === 'GET /events') {
      res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache' });
      res.write(`event: status\ndata: ${JSON.stringify(status)}\n\n`);
      for (const { status: s } of youtube.values()) res.write(`event: yt-status\ndata: ${JSON.stringify(s)}\n\n`);
      const isChat = url.searchParams.has('history');
      if (isChat) for (const c of history) res.write(`event: comment\ndata: ${JSON.stringify(c)}\n\n`);
      res.write(`event: tw-status\ndata: ${JSON.stringify(twStatus)}\n\n`);
      clients.add(res);
      const who = isChat ? 'Ventana de chat' : 'Panel';
      log(`${who}: abierto`);
      req.on('close', () => { clients.delete(res); log(`${who}: cerrado`); });
      return;
    }
    if (route === 'GET /update') {
      // Solo la app de escritorio tiene versión; con npm start no se avisa.
      const update = await findUpdate(process.env.VOCERO_VERSION).catch((err) => {
        log('No se pudo buscar actualizaciones:', err?.message ?? err);
        return null;
      });
      return json(res, 200, update ?? {});
    }
    if (route === 'GET /voices') return json(res, 200, await listVoices());

    if (req.method === 'POST' && !req.headers['content-type']?.startsWith('application/json')) {
      return json(res, 415, { error: 'Se esperaba JSON' });
    }
    if (route === 'POST /chat/clear') {
      history.length = 0;
      send('clear', {});
      return json(res, 200, {});
    }
    if (route === 'POST /blocked') {
      const { words } = await readJson(req);
      blocked = (Array.isArray(words) ? words : []).map((w) => String(w).toLowerCase()).filter(Boolean);
      for (const c of history) {
        const full = `${c.name} ${c.text}`.toLowerCase();
        c.blocked = blocked.some((w) => full.includes(w));
      }
      return json(res, 200, {});
    }
    if (route === 'POST /log') {
      log('Panel:', String((await readJson(req)).message).slice(0, 300));
      return json(res, 200, {});
    }
    if (route === 'POST /connect') {
      const { username } = await readJson(req);
      const clean = String(username ?? '').trim().replace(/^@/, '');
      if (!/^[\w.]{2,30}$/.test(clean)) return json(res, 400, { error: t('Usuario no válido') });
      connect(clean);
      return json(res, 202, {});
    }
    if (route === 'POST /disconnect') {
      await disconnect();
      setStatus('off', 'Desconectado');
      return json(res, 200, {});
    }
    if (route === 'POST /twitch/connect') {
      const channel = parseTwitchChannel((await readJson(req)).channel);
      if (!channel) return json(res, 400, { error: t('Canal no válido') });
      twitch.connect(channel);
      return json(res, 202, {});
    }
    if (route === 'POST /twitch/disconnect') {
      twitch.disconnect();
      return json(res, 200, {});
    }
    if (route === 'POST /youtube/find') {
      const channel = parseChannel((await readJson(req)).channel);
      if (!channel) return json(res, 400, { error: t('Canal no válido') });
      try {
        const lives = await findLives(channel);
        log(`Canal ${channel}: ${lives.length} en vivo`);
        return json(res, 200, { lives });
      } catch (err) {
        log('No se pudo revisar el canal:', channel, err?.message ?? err);
        return json(res, 502, { error: t('No se pudo revisar ese canal') });
      }
    }
    if (route === 'POST /youtube/connect') {
      const { id, url: liveUrl } = await readJson(req);
      const videoId = parseYoutubeUrl(liveUrl);
      if (!/^[a-z0-9]{1,20}$/.test(id) || !videoId) return json(res, 400, { error: t('Pega la URL del directo') });
      const entry = youtube.get(id) ?? addYoutube(id, liveUrl);
      entry.status.url = String(liveUrl).trim();
      entry.reader.connect(videoId);
      return json(res, 202, {});
    }
    if (route === 'POST /youtube/disconnect') {
      const { id } = await readJson(req);
      youtube.get(id)?.reader.disconnect();
      return json(res, 200, {});
    }
    if (route === 'POST /youtube/remove') {
      const { id } = await readJson(req);
      const entry = youtube.get(id);
      youtube.delete(id);
      entry?.reader.disconnect();
      send('yt-remove', { id });
      return json(res, 200, {});
    }
    if (route === 'POST /tts') {
      const { text, voice, rate, pitch } = await readJson(req);
      if (!text || !(await allVoices()).some((v) => v.ShortName === voice)) {
        return json(res, 400, { error: t('Texto o voz no válidos') });
      }
      const audio = await synthesize(String(text).slice(0, 400), voice, Number(rate) || 1, Math.max(-50, Math.min(100, Math.round(Number(pitch) || 0))));
      res.writeHead(200, { 'Content-Type': 'audio/mpeg' });
      return res.end(audio);
    }
    json(res, 404, { error: 'No encontrado' });
  } catch (err) {
    log('Error en', route, err);
    if (!res.headersSent) json(res, 500, { error: String(err?.message ?? err) });
    else res.end();
  }
});

server.listen(PORT, '127.0.0.1', () => log(`Vocero listo en http://localhost:${PORT}`));
