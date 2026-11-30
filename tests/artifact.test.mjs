// MixBar als claude.ai-Artifact: gebaute Seite mit nachgebildetem `window.claude` (sample, db, user).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { readFile, writeFile, rm } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { chromium, devices } from 'playwright';
import { startServer } from './server.mjs';
import { NEGRONI } from './fixtures.mjs';
import { normalizeRecipe } from '../js/mixxer.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const OUT = `${ROOT}_artifact-test`;
let server; let browser; let base;

before(async () => {
  await promisify(execFile)(process.execPath, ['tools/build-artifact.mjs', OUT], { cwd: ROOT });
  // So wickelt claude.ai die Seite ein (Doctype, Viewport, Body)
  const page = await readFile(`${OUT}/index.html`, 'utf8');
  await writeFile(`${OUT}/view.html`, `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"></head><body>${page}</body></html>`);
  server = await startServer(0);
  base = `http://127.0.0.1:${server.address().port}/_artifact-test/`;
  browser = await chromium.launch(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {});
});
after(async () => { await browser?.close(); server?.close(); await rm(OUT, { recursive: true, force: true }); });

// Nachbildung der claude.ai-Laufzeit
function fakeClaude({ remote }) {
  window.__calls = [];
  window.__turns = null;
  window.__reply = null;
  const mem = new Map(Object.entries(remote));
  const doc = (path) => ({
    set: async (d) => { mem.set(path, d); window.__calls.push(['set', path]); },
    delete: async () => { mem.delete(path); window.__calls.push(['delete', path]); },
  });
  const db = {
    collection: (p) => ({
      get: async () => ({ docs: [...mem].filter(([k]) => k.startsWith(`${p}/`)).map(([k, v]) => ({ id: k.split('/').pop(), data: () => v })) }),
      doc: (id) => doc(`${p}/${id}`),
    }),
  };
  const sample = async () => ({ text: '' });
  sample.json = async (turns) => {
    window.__turns = turns;
    if (window.__reply?.code) throw window.__reply; // wie die Laufzeit: abgelehntes Promise mit {code}
    return window.__reply;
  };
  const caps = { sample, db, user: { id: async () => 'u1' } };
  window.claude = { use: async (n) => caps[n] ?? null };
}

test('Artifact: Mixxer fragt Claude direkt, eigene Rezepte kommen von anderen Geräten und werden gespeichert', async () => {
  const remoteRecipe = normalizeRecipe({ ...NEGRONI, name: 'Boulevardier' }, { existingIds: [] }).recipe;
  const ctx = await browser.newContext({ ...devices['iPad Pro 11'], deviceScaleFactor: 1 });
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write']);
  await ctx.addInitScript(fakeClaude, { remote: { 'data/users/u1/r-boulevardier': { recipe: remoteRecipe } } });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/fonts\.(googleapis|gstatic)/.test(m.text() + (m.location()?.url || ''))) errors.push(m.text()); });
  await page.goto(`${base}view.html`);
  await page.waitForSelector('.card');

  // Rezept vom anderen Gerät ist da, kein Service Worker in claude.ai
  await page.waitForSelector('.card[data-id="boulevardier"]');
  assert.equal(await page.evaluate(async () => (await navigator.serviceWorker.getRegistrations()).length), 0);

  // Mixxer: direkt mit Claude, ohne Schlüssel
  await page.click('#mixxerFab');
  await page.waitForSelector('.mx-msg >> text=über dein Claude-Konto');
  await page.evaluate((r) => { window.__reply = r; }, { ...NEGRONI, name: 'Whiskey Sour' });
  await page.click('[data-suggest="Whiskey Sour"]');
  await page.waitForSelector('.mx-recipe >> text=Whiskey Sour');
  assert.match(await page.evaluate(() => window.__turns[0].content), /Lege dieses Rezept an: Whiskey Sour/);
  await page.click('.mx-add');
  await page.waitForFunction(() => window.__calls.some(([op, p]) => op === 'set' && p === 'data/users/u1/r-whiskey-sour'));

  // Änderungswunsch geht an denselben Verlauf
  await page.evaluate((r) => { window.__reply = r; }, { ...NEGRONI, name: 'Whiskey Sour', tips: ['Mit Eiweiß noch cremiger.'] });
  await page.fill('#mxText', 'mit Eiweiß bitte');
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => window.__turns?.length >= 3);
  assert.match(await page.evaluate(() => window.__turns[2].content), /mit Eiweiß bitte[\s\S]*vollständigen, geänderten Rezept/);

  // Fehler von Claude: verständliche Meldung, Eingabe bleibt möglich
  await page.evaluate(() => { window.__reply = { code: 'rate_limited', message: 'x' }; });
  await page.fill('#mxText', 'Noch ein Drink');
  await page.keyboard.press('Enter');
  await page.waitForSelector('.mx-msg >> text=Kontingent');

  // Ungültiges Rezept → Korrektur auf Knopfdruck
  await page.evaluate((r) => { window.__reply = r; }, { ...NEGRONI, name: 'Kaputt', steps: [{ title: 'x', text: '{{9}} rein', timer: null }] });
  await page.fill('#mxText', 'Kaputter Drink');
  await page.keyboard.press('Enter');
  await page.waitForSelector('[data-mx="fix"]');
  await page.evaluate((r) => { window.__reply = r; }, { ...NEGRONI, name: 'Heil' });
  await page.click('[data-mx="fix"]');
  await page.waitForSelector('.mx-recipe >> text=Heil');

  // Löschen wird auch im Speicher gelöscht
  await page.click('[data-mx="close"]');
  await page.click('.manage-btn');
  await page.click('[data-bartab="drinks"]');
  await page.click('[data-delete="boulevardier"]');
  await page.waitForFunction(() => window.__calls.some(([op, p]) => op === 'delete' && p === 'data/users/u1/r-boulevardier'));
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('Artifact ohne Claude-Erlaubnis: Mixxer fällt auf den Kopier-Weg zurück', async () => {
  const ctx = await browser.newContext({ viewport: { width: 1024, height: 768 } });
  await ctx.addInitScript(() => { window.claude = { use: async () => null }; });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`${base}view.html`);
  await page.waitForSelector('.card');
  await page.click('#mixxerFab');
  await page.waitForSelector('.mx-msg >> text=Claude-App');
  await page.click('[data-mx="settings"]');
  assert.equal(await page.$('[data-mxmode="api"]'), null, 'API-Schlüssel ist in claude.ai nicht möglich');
  assert.deepEqual(errors, []);
  await ctx.close();
});
