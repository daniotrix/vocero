// Busca en GitHub una versión más nueva que la instalada.
const REPO = 'https://github.com/daniotrix/vocero';
const API = 'https://api.github.com/repos/daniotrix/vocero/releases/latest';

export function isNewer(latest, current) {
  const a = latest.split('.').map(Number);
  const b = current.split('.').map(Number);
  for (let i = 0; i < 3; i++) if ((a[i] || 0) !== (b[i] || 0)) return (a[i] || 0) > (b[i] || 0);
  return false;
}

export const installer = (platform, arch) =>
  platform === 'win32' ? 'Vocero-windows.exe' : platform === 'darwin' ? `Vocero-mac-${arch === 'arm64' ? 'arm64' : 'x64'}.dmg` : '';

export async function findUpdate(current) {
  if (!current) return null;
  const res = await fetch(API, { headers: { 'User-Agent': 'Vocero' }, signal: AbortSignal.timeout(10_000) });
  if (!res.ok) throw new Error(`GitHub respondió ${res.status}`);
  const version = String((await res.json()).tag_name ?? '').replace(/^v/, '');
  const file = installer(process.platform, process.arch);
  if (!file || !isNewer(version, current)) return null;
  return { version, download: `${REPO}/releases/download/v${version}/${file}` };
}
