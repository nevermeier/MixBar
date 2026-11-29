// Mixxer-Schlüssel lokal & aufs iPad bringen – ohne dass er ins Repo, ins WLAN oder auf einen Server gelangt.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { chromium, devices } from 'playwright';
import { startServer, lanAddresses } from './server.mjs';

const KEY = 'sk-ant-api03-testschluessel-0000000000000000';
let browser;
before(async () => { browser = await chromium.launch(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {}); });
after(async () => { await browser?.close(); });

async function withServer(opts, fn) {
  const server = await startServer(0, opts);
  try { return await fn(server.address().port); } finally { server.close(); }
}

test('Server liefert keine versteckten Dateien (.env.local, .git, node_modules)', async () => {
  await withServer({}, async (port) => {
    const base = `http://127.0.0.1:${port}`;
    for (const p of ['/.env.local', '/.git/config', '/.gitignore', '/node_modules/playwright/package.json', '/js/../.env.local', '/%2e%2e/etc/passwd']) {
      assert.equal((await fetch(base + p)).status, 404, p);
    }
    assert.equal((await fetch(`${base}/index.html`)).status, 200);
  });
});

test('local-config.js: Schlüssel nur für localhost, nie für andere Geräte; Tests-Server ohne Schlüssel', async () => {
  process.env.MIXXER_KEY = KEY;
  try {
    await withServer({}, async (port) => {
      assert.equal(await (await fetch(`http://127.0.0.1:${port}/local-config.js`)).text(), 'export default {};\n');
    });
    await withServer({ host: '0.0.0.0', localConfig: true }, async (port) => {
      const local = await (await fetch(`http://127.0.0.1:${port}/local-config.js`)).text();
      assert.ok(local.includes(KEY), 'localhost bekommt den Schlüssel');
      assert.match(local, /lanUrls/);
      const ip = lanAddresses()[0];
      if (ip) {
        const lan = await (await fetch(`http://${ip}:${port}/local-config.js`)).text();
        assert.ok(!lan.includes('sk-ant'), `WLAN-Gerät bekommt keinen Schlüssel: ${lan}`);
      }
    });
  } finally {
    delete process.env.MIXXER_KEY;
  }
});

test('Lokal gehostet: Mixxer ist mit dem Schlüssel aus .env.local sofort verbunden', async () => {
  process.env.MIXXER_KEY = KEY;
  try {
    await withServer({ localConfig: true }, async (port) => {
      const ctx = await browser.newContext({ ...devices['iPhone 13'], deviceScaleFactor: 1, serviceWorkers: 'block' });
      const page = await ctx.newPage();
      await page.goto(`http://localhost:${port}/`);
      await page.waitForSelector('.card');
      assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('mixxerKey'))), KEY);
      await page.click('#mixxerFab');
      await page.click('[data-mx="settings"]');
      assert.match(await page.textContent('.mx-settings'), /\.env\.local/);
      // QR-Code für das iPad: Link zur Online-Version, Schlüssel nur im #-Teil
      await page.click('[data-mx="pair"]');
      await page.waitForSelector('.mx-qr svg');
      const link = await page.getAttribute('#mxPair', 'data-link');
      assert.equal(link, `https://nevermeier.github.io/MixBar/#mixxer-key=${KEY}`);
      await ctx.close();
    });
  } finally {
    delete process.env.MIXXER_KEY;
  }
});

test('Einrichtungs-Link: Schlüssel verschwindet sofort aus der Adresse, wird erst nach Bestätigung gespeichert', async () => {
  await withServer({}, async (port) => {
    const ctx = await browser.newContext({ viewport: { width: 1024, height: 768 }, hasTouch: true, serviceWorkers: 'block' });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(`http://127.0.0.1:${port}/#mixxer-key=${KEY}`);
    await page.waitForSelector('#sheet.open');
    assert.equal(await page.evaluate(() => location.href), `http://127.0.0.1:${port}/`);
    assert.ok(!(await page.textContent('#sheet')).includes(KEY), 'Schlüssel wird nur gekürzt angezeigt');
    assert.equal(await page.evaluate(() => localStorage.getItem('mixxerKey')), null);
    await page.click('[data-sheet="key-yes"]');
    assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('mixxerKey'))), KEY);
    // Mixxer fragt nicht mehr nach dem Schlüssel
    await page.click('#mixxerFab');
    await page.waitForSelector('[data-suggest]');
    assert.ok(!(await page.textContent('#mxBody')).includes('frage ich nach'));
    await page.click('[data-mx="close"]');

    // Abbrechen speichert nichts, ungültige Links werden abgewiesen
    await page.evaluate(() => localStorage.clear());
    await page.evaluate((k) => { location.hash = `mixxer-key=${k}`; }, KEY);
    await page.waitForSelector('[data-sheet="key-no"]');
    await page.click('[data-sheet="key-no"]');
    assert.equal(await page.evaluate(() => localStorage.getItem('mixxerKey')), null);
    await page.goto(`http://127.0.0.1:${port}/#mixxer-key=<script>`);
    await page.waitForSelector('#toast.show');
    assert.match(await page.textContent('#toast'), /keinen gültigen Schlüssel/);
    assert.equal(await page.evaluate(() => location.hash), '');
    assert.deepEqual(errors, []);
    await ctx.close();
  });
});
