import WebSocket from 'ws';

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
    if (retries >= 10) return stop(`${reason}. No se pudo reconectar; pulsa Conectar`);
    const wait = Math.min(5 * 2 ** retries, 60);
    retries += 1;
    onStatus('connecting', `${reason}. Reintento ${retries} en ${wait} s…`);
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
    onStatus('connecting', `Conectando con Twitch: ${target}…`);
    expect(15_000, () => retry('Twitch no respondió'));

    current.on('open', () => {
      for (const command of ['CAP REQ :twitch.tv/tags twitch.tv/commands', `NICK justinfan${Math.floor(Math.random() * 80000) + 1000}`, `JOIN #${target}`]) {
        current.send(command);
      }
    });
    current.on('message', (data) => {
      if (socket !== current) return;
      if (joined) expect(360_000, () => retry('Twitch dejó de enviar datos'));
      for (const line of String(data).split('\r\n')) {
        const message = parseLine(line);
        if (!message) continue;
        if (message.command === 'PING') current.send(`PONG :${message.text}`);
        else if (message.command === 'RECONNECT') return retry('Twitch pidió reconectar');
        else if (message.command === '001') expect(10_000, () => stop(`No se encontró el canal ${target} en Twitch`));
        else if (message.command === 'ROOMSTATE' && !joined) {
          joined = true;
          retries = 0;
          expect(360_000, () => retry('Twitch dejó de enviar datos'));
          onStatus('on', `Conectado a Twitch: ${target}`);
        } else if (message.command === 'PRIVMSG') onComment(toComment(message));
      }
    });
    current.on('error', (err) => log('Error de Twitch:', err.message));
    current.on('close', () => { if (socket === current) retry('Se perdió la conexión con Twitch'); });
  }

  return {
    connect(channel) {
      target = channel;
      retries = 0;
      open();
    },
    disconnect: () => stop('Twitch desconectado'),
  };
}
