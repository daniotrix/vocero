import WebSocket from 'ws';

const t = (...args) => globalThis.voceroI18n?.t(...args) ?? args[0];

// El chat de Twitch se puede leer como invitado, sin clave ni cuenta.
export function parseTwitchChannel(input) {
  const value = String(input ?? '').trim().replace(/^@/, '');
  const name = value.match(/twitch\.tv\/(\w+)/)?.[1] ?? value;
  return /^\w{2,25}$/.test(name) ? name.toLowerCase() : null;
}

function parseLine(line) {
  const match = line.match(/^(?:@(\S+) )?(?::(\S+) )?(\S+)(?: ([^:]*))?(?: ?:(.*))?$/);
  if (!match) return null;
  const [, rawTags = '', prefix = '', command, , text = ''] = match;
  const tags = Object.fromEntries(rawTags.split(';').filter(Boolean).map((tag) => tag.split('=')));
  return { tags, prefix, command, text };
}

function toComment({ tags, prefix, text }) {
  // Los emotes llegan como posiciones dentro del texto ("25:0-4,6-10"); no se leen.
  const chars = [...text.replace(/^\u0001ACTION |\u0001$/g, '')];
  for (const range of (tags.emotes || '').split(/[/,]/)) {
    const [start, end] = range.split(':').pop().split('-').map(Number);
    if (Number.isInteger(end)) chars.fill('', start, end + 1);
  }
  const badges = tags.badges ?? '';
  return {
    platform: 'twitch',
    name: tags['display-name'] || prefix.split('!')[0],
    text: chars.join('').replace(/\s+/g, ' ').trim(),
    member: tags.subscriber === '1' || /(^|,)(founder|subscriber)\//.test(badges),
    moderator: tags.mod === '1' || badges.includes('broadcaster/'),
  };
}

export function createTwitch({ onComment, onStatus, log }) {
  let socket = null;
  let target = null;
  let timer = null;
  let watchdog = null;
  let retries = 0;

  function close() {
    clearTimeout(timer);
    clearTimeout(watchdog);
    const old = socket;
    socket = null;
    old?.terminate();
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
    timer = setTimeout(open, wait * 1000);
  }

  // Si no llega nada en el plazo, se actúa (Twitch envía un PING cada pocos minutos).
  function expect(ms, action) {
    clearTimeout(watchdog);
    watchdog = setTimeout(action, ms);
  }

  function open() {
    close();
    const current = new WebSocket('wss://irc-ws.chat.twitch.tv:443');
    socket = current;
    let joined = false;
    onStatus('connecting', t('Conectando con Twitch: {channel}…', { channel: target }));
    expect(15_000, () => retry(t('Twitch no respondió')));

    current.on('open', () => {
      for (const command of ['CAP REQ :twitch.tv/tags twitch.tv/commands', `NICK justinfan${Math.floor(Math.random() * 80000) + 1000}`, `JOIN #${target}`]) {
        current.send(command);
      }
    });
    current.on('message', (data) => {
      if (socket !== current) return;
      if (joined) expect(360_000, () => retry(t('Twitch dejó de enviar datos')));
      for (const line of String(data).split('\r\n')) {
        const message = parseLine(line);
        if (!message) continue;
        if (message.command === 'PING') current.send(`PONG :${message.text}`);
        else if (message.command === 'RECONNECT') return retry(t('Twitch pidió reconectar'));
        else if (message.command === '001') expect(10_000, () => stop(t('No se encontró el canal {channel} en Twitch', { channel: target })));
        else if (message.command === 'ROOMSTATE' && !joined) {
          joined = true;
          retries = 0;
          expect(360_000, () => retry(t('Twitch dejó de enviar datos')));
          onStatus('on', t('Conectado a Twitch: {channel}', { channel: target }));
        } else if (message.command === 'PRIVMSG') onComment(toComment(message));
      }
    });
    current.on('error', (err) => log('Error de Twitch:', err.message));
    current.on('close', () => { if (socket === current) retry(t('Se perdió la conexión con Twitch')); });
  }

  return {
    connect(channel) {
      target = channel;
      retries = 0;
      open();
    },
    disconnect: () => stop(t('Twitch desconectado')),
  };
}
