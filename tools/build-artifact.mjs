// Baut MixBar als claude.ai-Artifact: eine Seite mit eingebettetem CSS und JS
// (die Artifact-Sandbox lädt Skripte nur inline bzw. von wenigen CDNs) plus data/recipes.json daneben.
//   node tools/build-artifact.mjs [Zielordner]   (Standard: _artifact/)
import { build } from 'esbuild';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const OUT = process.argv[2] || join(ROOT, '_artifact');

const js = await build({
  entryPoints: [join(ROOT, 'js/app.js')],
  bundle: true,
  format: 'esm',
  minify: true,
  write: false,
  legalComments: 'none',
  // API-SDK und QR-Code braucht die Artifact-Version nicht (dort fragt Mixxer Claude direkt)
  external: ['./vendor/anthropic-sdk.mjs', './vendor/qrcode.mjs', '../local-config.js'],
  logLevel: 'warning',
});
const script = js.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const css = await readFile(join(ROOT, 'styles.css'), 'utf8');
const html = await readFile(join(ROOT, 'index.html'), 'utf8');
const bodyStart = html.indexOf('<body>') + '<body>'.length;
const bodyEnd = html.indexOf('</body>');
const body = html.slice(bodyStart, bodyEnd)
  .replace(/<script type="module" src="js\/app\.js"><\/script>\s*/, '')
  .replace('<footer class="foot">Rezepte liegen in <code>data/recipes.json</code> · eigene Fotos bleiben auf diesem Gerät</footer>',
    '<footer class="foot">MixBar in claude.ai · Mixxer fragt Claude über dein Konto · eigene Rezepte auf all deinen Geräten</footer>');
const fonts = html.match(/<link rel="stylesheet" href="https:\/\/fonts\.googleapis\.com[^>]+>/)[0];

const page = `<title>MixBar</title>
<meta name="theme-color" content="#0B0A0D">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
${fonts}
<style>${css}</style>
${body.trim()}
<script type="module">${script}</script>
`;
await mkdir(join(OUT, 'data'), { recursive: true });
await writeFile(join(OUT, 'index.html'), page);
await writeFile(join(OUT, 'data/recipes.json'), await readFile(join(ROOT, 'data/recipes.json')));
console.log(`Artifact gebaut: ${OUT}/index.html (${Math.round(page.length / 1024)} KB) + data/recipes.json`);
