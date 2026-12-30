// La app de escritorio: arranca el mismo servidor local y muestra el panel en una ventana.
import { app, BrowserWindow, session, shell } from 'electron';
import { join } from 'node:path';
import '../public/i18n.js';

const PORT = Number(process.env.PORT) || 3000;
const URL_APP = `http://localhost:${PORT}`;
const { voceroI18n } = globalThis;
let main = null;

// Los comentarios se deben leer aunque no se haya hecho clic en la ventana.
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');

// Sin esto, la ventana minimizada o tapada frena la cola de lectura.
const webPreferences = { backgroundThrottling: false };

function guard(contents) {
  contents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith(`${URL_APP}/`)) return { action: 'allow', overrideBrowserWindowOptions: { autoHideMenuBar: true, webPreferences } };
    if (url.startsWith('https://')) shell.openExternal(url);
    return { action: 'deny' };
  });
  contents.on('will-navigate', (event, url) => { if (!url.startsWith(`${URL_APP}/`)) event.preventDefault(); });
}

async function start() {
  // Idioma del sistema operativo: decide si la interfaz va en español o en inglés.
  const language = app.getPreferredSystemLanguages()[0] || app.getLocale();
  process.env.VOCERO_LANG = language;
  voceroI18n.lang = voceroI18n.of(language);
  process.env.VOCERO_LOG = join(app.getPath('userData'), 'tts.log');
  // Con la versión puesta, el servidor avisa al panel cuando hay una más nueva.
  process.env.VOCERO_VERSION = app.getVersion();
  const { server } = await import('../server.js');
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    if (server.listening) resolve();
    else server.once('listening', resolve);
  });

  const allowed = (permission) => permission === 'clipboard-sanitized-write';
  session.defaultSession.setPermissionRequestHandler((_contents, permission, done) => done(allowed(permission)));

  main = new BrowserWindow({ width: 1200, height: 850, title: 'Vocero', backgroundColor: '#0e0e10', autoHideMenuBar: true, webPreferences });
  // Al cerrar el panel se deja de leer, así que se cierra todo.
  main.on('closed', () => app.quit());
  await main.loadURL(URL_APP);
}

// Una ventana normal y no un diálogo de error: estos bloquean la app y no dejan cerrarla.
async function fail(err) {
  const detail = err?.code === 'EADDRINUSE'
    ? voceroI18n.t('El puerto {port} está ocupado. Cierra la otra copia de Vocero (o la terminal donde corre) y vuelve a abrirlo.', { port: PORT })
    : String(err?.stack ?? err);
  const safe = detail.replace(/[<&]/g, (c) => (c === '<' ? '&lt;' : '&amp;'));
  const page = `<meta charset="utf-8"><title>Vocero</title><body style="font:15px/1.5 system-ui;background:#0e0e10;color:#f1f1f1;padding:1.5rem"><h2>${voceroI18n.t('Vocero no pudo abrir')}</h2><p style="white-space:pre-wrap">${safe}</p>`;
  main = new BrowserWindow({ width: 480, height: 260, title: 'Vocero', backgroundColor: '#0e0e10', autoHideMenuBar: true });
  await main.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(page)}`);
  app.focus({ steal: true });
}

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => { if (main?.isMinimized()) main.restore(); main?.focus(); });
  app.on('web-contents-created', (_event, contents) => guard(contents));
  app.on('window-all-closed', () => app.quit());
  app.whenReady().then(start).catch(fail);
}
