// Minimaler statischer Server für lokale Entwicklung und Tests.
//   npm start      → nur auf diesem Rechner (http://localhost:8000)
//   npm run lan    → zusätzlich im WLAN erreichbar (für iPad/iPhone)
//
// Mixxer-Schlüssel lokal: in `.env.local` (steht in .gitignore) eintragen:
//   MIXXER_KEY=sk-ant-…
// Der Server gibt ihn über /local-config.js NUR an Anfragen von diesem Rechner selbst (localhost) heraus –
// nie an andere Geräte im WLAN. iPad/iPhone werden per QR-Code verbunden (siehe README).
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { networkInterfaces } from 'node:os';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
};
// Nur App-Dateien ausliefern – nie .git, .env.local, node_modules o. Ä.
const BLOCKED = /(^|[\\/])(\.[^\\/]*|node_modules)([\\/]|$)/;

const isLoopback = (addr = '') => addr === '::1' || addr.startsWith('127.') || addr.startsWith('::ffff:127.');

/** Private IPv4-Adressen dieses Rechners (für die WLAN-Links). */
export function lanAddresses() {
  return Object.values(networkInterfaces()).flat()
    .filter((n) => n && n.family === 'IPv4' && !n.internal)
    .map((n) => n.address);
}

/** Mixxer-Schlüssel aus der Umgebung oder aus .env.local. */
async function readLocalKey() {
  if (process.env.MIXXER_KEY) return process.env.MIXXER_KEY.trim();
  try {
    const env = await readFile(join(ROOT, '.env.local'), 'utf8');
    const m = env.match(/^\s*MIXXER_KEY\s*=\s*["']?([^"'\s#]+)/m);
    return m ? m[1] : '';
  } catch {
    return '';
  }
}

/**
 * @param {number} port
 * @param {{ host?: string, localConfig?: boolean, publicUrl?: string }} opts
 *   localConfig: Schlüssel aus .env.local an localhost ausliefern (Tests: aus)
 */
export function startServer(port = 0, { host = '127.0.0.1', localConfig = false, publicUrl = process.env.MIXBAR_PUBLIC_URL } = {}) {
  const server = createServer(async (req, res) => {
    const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);

    if (path === '/local-config.js') {
      const cfg = {};
      if (localConfig) {
        const p = server.address().port;
        cfg.lanUrls = host === '127.0.0.1' ? [] : lanAddresses().map((a) => `http://${a}:${p}/`);
        if (publicUrl) cfg.publicUrl = publicUrl;
        if (isLoopback(req.socket.remoteAddress)) {
          const key = await readLocalKey();
          if (key) cfg.mixxerKey = key;
        }
      }
      res.writeHead(200, { 'content-type': TYPES['.js'], 'cache-control': 'no-store' });
      res.end(`export default ${JSON.stringify(cfg)};\n`);
      return;
    }

    const file = normalize(join(ROOT, path.endsWith('/') ? `${path}index.html` : path));
    const rel = file.slice(ROOT.length);
    if (!file.startsWith(ROOT) || BLOCKED.test(rel.split(sep).join('/'))) { res.writeHead(404).end('not found'); return; }
    try {
      const body = await readFile(file);
      res.writeHead(200, { 'content-type': TYPES[extname(file)] || 'application/octet-stream', 'cache-control': 'no-cache' });
      res.end(body);
    } catch {
      res.writeHead(404).end('not found');
    }
  });
  return new Promise((resolve) => server.listen(port, host, () => resolve(server)));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT || 8000);
  const lan = process.argv.includes('--lan');
  startServer(port, { host: lan ? '0.0.0.0' : '127.0.0.1', localConfig: true }).then(async () => {
    console.log(`MixBar läuft auf http://localhost:${port}`);
    if (lan) {
      for (const a of lanAddresses()) console.log(`             im WLAN: http://${a}:${port}`);
      console.log('iPad/iPhone verbinden: auf diesem Rechner Mixxer → Schlüssel-Symbol → „Anderes Gerät verbinden“.');
    }
    console.log(await readLocalKey() ? 'Mixxer-Schlüssel aus .env.local geladen (nur für localhost).' : 'Kein Mixxer-Schlüssel in .env.local – Mixxer fragt bei Bedarf.');
  });
}
