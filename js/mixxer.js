// Mixxer – Chat-Barkeeper, der per Claude neue Rezepte für die MixBar anlegt.
// Läuft komplett im Browser: Der API-Schlüssel bleibt auf dem Gerät, Anfragen gehen direkt an Anthropic.

import { GLASSES, GARNISH, INSIDE, TEXTURES, ICE, normArt } from './art-spec.js';
import { inClaude } from './host.js';

export const OZ_CL = 3; // Bar-Faustregel: 1 oz ≈ 3 cl, ½ oz ≈ 1,5 cl

const MODEL = 'claude-opus-5-5';
const HEX = /^#[0-9a-f]{6}$/i;

const str = (t) => ({ type: 'string', description: t });
const nul = (type, t) => ({ type: [type, 'null'], description: t });

export const RECIPE_TOOL = {
  name: 'add_recipe',
  description:
    'Zeigt ein vollständiges Cocktail-Rezept als Vorschau, das der Nutzer mit einem Tipp zur MixBar hinzufügen kann. ' +
    'Für jedes neue oder geänderte Rezept aufrufen – Rezepte nie nur als Fließtext schreiben.',
  strict: true,
  input_schema: {
    type: 'object',
    additionalProperties: false,
    required: ['name', 'category', 'variationOf', 'color', 'accent', 'glass', 'ice', 'method', 'art', 'ingredients', 'steps', 'garnish', 'tips'],
    properties: {
      name: str('Name des Drinks'),
      category: str('Kategorie, möglichst eine vorhandene (z. B. Spritz, Highball, Short Drink, Tropical, Creamy, Sour, Alkoholfrei)'),
      variationOf: nul('string', 'id eines vorhandenen Basis-Rezepts, wenn es eine Variation davon ist, sonst null'),
      color: str('Farbe des fertigen Drinks als #RRGGBB'),
      accent: str('Helle, auf dunklem Grund gut lesbare Akzentfarbe passend zum Drink als #RRGGBB'),
      glass: {
        type: 'object',
        additionalProperties: false,
        required: ['type', 'name', 'chill', 'chillNote'],
        properties: {
          type: { type: 'string', enum: GLASSES },
          name: str('Glasname auf Deutsch, z. B. "Tumbler"'),
          chill: { type: 'boolean', description: 'Glas vorkühlen?' },
          chillNote: str('Kurzer Hinweis zum Vorkühlen (oder warum nicht nötig)'),
        },
      },
      ice: str('Eis im Glas, kurz, z. B. "Großer Eiswürfel", "Crushed Ice", "Eis nur im Shaker"'),
      method: str('Kurz-Methode, z. B. "Shaken", "Gerührt", "Gebaut im Glas"'),
      art: {
        type: 'object',
        additionalProperties: false,
        required: ['garnish', 'inside', 'texture', 'ice', 'fill', 'foam', 'layer'],
        description: 'Angaben für die gezeichnete Illustration – sie soll genau zeigen, was im und am Glas ist',
        properties: {
          garnish: { type: 'array', items: { type: 'string', enum: GARNISH }, description: 'Alle sichtbaren Garnituren am/auf dem Glas, passend zu den Garnitur-Zutaten (z. B. ["mint", "lime-wheel", "straw"]); leer, wenn keine' },
          inside: { type: 'array', items: { type: 'string', enum: INSIDE }, description: 'Was man im Glas sieht (z. B. gemuddelte Limette, Minzblätter, Maracujakerne); sonst leer' },
          texture: { type: 'string', enum: TEXTURES, description: 'clear = klar, sparkling = mit Kohlensäure, creamy = cremig/undurchsichtig (Sahne, Kokos, geblendet), foam = Schaumkrone (Eiweiß, Espresso), layered = oben schwimmende Schicht' },
          ice: { type: 'string', enum: ICE },
          fill: { type: 'number', description: 'Füllhöhe 0.3–0.95' },
          foam: nul('string', 'Schaumfarbe #RRGGBB bei texture=foam, sonst null'),
          layer: nul('string', 'Farbe der oben schwimmenden Schicht bei texture=layered (z. B. Sahne), sonst null'),
        },
      },
      ingredients: {
        type: 'array',
        description: 'Zutaten in Reihenfolge; Garnitur-Zutaten mit garnish=true ans Ende',
        items: {
          type: 'object',
          additionalProperties: false,
          required: ['name', 'amount', 'amountMax', 'unit', 'note', 'optional', 'garnish', 'bottleSizeCl'],
          properties: {
            name: str('Zutat'),
            amount: { type: 'number', description: 'Menge für einen Drink' },
            amountMax: nul('number', 'Obergrenze bei Spannen (z. B. 15–20), sonst null'),
            unit: str('"cl" für Flüssigkeiten (oz umrechnen: 1 oz = 3 cl), "Schuss", "Dash", "BL" (Barlöffel) oder "" für Stückzahlen'),
            note: nul('string', 'kurzer Zusatz, z. B. "frisch gepresst", sonst null'),
            optional: { type: 'boolean' },
            garnish: { type: 'boolean', description: 'true, wenn nur zur Garnitur' },
            bottleSizeCl: nul('number', 'Übliche Flaschengröße in cl für den Einkaufsrechner (70, 75, 100 …), sonst null'),
          },
        },
      },
      steps: {
        type: 'array',
        description: 'Ein Handgriff pro Schritt. {{n}} setzt Zutat n (0-basiert) mit Menge ein.',
        items: {
          type: 'object',
          additionalProperties: false,
          required: ['title', 'text', 'timer'],
          properties: {
            title: str('1–2 Wörter'),
            text: str('Anweisung, z. B. "{{0}} und {{1}} in den Shaker geben."'),
            timer: nul('integer', 'Sekunden für Shaken/Rühren, sonst null'),
          },
        },
      },
      garnish: {
        type: 'object',
        additionalProperties: false,
        required: ['text', 'how', 'options'],
        properties: {
          text: str('Garnitur kurz, oder "Keine"'),
          how: str('Wie garnieren'),
          options: { type: 'array', items: { type: 'string' } },
        },
      },
      tips: { type: 'array', items: { type: 'string' }, description: '1–3 kurze Profi-Tipps' },
    },
  },
};

function systemPrompt(recipes) {
  const list = recipes.map((r) => `- ${r.id}: ${r.name} (${r.category})`).join('\n');
  return `Du bist Mixxer, der Barkeeper in der App „MixBar“. Die App zeigt Cocktail-Rezepte und führt beim Mixen Schritt für Schritt durch.

Deine Aufgabe: Wenn der Nutzer einen Drink möchte (per Name oder Beschreibung), legst du ihn mit dem Werkzeug add_recipe an. Der Nutzer sieht dann eine Vorschau und fügt das Rezept per Tipp hinzu. Möchte er Änderungen („weniger süß“, „mit Mezcal“), rufst du add_recipe erneut mit dem vollständigen, geänderten Rezept auf.

Regeln für Rezepte:
- Klassiker in der etablierten Spezifikation (IBA, wo vorhanden). Bei Eigenkreationen ausgewogene, erprobte Verhältnisse.
- Flüssige Mengen in cl. Amerikanische Angaben umrechnen: 1 oz = 3 cl, ½ oz = 1,5 cl, ¾ oz = 2,25 cl, 2 oz = 6 cl.
- Schritte: ein Handgriff pro Schritt, kurz und klar, im Imperativ. Zutaten im Text mit {{n}} referenzieren (n = Index in ingredients), dann erscheinen Menge und Name automatisch.
- Timer (Sekunden) bei Shaken (meist 12–15) und Rühren (meist 20–30).
- Ein Schritt zum Glas (Vorkühlen, Eis) ist nicht nötig – das zeigt die App separat. Die Garnitur gehört nicht in die Schritte, sondern in garnish.
- Illustration (art): garnish listet jede sichtbare Garnitur (z. B. Minzzweig + Limettenrad + Strohhalm), inside zeigt, was im Glas schwimmt (gemuddelte Limette, Minzblätter …), texture beschreibt die Optik (cremig, Schaum, Kohlensäure, Schicht). Das Bild soll zu den Zutaten passen.
- variationOf nur setzen, wenn es klar eine Variation eines vorhandenen Rezepts ist.
- Deutsch, Du-Form.

Antworte im Chat knapp (1–2 Sätze) und freundlich. Fragen, die keinen neuen Drink betreffen (Technik, Zutaten, Ersatz), beantwortest du kurz ohne Werkzeug. Rückfragen nur, wenn die Bitte wirklich mehrdeutig ist.

Bereits in der MixBar vorhandene Rezepte (id: Name):
${list}`;
}

/* ───────────────────────── Ohne API: Anfrage für die Claude-App ───────────────────────── */

/**
 * Anfrage, die man in der Claude-App (claude.ai, Abo oder kostenlos) einfügt.
 * Claude antwortet mit einem JSON-Rezept, das man wieder in MixBar einfügt – keine API-Kosten.
 */
export function chatPrompt(wish, recipes) {
  const rules = systemPrompt(recipes)
    .split('Regeln für Rezepte:')[1]
    .split('Antworte im Chat knapp')[0]
    .trim();
  const list = recipes.map((r) => `${r.id} (${r.name})`).join(', ');
  return `Du bist Barkeeper für meine Cocktail-App „MixBar“. Lege dieses Rezept an: ${wish}

Antworte nur mit einem einzigen JSON-Objekt in einem \`\`\`json-Codeblock, ohne weiteren Text davor oder danach. Das JSON muss genau diesem JSON-Schema entsprechen (alle Felder angeben, null wo nichts passt):
${JSON.stringify(RECIPE_TOOL.input_schema)}

Regeln:
${rules}

Vorhandene Rezept-IDs (nur für variationOf): ${list}`;
}

/** JSON-Rezept aus einer eingefügten Claude-Antwort holen (Codeblock oder nacktes JSON). */
export function extractRecipeJson(text) {
  const t = String(text || '');
  const block = t.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const start = t.indexOf('{');
  const end = t.lastIndexOf('}');
  const raw = block ? block[1] : start < 0 ? '' : t.slice(start, end > start ? end + 1 : undefined); // abgeschnitten → trotzdem versuchen
  if (!raw.trim()) return { data: null, error: 'Keine Antwort mit Rezept gefunden.' };
  try {
    const data = JSON.parse(raw);
    return { data: data?.input && !data.name ? data.input : data, error: null };
  } catch (e) {
    return { data: null, error: `Das JSON ist unvollständig oder fehlerhaft (${e.message}). Am besten die komplette Antwort kopieren.` };
  }
}

/* ───────────────────────── Rezept prüfen & normalisieren ───────────────────────── */

export function slugify(s) {
  return String(s).toLowerCase()
    .replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss')
    .normalize('NFKD').replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 48) || 'drink';
}

const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const text = (v, max = 400) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

/**
 * Prüft die Werkzeug-Eingabe und baut daraus ein Rezept im Format von recipes.json.
 * @returns {{ recipe: object|null, errors: string[] }}
 */
export function normalizeRecipe(input, { existingIds = [], collections = [] } = {}) {
  const errors = [];
  const i = input && typeof input === 'object' ? input : {};
  const name = text(i.name, 60);
  if (!name) errors.push('name fehlt');

  const ingredients = (Array.isArray(i.ingredients) ? i.ingredients : []).map((x) => {
    let unit = text(x?.unit, 12);
    let amount = num(x?.amount);
    let amountMax = num(x?.amountMax);
    if (/^oz$/i.test(unit)) { // Sicherheitsnetz: oz → cl
      unit = 'cl';
      amount = amount != null ? amount * OZ_CL : null;
      amountMax = amountMax != null ? amountMax * OZ_CL : null;
    }
    const ing = { name: text(x?.name, 60), amount, unit };
    if (amountMax != null && amount != null && amountMax > amount) ing.amountMax = amountMax;
    if (text(x?.note, 60)) ing.note = text(x.note, 60);
    if (x?.optional === true) ing.optional = true;
    if (x?.garnish === true) ing.garnish = true;
    const size = num(x?.bottleSizeCl);
    if (unit === 'cl' && size && size > 0 && !ing.garnish) ing.bottle = { size, label: 'Flasche', labelPlural: 'Flaschen' };
    return ing;
  }).filter((x) => x.name && x.amount != null && x.amount > 0);
  if (!ingredients.length) errors.push('ingredients leer oder ungültig (name + amount > 0 nötig)');

  const steps = (Array.isArray(i.steps) ? i.steps : []).map((s) => {
    const raw = text(s?.text);
    const bad = [...raw.matchAll(/\{\{(\d+)\}\}/g)].filter(([, n]) => !ingredients[+n]);
    if (bad.length) errors.push(`Schritt "${raw.slice(0, 40)}": Platzhalter ${bad.map((b) => b[0]).join(', ')} ohne passende Zutat`);
    const step = { title: text(s?.title, 30), text: raw };
    const t = num(s?.timer);
    if (t && t > 0) step.timer = Math.min(180, Math.round(t));
    return step;
  }).filter((s) => s.text);
  if (!steps.length) errors.push('steps leer');

  const g = i.glass || {};
  const art = i.art || {};
  const hexOr = (v, d) => (HEX.test(v || '') ? v : d);
  const color = hexOr(i.color, '#C98A4B');

  const recipe = {
    id: '',
    name,
    category: text(i.category, 30) || 'Mixxer',
    tags: [],
    variationOf: existingIds.includes(i.variationOf) ? i.variationOf : null,
    image: null,
    imageCredit: null,
    color,
    accent: hexOr(i.accent, '#F2C98C'),
    art: (() => {
      const a = normArt({ ...art, foam: HEX.test(art.foam || '') ? art.foam : null, layer: HEX.test(art.layer || '') ? art.layer : null });
      return {
        garnish: a.garnish,
        inside: a.inside,
        texture: a.texture,
        ice: ICE.includes(art.ice) ? art.ice : 'cubes',
        fill: Math.min(0.95, Math.max(0.3, num(art.fill) ?? 0.7)),
        ...(a.foam ? { foam: a.foam } : {}),
        ...(a.layer ? { layer: a.layer } : {}),
      };
    })(),
    glass: {
      type: GLASSES.includes(g.type) ? g.type : 'tumbler',
      name: text(g.name, 40) || 'Tumbler',
      chill: g.chill === true,
      chillNote: text(g.chillNote, 160),
    },
    ice: text(i.ice, 40) || 'Eiswürfel',
    method: text(i.method, 40) || 'Gebaut im Glas',
    ingredients,
    steps,
    garnish: {
      text: text(i.garnish?.text, 80) || 'Keine',
      how: text(i.garnish?.how, 200),
      options: (Array.isArray(i.garnish?.options) ? i.garnish.options : []).map((o) => text(o, 80)).filter(Boolean).slice(0, 4),
    },
    tips: (Array.isArray(i.tips) ? i.tips : []).map((t) => text(t, 240)).filter(Boolean).slice(0, 4),
    custom: true,
  };
  if (collections.length && Array.isArray(i.tags)) recipe.tags = i.tags.filter((t) => collections.includes(t));

  let id = slugify(name);
  if (existingIds.includes(id)) { let k = 2; while (existingIds.includes(`${id}-${k}`)) k++; id = `${id}-${k}`; }
  recipe.id = id;
  return { recipe: errors.length ? null : recipe, errors };
}

/* ───────────────────────── Schlüssel: lokal & per Einrichtungs-Link ───────────────────────── */

export const KEY_RE = /^sk-ant-[A-Za-z0-9_-]{20,}$/;
export const PUBLIC_URL = 'https://nevermeier.github.io/MixBar/';
const LOCAL_HOST = /^(localhost|127\.\d+\.\d+\.\d+|\[::1\]|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+|[\w-]+\.local)$/;
let localSetup = {};

/**
 * Nur beim lokalen Server (npm start / npm run lan): Konfiguration laden.
 * Den Schlüssel aus .env.local gibt der Server ausschließlich an localhost heraus.
 */
export async function loadLocalSetup() {
  if (location.protocol !== 'http:' || !LOCAL_HOST.test(location.hostname)) return localSetup;
  try {
    localSetup = (await import('../local-config.js')).default || {};
  } catch { localSetup = {}; }
  const key = localSetup.mixxerKey;
  if (key && KEY_RE.test(key) && (!store.get('mixxerKey', '') || store.get('mixxerKeyLocal', false))) {
    store.set('mixxerKey', key);
    store.set('mixxerKeyLocal', true); // folgt Änderungen in .env.local
  }
  return localSetup;
}

/**
 * Einrichtungs-Link „…#mixxer-key=sk-ant-…“: Schlüssel aus der Adresse nehmen und die Adresse sofort bereinigen.
 * Der Teil nach # wird von Browsern nie an einen Server geschickt.
 * @returns {string|null} gültiger Schlüssel, '' bei ungültigem Wert, null ohne Link
 */
export function takeKeyFromHash() {
  const m = location.hash.match(/^#mixxer-key=([^&]*)/);
  if (!m) return null;
  try { history.replaceState(null, '', location.pathname + location.search); } catch { /* eingebettet */ }
  let key = '';
  try { key = decodeURIComponent(m[1]).trim(); } catch { /* ungültig */ }
  return KEY_RE.test(key) ? key : '';
}

export function saveKey(key) {
  store.set('mixxerKey', key);
  store.set('mixxerKeyLocal', false);
  store.set('mixxerMode', 'api');
}

/** Ziele für den QR-Code: online (HTTPS, mit Offline-Modus) und – bei npm run lan – lokal im WLAN. */
function pairTargets() {
  const online = localSetup.publicUrl || (location.protocol === 'https:' ? location.origin + location.pathname : PUBLIC_URL);
  const out = [{ id: 'online', label: 'Online-Version', url: online, note: 'Empfohlen: läuft auch offline und hält das Display an. Der Schlüssel geht dabei nicht übers Netz – er steckt nur im QR-Code.' }];
  for (const u of localSetup.lanUrls || []) {
    out.push({ id: u, label: `WLAN · ${new URL(u).host}`, url: u, note: 'Nur solange „npm run lan“ auf diesem Rechner läuft und beide im selben WLAN sind. Ohne Offline-Modus und „Display an“ (Browser erlauben das nur über HTTPS).' });
  }
  return out;
}

/* ───────────────────────── Chat-UI ───────────────────────── */

const SUGGESTIONS = ['Negroni', 'Whiskey Sour', 'Aperol Spritz', 'Etwas Fruchtiges ohne Alkohol'];
const ICON = {
  spark: '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8Z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8Z"/></svg>',
  close: '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>',
  sliders: '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h10m4 0h2M4 17h4m4 0h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/></svg>',
  key: '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><circle cx="8" cy="15" r="4"/><path d="m11 12 9-9m-4 4 3 3m-6 0 2 2"/></svg>',
  send: '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h13m-6-6 6 6-6 6"/></svg>',
  trash: '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M10 11v6m4-6v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg>',
};

const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* privat */ } },
  del(k) { try { localStorage.removeItem(k); } catch { /* privat */ } },
};

function md(s, esc) {
  return esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\n/g, '<br>');
}

/**
 * @param {object} app Schnittstelle zur App
 *   recipes(): alle Rezepte · collections(): Sammlungs-IDs · add(recipe, replaceId?) · open(id)
 *   esc, toast, haptic, drinkArt, amountText
 */
export function initMixxer(app) {
  const root = document.getElementById('mixxer');
  const fab = document.getElementById('mixxerFab');
  let history = [];
  let pending = []; // offene tool_results: { id, text: () => string, isError }
  let busy = false;
  let client = null;
  let waiting = ''; // Nachricht, die auf einen API-Schlüssel wartet
  let lastMsg = '';

  root.innerHTML = `
    <div class="mx-panel" role="dialog" aria-modal="true" aria-label="Mixxer">
      <header class="mx-head">
        <div class="mx-avatar">${ICON.spark}</div>
        <div class="mx-title"><b>Mixxer</b><span>Dein Barkeeper für neue Rezepte</span></div>
        <button class="icon-btn" data-mx="settings" aria-label="Mixxer-Einstellungen">${ICON.sliders}</button>
        <button class="icon-btn" data-mx="close" aria-label="Schließen">${ICON.close}</button>
      </header>
      <div class="mx-body" id="mxBody"></div>
      <form class="mx-input" id="mxForm">
        <textarea id="mxText" rows="1" placeholder="Welchen Drink soll ich anlegen?" enterkeyhint="send" aria-label="Nachricht an Mixxer"></textarea>
        <button class="mx-send" type="submit" aria-label="Senden">${ICON.send}</button>
      </form>
    </div>`;
  const body = root.querySelector('#mxBody');
  const input = root.querySelector('#mxText');
  const form = root.querySelector('#mxForm');

  const scrollDown = () => requestAnimationFrame(() => { body.scrollTop = body.scrollHeight; });
  const bubble = (role, html, cls = '') => {
    const el = document.createElement('div');
    el.className = `mx-msg ${role} ${cls}`.trim();
    el.innerHTML = html;
    body.appendChild(el);
    scrollDown();
    return el;
  };

  // Arbeitsweisen: in claude.ai „direct“ (Claude über das eigene Konto) oder „chat“ (kopieren);
  // sonst „chat“ oder „api“ (eigener Schlüssel – in claude.ai blockiert die Seite fremde Server).
  let sampleFn = null;
  const modes = () => (inClaude() ? (sampleFn ? ['direct', 'chat'] : ['chat']) : ['chat', 'api']);
  const mode = () => {
    const m = store.get('mixxerMode', null);
    if (modes().includes(m)) return m;
    if (sampleFn) return 'direct';
    return store.get('mixxerKey', '') && !inClaude() ? 'api' : 'chat';
  };
  Promise.resolve(app.sample).then((fn) => {
    sampleFn = typeof fn === 'function' ? fn : null;
    if (sampleFn && !root.hidden && !busy && !turns.length) greet(); // Begrüßung passend zur neuen Möglichkeit
  }).catch(() => {});

  function greet() {
    body.innerHTML = '';
    bubble('bot', 'Hi, ich bin <b>Mixxer</b>. Nenn mir einen Drink oder beschreib, worauf du Lust hast – ich lege das Rezept für deine MixBar an, mit Schritten, Timer und passendem Bild.');
    if (mode() === 'direct') bubble('bot', 'Ich frage Claude direkt über dein Claude-Konto – ohne Schlüssel, ohne Zusatzkosten. Beim ersten Mal fragt Claude einmal, ob MixBar das darf.', 'muted');
    else if (mode() === 'chat') bubble('bot', 'Ohne Zusatzkosten über deine <b>Claude-App</b>: Ich schreibe dir die Anfrage, du schickst sie in Claude und fügst die Antwort hier ein.', 'muted');
    else if (!store.get('mixxerKey', '')) bubble('bot', 'Beim ersten Mal frage ich nach deinem Claude-API-Schlüssel – danach geht’s direkt los.', 'muted');
    const s = document.createElement('div');
    s.className = 'mx-suggest';
    const extra = app.suggestions?.() || [];
    s.innerHTML = [...extra, ...SUGGESTIONS.map((t) => ({ label: t, text: t }))]
      .map((x) => `<button type="button" data-suggest="${app.esc(x.text)}"${x.text !== x.label ? ' class="mine"' : ''}>${app.esc(x.label)}</button>`).join('');
    body.appendChild(s);
    form.hidden = false;
  }

  function showSettings(reason = '') {
    const key = store.get('mixxerKey', '');
    const customCount = app.recipes().filter((r) => r.custom).length;
    body.innerHTML = `
      <div class="mx-settings">
        <h3>Wie soll Mixxer arbeiten?</h3>
        <div class="seg mx-seg" role="tablist" aria-label="Arbeitsweise">
          ${modes().map((m) => `<button type="button" role="tab" data-mxmode="${m}" aria-selected="${mode() === m}">${{ direct: 'Direkt mit Claude', chat: 'Über Claude-App', api: 'Mit API-Schlüssel' }[m]}</button>`).join('')}
        </div>
        ${mode() === 'direct' ? `<p><b>Ohne Zusatzkosten und ohne Kopieren.</b> MixBar läuft hier in claude.ai und fragt Claude über dein Konto. Die Anfragen zählen zu deinem normalen Claude-Kontingent.</p>
        <p class="mx-fine">Eigene Rezepte werden hier in deinem privaten Speicher abgelegt und sind auf all deinen Geräten da, auf denen du diese Seite öffnest.</p>` : ''}
        ${mode() === 'chat' ? `<p><b>Ohne Zusatzkosten.</b> Mixxer schreibt die Anfrage, du schickst sie in der Claude-App (dein normales Konto) und fügst die Antwort wieder hier ein. Zwei Mal kopieren, fertig.</p>
        <p class="mx-fine">${inClaude() ? 'Bequemer: „Direkt mit Claude“ – erlaubt Claude für diese Seite, falls die Option fehlt.' : 'Mit API-Schlüssel geht es automatisch in einem Schritt, kostet aber ein paar Cent pro Rezept über ein Anthropic-Konto. Ganz ohne Kopieren und ohne Kosten: MixBar in claude.ai öffnen.'}</p>` : ''}
        <div ${mode() !== 'api' ? 'hidden' : ''}>
        <h3>Claude verbinden</h3>
        ${reason ? `<p class="${waiting && !key ? 'mx-info' : 'mx-warn'}">${app.esc(reason)}</p>` : ''}
        <p>Mixxer nutzt Claude über deinen eigenen API-Schlüssel. Du bekommst ihn in der Claude Console unter <b>Settings → API Keys</b>. Die Nutzung wird über dein Anthropic-Konto abgerechnet.</p>
        <label class="mx-field"><span>API-Schlüssel</span>
          <input id="mxKey" type="password" autocomplete="off" spellcheck="false" placeholder="sk-ant-…" value="${app.esc(key)}">
        </label>
        <p class="mx-fine">Der Schlüssel wird nur auf diesem Gerät gespeichert. Anfragen gehen direkt von hier an Anthropic.${store.get('mixxerKeyLocal', false) ? ' Er stammt aus <code>.env.local</code> auf diesem Rechner.' : ''}</p>
        <div class="mx-row">
          <button type="button" class="btn primary" data-mx="save-key">Speichern</button>
          ${key ? '<button type="button" class="btn ghost" data-mx="forget-key">Schlüssel entfernen</button>' : ''}
        </div>
        ${key ? `<h3>iPad oder iPhone verbinden</h3>
        <p>Zeigt einen QR-Code. Mit der Kamera scannen, im Browser bestätigen – fertig, ohne den Schlüssel abzutippen.</p>
        <button type="button" class="btn ghost" data-mx="pair">QR-Code anzeigen</button>
        <div id="mxPair"></div>` : ''}
        </div>
        <h3>Deine Mixxer-Rezepte</h3>
        <p>${customCount ? `${customCount} ${customCount === 1 ? 'Rezept' : 'Rezepte'} auf diesem Gerät.` : 'Noch keine eigenen Rezepte.'} Zum Löschen: „Meine Bar“ in der Übersicht.</p>
        ${customCount ? '<button type="button" class="btn ghost" data-mx="export">Als JSON kopieren</button><p class="mx-fine">Für <code>data/recipes.json</code> – dann sind sie auf allen Geräten.</p>' : ''}
        <button type="button" class="link" data-mx="back">Zurück zum Chat</button>
      </div>`;
    form.hidden = true;
    if (mode() === 'api') setTimeout(() => root.querySelector('#mxKey')?.focus(), 50);
  }

  /* Ohne API: Anfrage kopieren → in Claude schicken → Antwort einfügen */
  let lastPrompt = '';
  function handoff(msg) {
    body.querySelector('.mx-suggest')?.remove();
    bubble('me', app.esc(msg).replace(/\n/g, '<br>'));
    input.value = '';
    autosize();
    lastPrompt = chatPrompt(msg, app.recipes());
    const el = document.createElement('div');
    el.className = 'mx-handoff';
    el.innerHTML = `
      <ol>
        <li><span>Anfrage kopieren</span><button type="button" class="btn primary" data-mx="copy-prompt">Anfrage kopieren</button></li>
        <li><span>In der Claude-App einfügen und senden</span><a class="btn ghost" href="https://claude.ai/new" target="_blank" rel="noopener">Claude öffnen</a></li>
        <li><span>Claudes Antwort komplett kopieren und hier einfügen</span>
          <textarea class="mx-paste" rows="3" placeholder="Antwort von Claude hier einfügen …" aria-label="Antwort von Claude"></textarea>
          <button type="button" class="btn primary" data-mx="import">Rezept übernehmen</button></li>
      </ol>
      <details><summary>Anfrage ansehen</summary><textarea class="mx-prompt" readonly rows="6" aria-label="Anfrage an Claude">${app.esc(lastPrompt)}</textarea></details>`;
    body.appendChild(el);
    scrollDown();
  }
  function importAnswer(text, el) {
    const { data, error } = extractRecipeJson(text);
    if (!data) { bubble('bot', app.esc(error), 'muted'); return; }
    const { recipe, errors } = normalizeRecipe(data, { existingIds: app.recipes().map((r) => r.id), collections: app.collections() });
    if (!recipe) {
      lastPrompt = `Das Rezept-JSON war nicht gültig: ${errors.join('; ')}. Bitte schick das vollständige, korrigierte JSON noch einmal – nur den json-Codeblock.`;
      bubble('bot', `Da passt noch etwas nicht: ${app.esc(errors.join('; '))}. Kopier die Korrektur-Anfrage und schick sie in denselben Claude-Chat.`, 'muted');
      const b = document.createElement('div');
      b.className = 'mx-row';
      b.innerHTML = '<button type="button" class="btn ghost" data-mx="copy-prompt">Korrektur-Anfrage kopieren</button>';
      body.appendChild(b);
      scrollDown();
      return;
    }
    el?.remove();
    previewCard(recipe);
    app.haptic(10);
  }
  async function copyText(text, ok) {
    try { await navigator.clipboard.writeText(text); app.toast(ok); return true; } catch { return false; }
  }

  let pairTarget = 0;
  async function showPair() {
    const el = root.querySelector('#mxPair');
    const key = store.get('mixxerKey', '');
    if (!el || !key) return;
    const targets = pairTargets();
    const t = targets[Math.min(pairTarget, targets.length - 1)];
    const link = `${t.url}#mixxer-key=${encodeURIComponent(key)}`;
    let svg = '';
    try { svg = (await import('./vendor/qrcode.mjs')).qrSvg(link); } catch { svg = '<p class="mx-warn">QR-Code konnte nicht erzeugt werden.</p>'; }
    el.innerHTML = `<div class="mx-pair">
      ${targets.length > 1 ? `<div class="seg mx-seg" role="tablist" aria-label="Ziel">${targets.map((x, i) => `<button type="button" role="tab" data-pair="${i}" aria-selected="${x === t}">${app.esc(x.label)}</button>`).join('')}</div>` : ''}
      <div class="mx-qr" role="img" aria-label="QR-Code mit Einrichtungs-Link">${svg}</div>
      <p class="mx-fine">${app.esc(t.note)}</p>
      <p class="mx-warn">Der Code enthält deinen Schlüssel – nicht fotografieren, teilen oder als Screenshot behalten.</p>
      <div class="mx-row"><button type="button" class="btn ghost" data-mx="copy-link">Link kopieren</button><button type="button" class="btn ghost" data-mx="pair-hide">Ausblenden</button></div>
    </div>`;
    el.dataset.link = link;
    el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }

  function open() {
    root.hidden = false;
    document.body.classList.add('mixxer-open');
    requestAnimationFrame(() => root.classList.add('open'));
    if (!body.children.length) greet();
    if (!form.hidden) setTimeout(() => input.focus({ preventScroll: true }), 300);
  }
  function close() {
    root.classList.remove('open');
    document.body.classList.remove('mixxer-open');
    setTimeout(() => { root.hidden = true; }, 280);
  }

  async function getClient() {
    if (client) return client;
    const { default: Anthropic } = await import('./vendor/anthropic-sdk.mjs');
    client = new Anthropic({
      apiKey: store.get('mixxerKey', ''),
      dangerouslyAllowBrowser: true, // bewusst: Schlüssel gehört dem Nutzer und bleibt auf seinem Gerät
      timeout: 120_000,
      maxRetries: 2,
    });
    client.Anthropic = Anthropic;
    return client;
  }

  async function callClaude() {
    const c = await getClient();
    return c.beta.messages.create({
      model: MODEL,
      max_tokens: 16000,
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default', // bei einer Ablehnung übernimmt automatisch ein passendes Modell
      output_config: { effort: 'medium' },
      cache_control: { type: 'ephemeral' },
      system: systemPrompt(app.recipes()),
      tools: [RECIPE_TOOL],
      tool_choice: { type: 'auto' },
      messages: history,
    });
  }

  function previewCard(recipe) {
    const ings = recipe.ingredients.filter((x) => !x.garnish);
    const existing = app.recipes().find((r) => r.custom && r.name.toLowerCase() === recipe.name.toLowerCase());
    const el = document.createElement('div');
    el.className = 'mx-recipe';
    el.style.setProperty('--drink', recipe.color);
    el.style.setProperty('--accent', recipe.accent);
    el.innerHTML = `
      <div class="mx-recipe-art">${app.drinkArt(recipe)}</div>
      <div class="mx-recipe-body">
        <p class="eyebrow">${app.esc(recipe.category)} · ${app.esc(recipe.glass.name)} · ${app.esc(recipe.method)}</p>
        <h4>${app.esc(recipe.name)}</h4>
        <ul>${ings.map((x) => `<li><span class="amt">${app.amountText(x)}</span>${app.esc(x.name)}</li>`).join('')}</ul>
        <p class="mx-garnish">Garnitur: ${app.esc(recipe.garnish.text)} · ${recipe.steps.length} Schritte</p>
        <button type="button" class="btn primary mx-add">${existing ? 'Vorhandenes ersetzen' : 'Zur MixBar hinzufügen'}</button>
      </div>`;
    const state = { status: 'shown', id: null };
    el.querySelector('.mx-add').addEventListener('click', (e) => {
      if (state.id) { close(); app.open(state.id); return; }
      const saved = app.add(recipe, existing?.id);
      state.status = existing ? 'replaced' : 'added';
      state.id = saved.id;
      app.haptic(12);
      app.toast(`${recipe.name} ist jetzt in deiner MixBar`);
      e.currentTarget.textContent = 'Hinzugefügt ✓ · Öffnen';
      e.currentTarget.classList.replace('primary', 'ghost');
    });
    body.appendChild(el);
    scrollDown();
    return () => (state.status === 'shown'
      ? 'Vorschau wurde angezeigt. Der Nutzer hat das Rezept (noch) nicht hinzugefügt.'
      : `Der Nutzer hat das Rezept ${state.status === 'replaced' ? 'als Ersatz für das bisherige ' : ''}hinzugefügt (id: ${state.id}).`);
  }

  async function runTurn(retries = 0) {
    const res = await callClaude();
    if (res.stop_reason === 'refusal') {
      bubble('bot', 'Dabei kann ich leider nicht helfen. Frag mich gern nach einem anderen Drink.', 'muted');
      return;
    }
    history.push({ role: 'assistant', content: res.content }); // unverändert zurückgeben (inkl. Thinking-Blöcken)
    for (const b of res.content) if (b.type === 'text' && b.text.trim()) bubble('bot', md(b.text.trim(), app.esc));

    const uses = res.content.filter((b) => b.type === 'tool_use');
    if (!uses.length) return;
    const results = [];
    let failed = false;
    for (const u of uses) {
      if (res.stop_reason === 'max_tokens') {
        results.push({ id: u.id, text: () => 'Abgebrochen: Antwort war zu lang.', isError: true });
        failed = true;
        continue;
      }
      if (u.name !== RECIPE_TOOL.name) {
        results.push({ id: u.id, text: () => `Unbekanntes Werkzeug: ${u.name}`, isError: true });
        failed = true;
        continue;
      }
      const ids = app.recipes().map((r) => r.id);
      const { recipe, errors } = normalizeRecipe(u.input, { existingIds: ids, collections: app.collections() });
      if (!recipe) {
        results.push({ id: u.id, text: () => `Rezept ungültig: ${errors.join('; ')}. Bitte korrigiert erneut aufrufen.`, isError: true });
        failed = true;
      } else {
        results.push({ id: u.id, text: previewCard(recipe) });
      }
    }
    if (failed && retries < 2) {
      history.push({ role: 'user', content: toResultBlocks(results) });
      return runTurn(retries + 1);
    }
    if (failed) bubble('bot', 'Das Rezept ist mir nicht sauber gelungen. Versuch es bitte noch einmal.', 'muted');
    pending = results;
  }

  const toResultBlocks = (results) => results.map((r) => ({
    type: 'tool_result', tool_use_id: r.id, content: r.text(), ...(r.isError ? { is_error: true } : {}),
  }));

  /* In claude.ai: Claude direkt über das Konto des Nutzers fragen */
  let turns = [];
  let ctl = null;
  const DIRECT_ERR = {
    not_granted: 'MixBar darf Claude hier nicht fragen. Du kannst stattdessen den Weg „Über Claude-App“ nutzen (Einstellungen).',
    sampling_disabled: 'Claude ist für dieses Konto hier nicht verfügbar. Nutze den Weg „Über Claude-App“ (Einstellungen).',
    rate_limited: 'Gerade zu viele Anfragen oder dein Claude-Kontingent ist erreicht. Versuch es etwas später noch einmal.',
    session_expired: 'Bitte bei Claude neu anmelden und es dann noch einmal versuchen.',
    refused: 'Dabei kann Claude nicht helfen. Frag gern nach einem anderen Drink.',
    invalid_json: 'Claudes Antwort war kein vollständiges Rezept. Schick die Nachricht bitte noch einmal.',
    empty_completion: 'Claude hat nichts geantwortet. Formuliere den Wunsch etwas einfacher.',
    cancelled: 'Abgebrochen.',
  };
  async function sendDirect(msg, { correction = false } = {}) {
    busy = true;
    body.querySelector('.mx-suggest')?.remove();
    if (!correction) bubble('me', app.esc(msg).replace(/\n/g, '<br>'));
    input.value = '';
    autosize();
    const content = correction ? msg
      : turns.length ? `${msg}\n\nAntworte wieder nur mit dem vollständigen, geänderten Rezept als JSON nach demselben Schema.`
      : chatPrompt(msg, app.recipes());
    turns.push({ role: 'user', content });
    if (turns.length > 9) turns = [turns[0], ...turns.slice(-8)]; // Anweisung behalten, alten Verlauf kürzen
    ctl = new AbortController();
    const typing = bubble('bot', '<span class="dots"><i></i><i></i><i></i></span> <button type="button" class="link mx-stop" data-mx="stop">Abbrechen</button>', 'typing');
    try {
      const data = await sampleFn.json(turns, { signal: ctl.signal, cache: false });
      turns.push({ role: 'assistant', content: JSON.stringify(data) });
      const recipe0 = data && typeof data === 'object' && data.input && !data.name ? data.input : data;
      const { recipe, errors } = normalizeRecipe(recipe0, { existingIds: app.recipes().map((r) => r.id), collections: app.collections() });
      if (recipe) { previewCard(recipe); app.haptic(10); return; }
      bubble('bot', `Das Rezept war noch nicht ganz sauber (${app.esc(errors.join('; '))}).`, 'muted');
      const b = document.createElement('div');
      b.className = 'mx-row';
      b.innerHTML = '<button type="button" class="btn ghost" data-mx="fix">Von Claude korrigieren lassen</button>';
      b.dataset.fix = `Das Rezept-JSON war nicht gültig: ${errors.join('; ')}. Bitte schick das vollständige, korrigierte Rezept als JSON nach demselben Schema.`;
      body.appendChild(b);
      scrollDown();
    } catch (e) {
      turns.pop();
      const code = e?.code || 'upstream_error';
      bubble('bot', app.esc(DIRECT_ERR[code] || 'Die Verbindung zu Claude wurde unterbrochen. Bitte noch einmal versuchen.'), 'muted');
      if (code === 'not_granted' || code === 'sampling_disabled' || code === 'capability_disabled' || code === 'not_declared') sampleFn = null;
    } finally {
      typing.remove();
      busy = false;
      ctl = null;
    }
  }

  async function send(msg) {
    msg = msg.trim();
    if (!msg || busy) return;
    if (mode() === 'direct') {
      if (/```|^\s*\{/.test(msg)) { input.value = ''; autosize(); importAnswer(msg); return; }
      sendDirect(msg);
      return;
    }
    if (mode() === 'chat') {
      // Eingefügte Claude-Antwort direkt übernehmen
      if (/```|^\s*\{/.test(msg)) { input.value = ''; autosize(); importAnswer(msg); return; }
      handoff(msg);
      return;
    }
    if (!store.get('mixxerKey', '')) {
      waiting = msg;
      showSettings(`Gleich gibt’s „${msg.length > 40 ? `${msg.slice(0, 40)}…` : msg}“ – vorher brauche ich einmalig deinen Claude-API-Schlüssel.`);
      return;
    }
    if (!navigator.onLine) { bubble('bot', 'Du bist offline – Mixxer braucht eine Internetverbindung.', 'muted'); return; }
    busy = true;
    lastMsg = msg;
    body.querySelector('.mx-suggest')?.remove();
    bubble('me', app.esc(msg).replace(/\n/g, '<br>'));
    input.value = '';
    autosize();
    const savedPending = pending;
    const userMsg = { role: 'user', content: [...toResultBlocks(pending), { type: 'text', text: msg }] };
    const historyLen = history.length;
    history.push(userMsg);
    pending = [];
    const typing = bubble('bot', '<span class="dots"><i></i><i></i><i></i></span>', 'typing');
    try {
      await runTurn();
    } catch (err) {
      history.length = historyLen; // Verlauf konsistent halten
      pending = savedPending;
      handleError(err);
    } finally {
      typing.remove();
      busy = false;
    }
  }

  function handleError(err) {
    const A = client?.Anthropic;
    console.warn('Mixxer', err);
    if (A && err instanceof A.AuthenticationError) { client = null; waiting = lastMsg; showSettings('Der API-Schlüssel wurde nicht akzeptiert. Bitte prüfen.'); return; }
    if (A && err instanceof A.PermissionDeniedError) { bubble('bot', 'Dein API-Schlüssel hat keinen Zugriff auf dieses Modell.', 'muted'); return; }
    if (A && err instanceof A.RateLimitError) { bubble('bot', 'Gerade zu viele Anfragen – versuch es in einer Minute noch einmal.', 'muted'); return; }
    if (A && err instanceof A.APIConnectionError) { bubble('bot', 'Keine Verbindung zu Claude. Bist du online?', 'muted'); return; }
    if (A && err instanceof A.APIError) { bubble('bot', `Claude meldet einen Fehler (${err.status ?? '–'}). Bitte später noch einmal versuchen.`, 'muted'); return; }
    bubble('bot', 'Da ist etwas schiefgegangen. Bitte noch einmal versuchen.', 'muted');
  }

  function autosize() {
    input.style.height = 'auto';
    input.style.height = `${Math.min(140, input.scrollHeight)}px`;
  }

  /* Events */
  fab.addEventListener('click', () => { app.haptic(8); open(); });
  root.addEventListener('click', (e) => {
    if (e.target === root) { close(); return; }
    const md = e.target.closest('[data-mxmode]');
    if (md) { store.set('mixxerMode', md.dataset.mxmode); showSettings(); return; }
    const pt = e.target.closest('[data-pair]');
    if (pt) { pairTarget = +pt.dataset.pair; showPair(); return; }
    const s = e.target.closest('[data-suggest]');
    if (s) { send(s.dataset.suggest); return; }
    const b = e.target.closest('[data-mx]');
    if (!b) return;
    const a = b.dataset.mx;
    if (a === 'close') close();
    if (a === 'settings') showSettings();
    if (a === 'back') { turns = []; waiting = ''; greet(); history = []; pending = []; }
    if (a === 'save-key') {
      let v = root.querySelector('#mxKey').value.trim();
      const fromLink = v.match(/#mixxer-key=([^&\s]+)/); // auch ein kompletter Einrichtungs-Link darf eingefügt werden
      if (fromLink) { try { v = decodeURIComponent(fromLink[1]); } catch { /* bleibt ungültig */ } }
      if (!v) { app.toast('Bitte einen Schlüssel eingeben'); return; }
      if (!KEY_RE.test(v)) { app.toast('Das sieht nicht nach einem Claude-Schlüssel aus (sk-ant-…)'); return; }
      saveKey(v);
      store.set('mixxerMode', 'api');
      client = null;
      history = []; pending = [];
      greet();
      app.toast('Mixxer ist verbunden');
      if (waiting) { const m = waiting; waiting = ''; send(m); }
    }
    if (a === 'forget-key') { store.del('mixxerKey'); store.del('mixxerKeyLocal'); client = null; showSettings(); app.toast('Schlüssel entfernt'); }
    if (a === 'stop') { ctl?.abort(); return; }
    if (a === 'fix') { const t = b.closest('.mx-row').dataset.fix; b.closest('.mx-row').remove(); sendDirect(t, { correction: true }); return; }
    if (a === 'copy-prompt') {
      copyText(lastPrompt, 'Anfrage kopiert – jetzt in Claude einfügen').then((ok) => {
        if (ok) return;
        const d = body.querySelector('.mx-handoff details:last-of-type');
        if (d) { d.open = true; d.querySelector('textarea').select(); }
        app.toast('Bitte die Anfrage unten markieren und kopieren');
      });
    }
    if (a === 'import') {
      const h = b.closest('.mx-handoff');
      const t = h.querySelector('.mx-paste').value;
      if (!t.trim()) { app.toast('Erst Claudes Antwort einfügen'); return; }
      importAnswer(t, h);
    }
    if (a === 'pair') { pairTarget = 0; showPair(); }
    if (a === 'pair-hide') { const el = root.querySelector('#mxPair'); el.innerHTML = ''; delete el.dataset.link; }
    if (a === 'copy-link') {
      navigator.clipboard?.writeText(root.querySelector('#mxPair').dataset.link || '')
        .then(() => app.toast('Link kopiert – nur an dich selbst schicken'), () => app.toast('Kopieren nicht möglich'));
    }
    if (a === 'export') {
      const json = JSON.stringify(app.recipes().filter((r) => r.custom).map(({ custom, ...r }) => r), null, 2);
      navigator.clipboard?.writeText(json).then(() => app.toast('Rezepte als JSON kopiert'), () => app.toast('Kopieren nicht möglich'));
    }
  });
  form.addEventListener('submit', (e) => { e.preventDefault(); send(input.value); });
  input.addEventListener('input', autosize);
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); send(input.value); }
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !root.hidden) close(); });

  /** Nach einem neuen Schlüssel (z. B. aus einem Einrichtungs-Link) frisch verbinden. */
  function reconnect() { client = null; history = []; pending = []; if (!root.hidden) greet(); }

  return { open, close, reconnect };
}
