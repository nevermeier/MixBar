// End-to-End-Tests im echten Browser (Chromium, iPhone- und iPad-Viewport).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { chromium, devices } from 'playwright';
import { startServer } from './server.mjs';

const data = JSON.parse(await readFile(new URL('../data/recipes.json', import.meta.url), 'utf8'));
let server; let browser; let base;

before(async () => {
  server = await startServer(0);
  base = `http://127.0.0.1:${server.address().port}/`;
  browser = await chromium.launch(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {});
});
after(async () => { await browser?.close(); server?.close(); });

const PHONE = { ...devices['iPhone 13'], deviceScaleFactor: 1 };

async function open(ctxOpts = PHONE, path = '') {
  const ctx = await browser.newContext(ctxOpts);
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    // Web-Fonts sind optional (Fallback auf Systemschrift) – Ladefehler ignorieren
    if (m.type() === 'error' && !/fonts\.(googleapis|gstatic)|ERR_INTERNET_DISCONNECTED/.test(m.text() + (m.location()?.url || ''))) errors.push(m.text());
  });
  await page.goto(base + path);
  await page.waitForSelector('.card');
  return { ctx, page, errors };
}

const next = (p) => p.click('[data-act="next"]');
async function setting(page, sel) {
  await page.click('[data-act="settings"]');
  await page.waitForSelector('#sheet.open');
  await page.click(sel);
  await page.click('[data-sheet="done"]');
  await page.waitForSelector('#sheet', { state: 'hidden' });
}
async function openRecipe(page, id) {
  await page.click(`.card[data-id="${id}"]`);
  await page.waitForSelector('#detail[data-ready]'); // Übergangsanimation beendet
}

test('Übersicht zeigt alle Rezepte, Variationen direkt nach der Basis', async () => {
  const { ctx, page, errors } = await open();
  const ids = await page.$$eval('.card', (c) => c.map((x) => x.dataset.id));
  assert.equal(ids.length, data.recipes.length);
  for (const r of data.recipes.filter((x) => x.variationOf)) {
    const bi = ids.indexOf(r.variationOf);
    const vi = ids.indexOf(r.id);
    assert.ok(vi > bi, `${r.id} steht nach ${r.variationOf}`);
    assert.ok(await page.$(`.card[data-id="${r.variationOf}"] [data-open="${r.id}"]`), `Variations-Chip ${r.id}`);
  }
  // Kompakt: Name, Glas, Methode, Anzahl Zutaten
  assert.match(await page.textContent('.card[data-id="sarti-spritz"]'), /Sarti Spritz[\s\S]*Weinglas · Gebaut im Glas · 3 Zutaten/);
  // Ausführlich = One-Pager: Name, Glas, Zutaten, Methode, Garnitur
  await setting(page, '[data-view="detail"]');
  const sarti = await page.textContent('.card[data-id="sarti-spritz"]');
  for (const s of ['Sarti Spritz', 'Weinglas', 'Gebaut im Glas', '6 cl', 'Sarti Rosa', '9 cl', '1 Schuss', 'Orangen- oder Grapefruitscheibe']) assert.ok(sarti.includes(s), s);
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('Filter und Suche', async () => {
  const { ctx, page } = await open();
  await page.click('[data-filter="tag:ube"]');
  await page.waitForTimeout(500);
  assert.deepEqual(await page.$$eval('.card', (c) => c.map((x) => x.dataset.id)), ['ube-espresso-martini', 'ube-colada', 'ube-white-russian']);
  await page.click('[data-filter="all"]');
  await page.fill('#search', 'maracuja');
  await page.waitForTimeout(300);
  assert.deepEqual(await page.$$eval('.card', (c) => c.map((x) => x.dataset.id)), ['passion-fruit-mojito']);
  await page.fill('#search', 'xyz-gibtsnicht');
  await page.waitForTimeout(300);
  assert.equal(await page.isVisible('#empty'), true);
  await ctx.close();
});

test('Sarti Spritz: Portionsrechner, Checkliste und alle Schritte', async () => {
  const { ctx, page, errors } = await open();
  await openRecipe(page, 'sarti-spritz');
  await page.waitForSelector('#dNum');
  assert.equal(await page.textContent('#dNum'), 'Vorbereiten · 1/2');
  assert.equal(await page.isDisabled('[data-act="prev"]'), true);

  for (let i = 0; i < 3; i++) await page.click('[data-act="plus"]');
  assert.equal(await page.textContent('.p-out b'), '4');
  const list = await page.textContent('[data-checklist]');
  assert.ok(list.includes('24 cl') && list.includes('36 cl') && list.includes('4 Schuss'), list);
  assert.ok(list.includes('1 Flasche à 0,75 l'), 'Flaschenbedarf Prosecco');

  // Slider auf 30 → 270 cl Prosecco = 4 Flaschen à 0,75 l
  await page.$eval('.p-range', (el) => { el.value = 30; el.dispatchEvent(new Event('input', { bubbles: true })); });
  const list30 = await page.textContent('[data-checklist]');
  assert.ok(list30.includes('270 cl') && list30.includes('2,7 l') && list30.includes('4 Flaschen à 0,75 l'), list30);
  assert.ok(list30.includes('3 Flaschen à 0,7 l'), 'Sarti: 180 cl = 3 × 0,7 l');
  assert.equal(await page.isDisabled('[data-act="plus"]'), true);
  await page.click('[data-act="minus"]');
  assert.equal(await page.textContent('.p-out b'), '29');

  // Abhaken
  await page.click('[data-check="0"]');
  await page.click('[data-check="1"]');
  assert.match(await page.textContent('.section-h .count'), /^2\/4/);
  await page.click('[data-check="1"]');
  assert.match(await page.textContent('.section-h .count'), /^1\/4/);

  // Glas
  await next(page);
  await page.waitForTimeout(150);
  assert.equal(await page.textContent('#dNum'), 'Vorbereiten · 2/2');
  const glass = await page.textContent('.slide-glass');
  assert.ok(glass.includes('Weinglas') && glass.includes('Nicht vorkühlen') && glass.includes('29 Gläser'), glass);

  // Zubereitung: Mengen pro Glas im Text
  await next(page);
  await next(page);
  await page.waitForTimeout(150);
  assert.equal(await page.textContent('#dLbl'), 'Schaumwein');
  assert.equal(await page.textContent('#dNum'), 'Mixen · 2/5');
  assert.ok((await page.textContent('.slide[data-i="3"] .step-text')).includes('9 cl Prosecco / Cava'));

  for (let i = 0; i < 4; i++) await next(page);
  await page.waitForTimeout(150);
  assert.equal(await page.textContent('#dNum'), 'Servieren');
  assert.equal(await page.textContent('#nextLbl'), 'Prost – fertig');
  assert.ok((await page.textContent('.slide-serve')).includes('Orangen- oder Grapefruitscheibe'));
  assert.ok(await page.$('.slide-serve [data-target] .art'), 'Zielbild vorhanden');

  await next(page); // schließt
  await page.waitForSelector('#detail', { state: 'hidden' });
  assert.equal(await page.evaluate(() => location.hash), '');

  // Portionen werden pro Rezept gemerkt
  await openRecipe(page, 'sarti-spritz');
  await page.waitForSelector('.p-out b');
  assert.equal(await page.textContent('.p-out b'), '29');
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('Wischen vor und zurück, Tastatur, Zurück-Taste schließt', async () => {
  const { ctx, page } = await open();
  await openRecipe(page, 'mojito');
  await page.waitForSelector('#dViewport');
  const { width } = await (await page.$('#dViewport')).boundingBox();
  const swipe = async (from, to) => {
    await page.mouse.move(from, 240);
    await page.mouse.down();
    for (let x = from; from > to ? x > to : x < to; x += from > to ? -25 : 25) await page.mouse.move(x, 242);
    await page.mouse.up();
    await page.waitForTimeout(600);
  };
  await swipe(width * 0.85, width * 0.15);
  assert.equal(await page.textContent('#dNum'), 'Vorbereiten · 2/2');
  await swipe(width * 0.85, width * 0.15);
  assert.equal(await page.textContent('#dNum'), 'Mixen · 1/6');
  await swipe(width * 0.15, width * 0.85);
  assert.equal(await page.textContent('#dNum'), 'Vorbereiten · 2/2');
  // Kurzer vertikaler Zug wechselt nicht
  await page.mouse.move(200, 300); await page.mouse.down(); await page.mouse.move(205, 420, { steps: 6 }); await page.mouse.up();
  await page.waitForTimeout(300);
  assert.equal(await page.textContent('#dNum'), 'Vorbereiten · 2/2');
  await page.keyboard.press('ArrowRight');
  await page.waitForTimeout(100);
  assert.equal(await page.textContent('#dNum'), 'Mixen · 1/6');
  await page.goBack();
  await page.waitForSelector('#detail', { state: 'hidden' });
  await ctx.close();
});

test('Timer zählt herunter, pausiert und endet', async () => {
  const { ctx, page } = await open();
  await openRecipe(page, 'espresso-martini');
  await page.waitForSelector('#dNum');
  for (let i = 0; i < 5; i++) await next(page); // Hart shaken
  await page.waitForTimeout(150);
  assert.equal(await page.textContent('#dLbl'), 'Hart shaken');
  const t = '.slide[data-i="5"] .timer';
  assert.equal(await page.textContent(`${t} .t-num`), '15');
  await page.click(t);
  await page.waitForTimeout(1300);
  const running = +(await page.textContent(`${t} .t-num`));
  assert.ok(running <= 14 && running >= 12, `läuft: ${running}`);
  await page.click(t); // Pause
  const paused = await page.textContent(`${t} .t-num`);
  await page.waitForTimeout(1100);
  assert.equal(await page.textContent(`${t} .t-num`), paused);
  await page.click(t); // weiter
  // Ende beschleunigen
  await page.evaluate(() => { const _now = performance.now.bind(performance); const off = 20000; performance.now = () => _now() + off; });
  await page.waitForSelector(`${t}.done`, { timeout: 3000 });
  assert.equal(await page.textContent(`${t} .t-num`), '✓');
  assert.ok(await page.$('[data-act="next"].pulse'));
  await ctx.close();
});

test('Jedes Rezept öffnet ohne Fehler, alle Platzhalter sind ersetzt', async () => {
  const { ctx, page, errors } = await open();
  for (const r of data.recipes) {
    await page.goto(`${base}#${r.id}`);
    await page.waitForSelector('#detail[data-ready]');
    assert.equal(await page.textContent('.d-name'), r.name);
    const slides = await page.$$eval('.slide', (s) => s.length);
    assert.equal(slides, r.steps.length + 3, r.id);
    const text = await page.textContent('#track');
    assert.ok(!/\{\{|undefined|NaN/.test(text), `${r.id}: ${text.match(/.{20}(\{\{|undefined|NaN).{20}/)?.[0]}`);
    assert.ok(text.includes(r.glass.name), `${r.id} Glas`);
    const timers = await page.$$eval('.timer', (t) => t.length);
    assert.equal(timers, r.steps.filter((s) => s.timer).length, `${r.id} Timer`);
    await page.click('[data-act="close"]');
    await page.waitForSelector('#detail', { state: 'hidden' });
  }
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('Eigenes Foto: speichern, bleibt nach Neuladen, zurücksetzen', async () => {
  const { ctx, page, errors } = await open(PHONE, '#gin-tonic');
  await page.waitForSelector('#detail[data-ready]');
  const img = await page.screenshot({ type: 'jpeg', clip: { x: 0, y: 0, width: 300, height: 400 } });
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.click('[data-act="photo"]')]);
  await chooser.setFiles({ name: 'drink.jpg', mimeType: 'image/jpeg', buffer: img });
  await page.waitForSelector('[data-hero] img.ok');
  await page.click('[data-act="close"]');
  await page.waitForSelector('#detail', { state: 'hidden' });
  assert.ok(await page.$('.card[data-id="gin-tonic"] img.ok'), 'Karte zeigt eigenes Foto');

  await page.reload();
  await page.waitForSelector('.card[data-id="gin-tonic"] img.ok');
  assert.equal(await page.isHidden('#detail'), true, 'Neuladen nach Schließen öffnet das Rezept nicht erneut');

  await openRecipe(page, 'gin-tonic');
  await page.click('[data-act="photo"]');
  await page.click('[data-sheet="reset"]');
  await page.waitForFunction(() => !document.querySelector('[data-hero] img'));
  await page.reload();
  await page.waitForSelector('.card');
  assert.equal(await page.$('.card[data-id="gin-tonic"] img'), null);
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('Offline: nach dem ersten Besuch läuft die App ohne Netz', async () => {
  const { ctx, page } = await open();
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  await ctx.setOffline(true);
  await page.reload();
  await page.waitForSelector('.card');
  assert.equal(await page.$$eval('.card', (c) => c.length), data.recipes.length);
  await openRecipe(page, 'mojito');
  await page.waitForSelector('.slide-prep');
  await ctx.close();
});

test('Updates kommen an: nach einer neuen Version läuft beim nächsten Öffnen der neue Code', async () => {
  const { ctx, page } = await open();
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  // „Neue Version“ von app.js auf dem Server
  await ctx.route('**/js/app.js', async (route) => {
    const res = await route.fetch();
    await route.fulfill({ response: res, body: `${await res.text()}\nwindow.__neu = true;` });
  });
  await page.reload();
  await page.waitForSelector('.card');
  assert.equal(await page.evaluate(() => window.__neu), true, 'neuer Code statt gespeicherter Version');
  // Offline weiterhin aus dem Speicher
  await ctx.unroute('**/js/app.js');
  await ctx.setOffline(true);
  await page.reload();
  await page.waitForSelector('.card');
  await ctx.close();
});

test('iPad: mehrspaltiges Raster, kein horizontales Scrollen', async () => {
  const { ctx, page } = await open({ viewport: { width: 1180, height: 820 }, hasTouch: true });
  const tops = await page.$$eval('.card', (c) => c.slice(0, 4).map((x) => Math.round(x.offsetTop)));
  assert.equal(new Set(tops).size, 1, '4 Karten nebeneinander (kompakt)');
  await setting(page, '[data-view="detail"]');
  const tops3 = await page.$$eval('.card', (c) => c.slice(0, 3).map((x) => Math.round(x.offsetTop)));
  assert.equal(new Set(tops3).size, 1, '3 Karten nebeneinander (ausführlich)');
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  await ctx.close();
});

test('Handy: kein horizontales Scrollen, Buttons groß genug', async () => {
  const { ctx, page } = await open();
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  // Kompakt: 2 Spalten, mindestens 4 Drinks auf dem ersten Bildschirm
  const tops = await page.$$eval('.card', (c) => c.slice(0, 2).map((x) => Math.round(x.offsetTop)));
  assert.equal(new Set(tops).size, 1, '2 Karten nebeneinander');
  const seen = await page.$$eval('.card', (c) => c.filter((x) => x.getBoundingClientRect().top < innerHeight).length);
  assert.ok(seen >= 4, `nur ${seen} Drinks sichtbar`);
  // Touch-Ziele mindestens 40 px
  for (const sel of ['.fav', '.manage-btn', '[data-act="settings"]', '.fchip']) {
    const box = await (await page.$(sel)).boundingBox();
    assert.ok(box.height >= 39.5 && box.width >= 39.5, `${sel} ${JSON.stringify(box)}`); // Subpixel-Rundung
  }
  await openRecipe(page, 'ube-colada');
  await page.waitForSelector('[data-act="next"]');
  const b = await (await page.$('[data-act="next"]')).boundingBox();
  assert.ok(b.height >= 64 && b.width >= 200, JSON.stringify(b));
  // Zutaten-Screen: Checkliste beginnt auf dem ersten Bildschirm, nichts liegt unter der Button-Leiste verdeckt
  const first = await (await page.$('[data-check="0"]')).boundingBox();
  assert.ok(first.y < 844, `Checkliste beginnt bei ${first.y}`);
  await next(page);
  await page.waitForTimeout(600);
  const facts = await page.$$eval('.slide-glass .fact', (f) => f.map((x) => x.getBoundingClientRect().bottom));
  const slide = await page.$eval('.slide-glass', (el) => { el.scrollTop = el.scrollHeight; return true; });
  await page.waitForTimeout(100);
  const bar = await (await page.$('.d-bottom .btn')).boundingBox();
  const lastFact = await page.$eval('.slide-glass .fact:last-child', (x) => x.getBoundingClientRect().bottom);
  assert.ok(slide && facts.length === 2 && lastFact <= bar.y, `Letzte Info ${lastFact} vs. Buttons ${bar.y}`);
  await ctx.close();
});

test('Getränkeauswahl: ausblenden wirkt auf Übersicht, Filter, Suche und Variationen – und bleibt gespeichert', async () => {
  const { ctx, page, errors } = await open();
  const ids = () => page.$$eval('.card', (c) => c.map((x) => x.dataset.id));
  const chips = () => page.$$eval('.fchip', (c) => c.map((x) => x.textContent));

  await page.click('.manage-btn');

  await page.click('[data-bartab="drinks"]');
  await page.waitForSelector('#sheet.open');
  assert.equal(await page.textContent('#selCount'), `${data.recipes.length} von ${data.recipes.length} sichtbar`);

  // Sarti (einziger Spritz) und Passion Fruit Mojito ausblenden
  await page.click('[data-toggle="sarti-spritz"]');
  await page.click('[data-toggle="passion-fruit-mojito"]');
  assert.equal(await page.getAttribute('[data-toggle="sarti-spritz"]', 'aria-checked'), 'false');
  assert.equal(await page.textContent('#selCount'), `${data.recipes.length - 2} von ${data.recipes.length} sichtbar`);
  await page.click('[data-sheet="done"]');
  await page.waitForSelector('#sheet', { state: 'hidden' });

  let list = await ids();
  assert.ok(!list.includes('sarti-spritz') && !list.includes('passion-fruit-mojito'));
  assert.equal(list.length, data.recipes.length - 2);
  assert.ok(!(await chips()).includes('Spritz'), 'Filter-Chip ohne sichtbare Drinks verschwindet');
  assert.equal(await page.$('.card[data-id="mojito"] [data-open="passion-fruit-mojito"]'), null, 'Variations-Chip ausgeblendet');
  assert.equal(await page.textContent('#manageCount'), '2');
  assert.match(await page.textContent('#hiddenNote'), /2 Getränke ausgeblendet/);

  // Suche findet ausgeblendete Drinks nicht
  await page.fill('#search', 'maracuja');
  await page.waitForTimeout(300);
  assert.deepEqual(await ids(), []);
  await page.fill('#search', '');
  await page.waitForTimeout(300);

  // Aktiver Filter, dessen Drinks alle ausgeblendet werden, springt auf „Alle“
  await page.click('[data-filter="tag:ube"]');
  await page.click('.manage-btn');
  await page.click('[data-bartab="drinks"]');
  for (const id of ['ube-espresso-martini', 'ube-colada', 'ube-white-russian']) await page.click(`[data-toggle="${id}"]`);
  await page.click('[data-sheet="done"]');
  await page.waitForSelector('#sheet', { state: 'hidden' });
  assert.ok(!(await chips()).includes('Ube'));
  assert.equal(await page.getAttribute('[data-filter="all"]', 'aria-pressed'), 'true');
  assert.equal((await ids()).length, data.recipes.length - 5);

  // Bleibt nach Neuladen erhalten
  await page.reload();
  await page.waitForSelector('.card');
  assert.equal((await ids()).length, data.recipes.length - 5);

  // Alle aus → Leer-Zustand mit Link, Alle ein → alles wieder da
  await page.click('.manage-btn');
  await page.click('[data-bartab="drinks"]');
  await page.click('[data-sel="none"]');
  await page.click('[data-sheet="done"]');
  await page.waitForSelector('#sheet', { state: 'hidden' });
  assert.deepEqual(await ids(), []);
  assert.match(await page.textContent('#empty'), /Alle Getränke sind ausgeblendet/);
  // „Rückgängig“ holt den vorherigen Stand zurück
  await page.click('#toastAct');
  assert.equal((await ids()).length, data.recipes.length - 5);
  await page.click('.manage-btn');
  await page.click('[data-bartab="drinks"]');
  await page.click('[data-sel="none"]');
  await page.click('[data-sheet="done"]');
  await page.waitForSelector('#sheet', { state: 'hidden' });
  await page.click('#empty [data-act="manage"]');
  await page.click('[data-bartab="drinks"]');
  await page.click('[data-sel="all"]');
  await page.click('[data-sheet="done"]');
  await page.waitForSelector('#sheet', { state: 'hidden' });
  assert.equal((await ids()).length, data.recipes.length);
  assert.equal(await page.isHidden('#hiddenNote'), true);
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('Einheiten: Umschalten auf oz (1 oz = 3 cl) in Übersicht und Mix-Modus, gespeichert', async () => {
  const { ctx, page, errors } = await open();
  await setting(page, '[data-view="detail"]');
  const amts = (id) => page.$$eval(`.card[data-id="${id}"] .amt`, (a) => a.map((x) => x.textContent));
  assert.deepEqual(await amts('sarti-spritz'), ['6 cl', '9 cl', '1 Schuss']);
  await setting(page, '#unitsTop [data-units="oz"]');
  assert.deepEqual(await amts('sarti-spritz'), ['2 oz', '3 oz', '1 Schuss']);
  assert.deepEqual(await amts('ube-espresso-martini'), ['1 oz', '⅔ oz', '½ oz', '1 oz']);
  assert.equal((await amts('mojito'))[0], '1⅔ oz');
  assert.equal((await amts('gin-tonic'))[1], '5–6⅔ oz');
  assert.equal((await amts('mojito'))[4], '1⅓–2 oz');

  await page.reload();
  await page.waitForSelector('.card');
  assert.deepEqual((await amts('sarti-spritz')).slice(0, 2), ['2 oz', '3 oz']);

  await openRecipe(page, 'sarti-spritz');
  assert.match(await page.textContent('.p-units'), /1 oz ≈ 3 cl · ½ oz ≈ 1,5 cl/);
  assert.ok((await page.textContent('[data-checklist]')).includes('2 oz'));
  assert.ok((await page.textContent('.slide[data-i="3"] .step-text')).includes('3 oz'));
  await page.click('.p-units [data-units="cl"]');
  assert.ok((await page.textContent('[data-checklist]')).includes('6 cl'));
  assert.ok((await page.textContent('.slide[data-i="3"] .step-text')).includes('9 cl'));
  await page.click('[data-act="close"]');
  await page.waitForSelector('#detail', { state: 'hidden' });
  await page.click('[data-act="settings"]');
  assert.equal(await page.getAttribute('#unitsTop [data-units="cl"]', 'aria-pressed'), 'true');
  assert.deepEqual(errors, []);
  await ctx.close();
});

const { NEGRONI } = await import('./fixtures.mjs');

function mockClaude(page, replies) {
  const requests = [];
  page.route('https://api.anthropic.com/**', async (route) => {
    const req = route.request();
    const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'POST, OPTIONS' };
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
    requests.push({ headers: await req.allHeaders(), body: req.postDataJSON() });
    const r = replies.shift();
    if (r.status) return route.fulfill({ status: r.status, headers: { ...cors, 'content-type': 'application/json', 'x-should-retry': 'false' }, body: JSON.stringify({ type: 'error', error: { type: 'authentication_error', message: 'invalid x-api-key' } }) });
    return route.fulfill({
      status: 200, headers: { ...cors, 'content-type': 'application/json' },
      body: JSON.stringify({ id: `msg_${requests.length}`, type: 'message', role: 'assistant', model: 'claude-opus-5-5', stop_sequence: null, usage: { input_tokens: 10, output_tokens: 10 }, ...r }),
    });
  });
  return requests;
}
const toolUse = (id, input) => ({ type: 'tool_use', id, name: 'add_recipe', input });

test('Mixxer: Schlüssel einrichten, Rezept per Chat anlegen, hinzufügen, öffnen und löschen', async () => {
  const { ctx, page, errors } = await open();
  const requests = mockClaude(page, [
    { status: 401 },
    // 1. Versuch mit ungültigem Platzhalter → Mixxer schickt Fehler zurück, Claude korrigiert
    { content: [{ type: 'text', text: 'Gern – ein **Negroni**.' }, toolUse('toolu_1', { ...NEGRONI, steps: [{ title: 'x', text: '{{7}} rein', timer: null }] })], stop_reason: 'tool_use' },
    { content: [toolUse('toolu_2', NEGRONI)], stop_reason: 'tool_use' },
    { content: [{ type: 'text', text: 'Prost!' }], stop_reason: 'end_turn' },
  ]);

  // Erst zeigt Mixxer, was er kann – nach dem Schlüssel fragt er beim ersten Senden
  await page.click('#mixxerFab');
  await page.waitForSelector('[data-suggest="Negroni"]');
  // Arbeitsweise „Mit API-Schlüssel“ wählen (Standard ist die kostenlose Claude-App)
  await page.click('[data-mx="settings"]');
  await page.click('[data-mxmode="api"]');
  await page.click('[data-mx="back"]');
  await page.waitForSelector('[data-suggest="Negroni"]');
  assert.equal(await page.$('#mxKey'), null);
  await page.fill('#mxText', 'Mach mir einen Negroni');
  await page.keyboard.press('Enter');
  await page.waitForSelector('#mxKey');
  assert.match(await page.textContent('.mx-info'), /Negroni/);
  await page.fill('#mxKey', 'sk-ant-falsch-00000000000000000000');
  await page.click('[data-mx="save-key"]'); // schickt die wartende Nachricht → 401
  await page.waitForSelector('.mx-warn');
  assert.match(await page.textContent('.mx-warn'), /nicht akzeptiert/);

  await page.fill('#mxKey', 'sk-ant-test-000000000000000000000000');
  await page.click('[data-mx="save-key"]'); // wartende Nachricht wird erneut geschickt
  await page.waitForSelector('.mx-recipe');

  // Anfrage an Claude
  const first = requests[1];
  assert.equal(first.headers.authorization, 'Bearer sk-ant-test-000000000000000000000000');
  assert.equal(first.headers['anthropic-dangerous-direct-browser-access'], 'true');
  assert.equal(first.body.model, 'claude-opus-5-5');
  assert.equal(first.body.fallbacks, 'default');
  assert.equal(first.body.tools[0].name, 'add_recipe');
  assert.match(first.body.system, /sarti-spritz: Sarti Spritz/);
  assert.equal(first.body.messages.at(-1).content.at(-1).text, 'Mach mir einen Negroni');
  // Korrekturrunde: Fehler-Ergebnis für toolu_1
  const retry = requests[2].body.messages.at(-1).content[0];
  assert.deepEqual([retry.type, retry.tool_use_id, retry.is_error], ['tool_result', 'toolu_1', true]);

  // Vorschau: oz wurde in cl umgerechnet
  assert.match(await page.textContent('.mx-recipe'), /3 cl\s*Gin/);
  assert.equal(await page.innerHTML('.mx-msg.bot >> nth=1'), 'Gern – ein <b>Negroni</b>.');
  await page.click('.mx-add');
  assert.match(await page.textContent('.mx-add'), /Hinzugefügt/);
  assert.ok(await page.$('.card[data-id="negroni"] .badge'), 'Karte mit Mixxer-Badge');

  // Folgenachricht enthält das Ergebnis des Werkzeugs
  await page.fill('#mxText', 'Danke!');
  await page.click('.mx-send');
  await page.waitForSelector('.mx-msg.bot >> text=Prost!');
  const follow = requests[3].body.messages.at(-1).content;
  assert.equal(follow[0].tool_use_id, 'toolu_2');
  assert.match(follow[0].content, /hinzugefügt \(id: negroni\)/);

  // Öffnen aus der Vorschau → Mix-Modus
  await page.click('.mx-add');
  await page.waitForSelector('#detail[data-ready]');
  assert.equal(await page.textContent('.d-name'), 'Negroni');
  assert.ok((await page.textContent('#track')).includes('3 cl Gin'));
  await page.click('[data-act="close"]');
  await page.waitForSelector('#detail', { state: 'hidden' });

  // Bleibt gespeichert, lässt sich löschen – mit „Rückgängig“
  await page.reload();
  await page.waitForSelector('.card[data-id="negroni"]');
  await page.click('.manage-btn');
  await page.click('[data-bartab="drinks"]');
  await page.click('[data-delete="negroni"]');
  await page.waitForFunction(() => !document.querySelector('.card[data-id="negroni"]'));
  await page.click('#toastAct');
  await page.waitForSelector('.card[data-id="negroni"]', { state: 'attached' });
  await page.click('[data-delete="negroni"]');
  await page.waitForFunction(() => !document.querySelector('.card[data-id="negroni"]'));
  await page.click('[data-sheet="done"]');
  await page.reload();
  await page.waitForSelector('.card');
  assert.equal(await page.$('.card[data-id="negroni"]'), null);
  assert.deepEqual(errors.filter((e) => !/401|Failed to load resource/.test(e)), []);
  await ctx.close();
});

test('Favoriten, zuletzt gemixt, Filter zurücksetzen', async () => {
  const { ctx, page, errors } = await open();
  const ids = () => page.$$eval('.card', (c) => c.map((x) => x.dataset.id));
  assert.equal(await page.$('[data-filter="fav"]'), null);
  await page.click('.card[data-id="mojito"] .fav');
  assert.equal(await page.getAttribute('.card[data-id="mojito"] .fav', 'aria-pressed'), 'true');
  await page.click('[data-filter="fav"]');
  await page.waitForTimeout(400);
  assert.deepEqual(await ids(), ['mojito']);
  assert.equal(await page.textContent('#resultCount'), '1 Drink');
  await page.click('#resetBtn');
  assert.equal((await ids()).length, data.recipes.length);
  assert.equal(await page.isHidden('#resetBtn'), true);

  await openRecipe(page, 'white-russian');
  await page.click('[data-act="close"]');
  await page.waitForSelector('#detail', { state: 'hidden' });
  await openRecipe(page, 'gin-tonic');
  await page.click('[data-act="close"]');
  await page.waitForSelector('#detail', { state: 'hidden' });
  await page.click('[data-filter="recent"]');
  await page.waitForTimeout(400);
  assert.deepEqual(await ids(), ['gin-tonic', 'white-russian']);
  await page.reload();
  await page.waitForSelector('[data-filter="fav"]');
  assert.equal(await page.getAttribute('.card[data-id="mojito"] .fav', 'aria-pressed'), 'true');
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('Was kann ich mixen: Zutaten zu Hause auswählen, Ergebnis sofort, Filter und Einkaufsliste', async () => {
  const { ctx, page, errors } = await open();
  const ids = () => page.$$eval('.card', (c) => c.map((x) => x.dataset.id));
  // Vor der Auswahl: Einladung statt Filter, keine Hinweise auf Karten
  assert.equal(await page.$('.card .miss'), null);
  await page.click('[data-filter="setup"]');
  await page.waitForSelector('#sheet.open');
  assert.match(await page.textContent('#barResult'), /Noch nichts ausgewählt/);
  // Das Sheet passt auf den Bildschirm: „Fertig“ ist sichtbar, die Liste scrollt innen
  await page.waitForTimeout(400); // Einblend-Animation
  const done = await (await page.$('[data-sheet="done"]')).boundingBox();
  assert.ok(done.y + done.height <= 664, `Fertig liegt bei ${done.y + done.height}`);
  // Gruppen und Suche
  assert.ok((await page.$$eval('.sel-group h3', (h) => h.map((x) => x.textContent))).includes('Spirituosen'));
  await page.fill('#ingSearch', 'wod');
  assert.deepEqual(await page.$$eval('[data-ingname]:not([hidden])', (l) => l.map((x) => x.dataset.ingname)), ['wodka']);
  await page.fill('#ingSearch', '');

  // Wodka + Kaffeelikör → noch nichts, aber „Sahne“ würde 1 Drink freischalten
  await page.click('[data-ing="wodka"]');
  await page.click('[data-ing="kaffeelikör"]');
  assert.match(await page.textContent('#barResult'), /0 Drinks kannst du mixen · bei 2 fehlt nur eine Zutat/);
  assert.match(await page.textContent('[data-ing="sahne"]'), /\+1 mixbar/);
  assert.ok(await page.$('[data-sheet="show-almost"]'), 'bei 0 mixbaren Drinks: „Fast mixbar“ anzeigen');
  await page.click('[data-ing="sahne"]');
  assert.match(await page.textContent('#barResult'), /1 Drink kannst du mixen/);
  await page.click('[data-sheet="show-can"]');
  await page.waitForSelector('#sheet', { state: 'hidden' });
  assert.deepEqual(await ids(), ['white-russian']);
  assert.match(await page.textContent('[data-filter="can"]'), /Kann ich mixen · 1/);
  assert.match(await page.textContent('.card[data-id="white-russian"] .miss'), /Alles da/);

  // „Fehlt 1“ zeigt, was mit einer Zutat mehr ginge
  await page.click('[data-filter="almost"]');
  await page.waitForTimeout(400);
  assert.deepEqual((await ids()).sort(), ['espresso-martini', 'ube-white-russian']);
  assert.match(await page.textContent('.card[data-id="espresso-martini"] .miss'), /Fehlt: Espresso/);

  // Bleibt gespeichert
  await page.reload();
  await page.waitForSelector('[data-filter="can"]');

  // Mix-Modus: fehlende Zutat markiert, Einkaufsliste nennt sie
  await page.click('[data-filter="all"]');
  await openRecipe(page, 'mojito');
  assert.match(await page.textContent('[data-checklist]'), /fehlt in deiner Bar/);
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.evaluate(() => { delete Navigator.prototype.share; });
  await page.click('[data-act="shop"]');
  await page.waitForSelector('#toast.show');
  assert.match(await page.evaluate(() => navigator.clipboard.readText()), /Einkaufsliste – Mojito für 1 Drink[\s\S]*Weißer Rum.*– fehlt/);
  // Zutaten während der Schritte nachsehen, Escape schließt nur das Sheet
  await next(page); await next(page);
  await page.click('[data-act="ings"]');
  await page.waitForSelector('#sheet.open');
  assert.match(await page.textContent('.ing-sheet'), /Weißer Rum/);
  await page.keyboard.press('Escape');
  await page.waitForSelector('#sheet', { state: 'hidden' });
  assert.equal(await page.isVisible('#detail'), true);
  await page.click('[data-act="close"]');
  await page.waitForSelector('#detail', { state: 'hidden' });

  // Mixxer schlägt einen Drink mit meinen Zutaten vor
  await page.click('#mixxerFab');
  await page.waitForSelector('.mx-suggest .mine');
  assert.match(await page.getAttribute('.mx-suggest .mine', 'data-suggest'), /Wodka, Kaffeelikör, Sahne|Kaffeelikör.*Sahne.*Wodka|Wodka/);
  await page.click('[data-mx="close"]');

  // Zurücksetzen → wieder alles ohne Filter, mit Rückgängig
  await page.click('.manage-btn');
  await page.click('[data-ingsel="reset"]');
  assert.match(await page.textContent('#barResult'), /Noch nichts ausgewählt/);
  await page.click('#toastAct');
  assert.match(await page.textContent('#barResult'), /1 Drink kannst du mixen/);
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('Cups: alles in den eigenen Messbechern (1,5 / 3 cl), einstellbar und proportional', async () => {
  const { ctx, page, errors } = await open();
  await setting(page, '[data-view="detail"]');
  await setting(page, '#unitsTop [data-units="cups"]');
  const amts = (id) => page.$$eval(`.card[data-id="${id}"] .amt`, (a) => a.map((x) => x.textContent));
  assert.deepEqual(await amts('sarti-spritz'), ['2× 3 cl', '3× 3 cl', '1 Schuss']);
  assert.deepEqual(await amts('white-russian'), ['1× 3 cl + 1× 1,5 cl', '1× 1,5 cl', '1× 3 cl']);

  // Mix-Modus: Becher in Checkliste und Schritten, Hinweis auf Skalierung, Rezeptmenge zum Vergleich
  await openRecipe(page, 'white-russian');
  const list = await page.textContent('[data-checklist]');
  assert.match(list, /Abgemessen mit deinen Cups \(1,5 \/ 3 cl\)/);
  assert.match(list, /etwa 10 % kleiner/);
  assert.match(list, /Rezept 5 cl/);
  assert.ok((await page.textContent('#track')).includes('1× 3 cl + 1× 1,5 cl'));
  await page.click('[data-act="plus"]');
  assert.ok((await page.textContent('[data-checklist]')).includes('2× 3 cl + 2× 1,5 cl'), 'Portionen vervielfachen die Becher');
  await page.click('[data-act="close"]');
  await page.waitForSelector('#detail', { state: 'hidden' });

  // Andere Becher: 2 und 4 cl
  await page.click('[data-act="settings"]');
  await page.fill('[data-cup="0"]', '2');
  await page.fill('[data-cup="1"]', '4');
  await page.press('[data-cup="1"]', 'Tab');
  await page.click('[data-sheet="done"]');
  await page.waitForSelector('#sheet', { state: 'hidden' });
  assert.deepEqual(await amts('sarti-spritz'), ['1× 4 cl + 1× 2 cl', '2× 4 cl', '1 Schuss']);

  // Becher in oz (1 oz = 3 cl): ½ und 1 oz
  await page.click('[data-act="settings"]');
  await page.fill('[data-cup="0"]', '0.5');
  await page.fill('[data-cup="1"]', '1');
  await page.press('[data-cup="1"]', 'Tab');
  await page.click('[data-cupunit="oz"]');
  await page.click('[data-sheet="done"]');
  await page.waitForSelector('#sheet', { state: 'hidden' });
  assert.deepEqual(await amts('sarti-spritz'), ['2× 1 oz', '3× 1 oz', '1 Schuss']);

  await page.reload();
  await page.waitForSelector('.card');
  assert.deepEqual(await amts('sarti-spritz'), ['2× 1 oz', '3× 1 oz', '1 Schuss'], 'bleibt gespeichert');
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('Mixxer ohne API-Kosten: Anfrage für die Claude-App kopieren, Antwort einfügen, Rezept übernehmen', async () => {
  const { ctx, page, errors } = await open();
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write']);
  let apiCalls = 0;
  await page.route('https://api.anthropic.com/**', (r) => { apiCalls++; return r.abort(); });
  await page.click('#mixxerFab');
  await page.waitForSelector('[data-suggest="Negroni"]');
  assert.match(await page.textContent('#mxBody'), /Ohne Zusatzkosten/);
  await page.click('[data-suggest="Negroni"]');
  await page.waitForSelector('.mx-handoff');
  assert.equal(await page.getAttribute('.mx-handoff a', 'href'), 'https://claude.ai/new');
  await page.click('[data-mx="copy-prompt"]');
  const prompt = await page.evaluate(() => navigator.clipboard.readText());
  assert.match(prompt, /Lege dieses Rezept an: Negroni/);
  assert.match(prompt, /"variationOf"/);
  assert.match(prompt, /sarti-spritz/);

  // Kaputte Antwort → verständlicher Hinweis
  await page.fill('.mx-paste', 'Hier ist dein Rezept: { "name": "Negroni", ');
  await page.click('[data-mx="import"]');
  await page.waitForSelector('.mx-msg.bot.muted >> text=fehlerhaft');

  // Antwort, wie Claude sie schreibt: Text + json-Codeblock
  const answer = 'Gern!\n```json\n' + JSON.stringify(NEGRONI, null, 2) + '\n```\nProst!';
  await page.fill('.mx-paste', answer);
  await page.click('[data-mx="import"]');
  await page.waitForSelector('.mx-recipe');
  assert.match(await page.textContent('.mx-recipe'), /3 cl\s*Gin/);
  await page.click('.mx-add');
  assert.ok(await page.$('.card[data-id="negroni"]'), 'Rezept in der Übersicht');

  // Antwort direkt ins Eingabefeld einfügen geht auch
  await page.fill('#mxText', '```json\n' + JSON.stringify({ ...NEGRONI, name: 'Negroni Sbagliato' }) + '\n```');
  await page.click('.mx-send');
  await page.waitForSelector('.mx-recipe >> text=Negroni Sbagliato');
  assert.equal(apiCalls, 0, 'keine API-Anfrage');
  assert.deepEqual(errors, []);
  await ctx.close();
});
