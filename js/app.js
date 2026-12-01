import { drinkArt, glassIcon } from './art.js';
import { loadAllPhotos, savePhoto, deletePhoto, resizeImage } from './photos.js';
import { initMixxer, OZ_CL, loadLocalSetup, takeKeyFromHash, saveKey } from './mixxer.js';
import { planCups, cupCombos, nearestCombo } from './cups.js';
import { inClaude, capability, safeHistory } from './host.js';
import { ingKey, requiredIngs, allIngredients as barIngredients, missingFor as barMissing, barSummary } from './bar.js';

/* ───────────────────────── Helpers ───────────────────────── */

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const haptic = (p = 8) => {
  // Nur nach einer echten Berührung vibrieren (Browser blockieren es sonst); iOS hat keine Vibration-API
  if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return;
  try { navigator.vibrate?.(p); } catch { /* ignorieren */ }
};
const nf = (v, d = 1) => v.toLocaleString('de-DE', { maximumFractionDigits: d });
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* privater Modus */ } },
};

const ICON = {
  shake: '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 8h8l-1 13H9Z M9 8l.5-3h5l.5 3 M10.5 5V3h3v2"/></svg>',
  ice: '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="9" width="9" height="9" rx="2" transform="rotate(-8 8.5 13.5)"/><rect x="12" y="5" width="8" height="8" rx="2" transform="rotate(10 16 9)"/></svg>',
  leaf: '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 19C5 10 10 5 20 4c0 10-5 15-14 15Zm0 0 8-8"/></svg>',
  close: '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>',
  camera: '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h3l2-3h6l2 3h3v11H4Z"/><circle cx="12" cy="13" r="3.5"/></svg>',
  sun: '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>',
  snow: '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2v20M3.5 7l17 10M20.5 7l-17 10M9 4l3 2 3-2M9 20l3-2 3 2"/></svg>',
  arrowR: '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14m-6-6 6 6-6 6"/></svg>',
  arrowL: '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12H5m6-6-6 6 6 6"/></svg>',
  check: '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>',
  bottle: '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M10 2h4v4l2 3v13H8V9l2-3Z"/></svg>',
  bulb: '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 18h6m-5 3h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3Z"/></svg>',
  trash: '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M10 11v6m4-6v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg>',
  play: '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7Z"/></svg>',
  heart: '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20s-7.5-4.6-9.3-9.2C1.4 7.4 3.6 4 7 4c2 0 3.5 1.1 5 3 1.5-1.9 3-3 5-3 3.4 0 5.6 3.4 4.3 6.8C19.5 15.4 12 20 12 20Z"/></svg>',
  list: '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r="1"/><circle cx="4.5" cy="12" r="1"/><circle cx="4.5" cy="18" r="1"/></svg>',
  share: '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12m-5-7 5-5 5 5M5 14v6h14v-6"/></svg>',
};

/* ───────────────────────── Mengen ───────────────────────── */

const FRACS = [[0.25, '¼'], [0.5, '½'], [0.75, '¾'], [1 / 3, '⅓'], [2 / 3, '⅔']];
function fmtCount(v) {
  const whole = Math.floor(v + 1e-9);
  const frac = v - whole;
  if (frac < 0.02) return String(whole);
  const f = FRACS.find(([k]) => Math.abs(frac - k) < 0.02);
  return f ? `${whole || ''}${f[1]}` : nf(v);
}
// cl → oz (1 oz ≈ 3 cl): auf das nächste Viertel bzw. Drittel runden, wie an der Bar üblich
function toOz(cl) {
  const oz = cl / OZ_CL;
  const q = Math.round(oz * 4) / 4;
  const t = Math.round(oz * 3) / 3;
  const v = Math.max(0.25, Math.abs(q - oz) <= Math.abs(t - oz) ? q : t);
  return { v, approx: Math.abs(v - oz) > 0.01 };
}
/* ── Cups: mit den eigenen Messbechern abmessen ── */
const UNITS = ['cl', 'oz', 'cups'];
const cupSizesCl = () => state.cups.sizes.filter((x) => x > 0).map((x) => (state.cups.unit === 'oz' ? x * OZ_CL : x));
const cupLabel = (cl) => (state.cups.unit === 'oz' ? `${fmtCount(cl / OZ_CL)} oz` : `${nf(cl, 2)} cl`);
const cupsSummary = () => [...state.cups.sizes].filter((x) => x > 0).sort((a, b) => a - b).map((x) => nf(x, 2)).join(' / ') + ` ${state.cups.unit}`;
const planCache = new WeakMap();
const recipeOf = (ing) => state.recipes.find((r) => r.ingredients.includes(ing));
const clMid = (ing) => (ing.amountMax ? (ing.amount + ing.amountMax) / 2 : ing.amount);
/** Skalierung + Becher-Kombination pro Zutat für ein Rezept (zwischengespeichert). */
function cupPlan(r) {
  const sig = cupSizesCl().join('/');
  const hit = planCache.get(r);
  if (hit && hit.sig === sig) return hit;
  const cl = r.ingredients.filter((i) => i.unit === 'cl');
  const p = planCups(cl.map(clMid), cupSizesCl());
  const plan = { sig, s: p.s, ratio: p.ratio, byIng: new Map(cl.map((i, k) => [i, p.picks[k]])) };
  planCache.set(r, plan);
  return plan;
}
function cupText(ing, n) {
  const r = recipeOf(ing);
  const plan = r ? cupPlan(r) : null;
  let pick = plan ? plan.byIng.get(ing) : nearestCombo(clMid(ing), cupCombos(cupSizesCl()));
  const s = plan ? plan.s : 1;
  if (!pick) return `${nf(clMid(ing) * s * n)} cl`; // zu viel zum Abmessen (z. B. Auffüllen)
  const pieces = pick.parts.reduce((a, [, c]) => a + c, 0) * n;
  if (pieces > 16) return `${nf(pick.v * n)} cl`; // große Runden: lieber Gesamtmenge
  return pick.parts.map(([size, c]) => `${c * n}× ${cupLabel(size)}`).join(' + ');
}

function amountText(ing, n = 1) {
  if (ing.unit === 'cl' && state.units === 'cups' && cupSizesCl().length) return cupText(ing, n);
  if (ing.unit === 'cl' && state.units === 'oz') {
    const a = toOz(ing.amount * n);
    const b = ing.amountMax ? toOz(ing.amountMax * n) : null;
    return `${a.approx || b?.approx ? '≈ ' : ''}${fmtCount(a.v)}${b ? `–${fmtCount(b.v)}` : ''} oz`;
  }
  const fmt = ing.unit ? (v) => nf(v) : fmtCount;
  let s = fmt(ing.amount * n);
  if (ing.amountMax) s += `–${fmt(ing.amountMax * n)}`;
  if (ing.unit) s += ` ${ing.unit}`;
  return s;
}
function litersText(ing, n) {
  if (ing.unit !== 'cl') return '';
  const max = (ing.amountMax ?? ing.amount) * n;
  if (max < 100) return '';
  const a = nf((ing.amount * n) / 100, 2);
  return ing.amountMax ? `${a}–${nf(max / 100, 2)} l` : `${a} l`;
}
function ingName(ing, n = 1) {
  return !ing.unit && ing.plural && ing.amount * n > 1 ? ing.plural : ing.name;
}
function bottleInfo(ing, n) {
  if (!ing.bottle) return null;
  const per = ing.unit === 'cl' ? (ing.amountMax ?? ing.amount) : ing.perUnitCl ? ing.perUnitCl * (ing.amountMax ?? ing.amount) : null;
  if (!per) return null;
  const total = per * n;
  const { size } = ing.bottle;
  const count = Math.max(1, Math.ceil(total / size - 1e-9));
  const label = count === 1 ? ing.bottle.label : ing.bottle.labelPlural;
  const sizeTxt = /\(/.test(label) ? '' : ` à ${nf(size / 100, 3)} l`;
  const share = total / size;
  const usage = count === 1 && share < 1 ? `${Math.max(1, Math.round(share * 100))} % davon` : `${nf(total)} cl gesamt`;
  return { text: `${count} ${label}${sizeTxt}`, usage };
}

/* ───────────────────────── State ───────────────────────── */

const state = {
  recipes: [],
  collections: [],
  photos: new Map(),
  filter: 'all',
  query: '',
  current: null,
  slides: [],
  step: 0,
  portions: 1,
  checked: new Map(),
  pushed: false,
  hidden: new Set(store.get('hidden', [])), // ausgeblendete Getränke (pro Gerät)
  have: new Set(store.get('have', [])), // Zutaten, die zu Hause sind
  barSet: store.get('barSet', false), // erst nach der ersten Auswahl wird gefiltert
  favs: new Set(store.get('favs', [])),
  recent: store.get('recent', []),
  units: ['cl', 'oz', 'cups'].includes(store.get('units', 'cl')) ? store.get('units', 'cl') : 'cl',
  cups: (() => {
    const c = store.get('cups', null);
    const sizes = Array.isArray(c?.sizes) ? c.sizes.map(Number).filter((x) => x > 0 && x <= 30).slice(0, 3) : [];
    return { sizes: sizes.length ? sizes : [1.5, 3], unit: c?.unit === 'oz' ? 'oz' : 'cl' };
  })(),
  view: store.get('view', 'compact') === 'detail' ? 'detail' : 'compact',
  barTab: 'ings',
  ingQuery: '',
};
const byId = (id) => state.recipes.find((r) => r.id === id);
const isVisible = (r) => !state.hidden.has(r.id);
const visibleRecipes = () => state.recipes.filter(isVisible);

/* ── Meine Bar: Zutaten, die zu Hause sind ── */
const missingFor = (r) => barMissing(r, state.have, state.barSet);
const allIngredients = () => barIngredients(state.recipes);
const isMissingIng = (ing) => state.barSet && !ing.garnish && !ing.optional && !state.have.has(ingKey(ing));

/* ───────────────────────── Medien ───────────────────────── */

function mediaHTML(r, { lazy = false } = {}) {
  const own = state.photos.get(r.id);
  const img = typeof r.image === 'object' && r.image ? r.image : { src: r.image };
  const src = own || img.src;
  const art = `<div class="art-wrap">${drinkArt(r)}</div>`;
  const credit = !own && img.src && r.imageCredit ? `<span class="credit">${esc(r.imageCredit)}</span>` : '';
  if (!src) return art;
  // Illustration bleibt darunter liegen: sie ist der Platzhalter, bis das Foto geladen ist
  const set = !own && img.srcset ? ` srcset="${esc(img.srcset)}" sizes="${esc(img.sizes || '(min-width: 768px) 33vw, 50vw')}"` : '';
  return `${art}<img src="${esc(src)}"${set} alt="${esc(r.name)}" decoding="async"${lazy ? ' loading="lazy"' : ''} onload="this.classList.add('ok')" onerror="this.remove()">${credit}`;
}

function refreshMedia(id) {
  const r = byId(id);
  $$(`[data-media="${id}"]`).forEach((el) => { el.innerHTML = mediaHTML(r); });
}

/* ───────────────────────── Übersicht ───────────────────────── */

function orderedRecipes() {
  const bases = state.recipes.filter((r) => !r.variationOf || !byId(r.variationOf));
  const out = [];
  for (const b of bases) {
    out.push(b);
    state.recipes.filter((v) => v.variationOf === b.id).forEach((v) => out.push(v));
  }
  return out;
}

function matches(r) {
  const f = state.filter;
  if (f.startsWith('cat:') && r.category !== f.slice(4)) return false;
  if (f.startsWith('tag:') && !(r.tags || []).includes(f.slice(4))) return false;
  if (f === 'fav' && !state.favs.has(r.id)) return false;
  if (f === 'recent' && !state.recent.includes(r.id)) return false;
  if (f === 'can' && (!state.barSet || missingFor(r).length)) return false;
  if (f === 'almost' && (!state.barSet || missingFor(r).length !== 1)) return false;
  const q = state.query.trim().toLowerCase();
  if (!q) return true;
  const hay = [r.name, r.category, r.glass.name, r.method, ...r.ingredients.map((i) => i.name)].join(' ').toLowerCase();
  return q.split(/\s+/).every((t) => hay.includes(t));
}

function metaChips(r) {
  return `<div class="meta">
    <span class="chip">${glassIcon(r.glass.type)}${esc(r.glass.name)}</span>
    <span class="chip">${ICON.shake}${esc(r.method)}</span>
    <span class="chip">${ICON.ice}${esc(r.ice)}</span>
  </div>`;
}

function favBtn(r) {
  const on = state.favs.has(r.id);
  return `<button class="fav" data-fav="${r.id}" aria-pressed="${on}" aria-label="${esc(r.name)} ${on ? 'aus Favoriten entfernen' : 'als Favorit merken'}">${ICON.heart}</button>`;
}

function cardHTML(r, i) {
  const base = r.variationOf && byId(r.variationOf);
  const vars = state.recipes.filter((v) => v.variationOf === r.id && isVisible(v));
  const ings = r.ingredients.filter((x) => !x.garnish);
  const miss = missingFor(r);
  const detail = state.view === 'detail';
  const eyebrow = `${base ? `Variation von ${esc(base.name)}` : esc(r.category)}${r.custom ? '<span class="badge">Mixxer</span>' : ''}`;
  return `<article class="card${base ? ' is-variation' : ''}${miss.length ? ' is-missing' : ''}" data-id="${r.id}" style="--drink:${r.color};--accent:${r.accent};--i:${i}">
    <div class="media" data-media="${r.id}">${mediaHTML(r, { lazy: i > 3 })}</div>
    ${favBtn(r)}
    <div class="card-body">
      <p class="eyebrow">${eyebrow}</p>
      <h2 class="name"><button class="card-link" data-go="${r.id}">${esc(r.name)}<span class="sr-only"> – Mix-Modus starten</span></button></h2>
      ${detail ? metaChips(r) : `<p class="card-sub">${esc(r.glass.name)} · ${esc(r.method)} · ${plural(ings.length, 'Zutat', 'Zutaten')}</p>`}
      ${miss.length ? `<p class="miss">Fehlt: ${miss.map((x) => esc(x.name)).join(', ')}</p>` : state.barSet ? '<p class="miss ok">Alles da</p>' : ''}
      ${detail ? `<ul class="ings">
        ${ings.map((x) => `<li><span class="amt">${amountText(x)}</span><span class="iname">${esc(x.name)}${x.note ? ` <small>${esc(x.note)}</small>` : ''}${x.optional ? ' <small>optional</small>' : ''}</span></li>`).join('')}
      </ul>
      <p class="garnish">${ICON.leaf}<span><b>Garnitur</b>${esc(r.garnish.text)}</span></p>` : ''}
      ${vars.length ? `<div class="variants">${detail ? '<span>Variationen</span>' : ''}${vars.map((v) => `<button class="vchip" data-open="${v.id}" style="--drink:${v.color};--accent:${v.accent}"><span class="sr-only">Variation </span>${esc(v.name)}</button>`).join('')}</div>` : ''}
      ${detail ? `<div class="card-cta" aria-hidden="true"><span>Mixen</span>${ICON.arrowR}</div>` : ''}
    </div>
  </article>`;
}

function renderChips() {
  // Nur Filter anzeigen, für die es sichtbare Getränke gibt
  const vis = visibleRecipes();
  const cats = [...new Set(vis.map((r) => r.category))];
  const cols = state.collections.filter((c) => vis.some((r) => (r.tags || []).includes(c.id)));
  const items = [['all', 'Alle']];
  if (vis.some((r) => state.favs.has(r.id))) items.push(['fav', '♥ Favoriten']);
  if (vis.some((r) => state.recent.includes(r.id))) items.push(['recent', 'Zuletzt gemixt']);
  if (state.barSet) {
    const sum = barSummary(vis, state.have);
    items.push(['can', `Kann ich mixen · ${sum.can.length}`]);
    if (sum.almost.length) items.push(['almost', `Fehlt 1 · ${sum.almost.length}`]);
  } else {
    items.push(['setup', 'Was kann ich mixen?']);
  }
  items.push(...cats.map((c) => [`cat:${c}`, c]), ...cols.map((c) => [`tag:${c.id}`, c.name]));
  if (!items.some(([k]) => k === state.filter)) state.filter = 'all';
  if (state.filter === 'setup') state.filter = 'all';
  $('#chips').innerHTML = items.map(([k, l]) =>
    `<button class="fchip${state.filter === k ? ' on' : ''}" data-filter="${esc(k)}" aria-pressed="${state.filter === k}">${esc(l)}</button>`).join('');
}

function renderGrid() {
  let list = orderedRecipes().filter(isVisible).filter(matches);
  if (state.filter === 'recent') list = state.recent.map(byId).filter((r) => r && list.includes(r));
  const grid = $('#grid');
  grid.className = `grid view-${state.view}`;
  grid.removeAttribute('aria-busy');
  grid.innerHTML = list.map(cardHTML).join('');
  const none = visibleRecipes().length === 0;
  $('#empty').hidden = list.length > 0;
  $('#empty').innerHTML = none
    ? 'Alle Getränke sind ausgeblendet. <button class="link" data-act="manage">Meine Bar bearbeiten</button>'
    : state.filter === 'can' || state.filter === 'almost'
      ? `Mit deinen Zutaten geht ${state.filter === 'can' ? 'noch nichts' : 'hier nichts'}. <button class="link" data-act="manage-ings">Zutaten auswählen</button>`
      : 'Nichts gefunden. <button class="link" data-act="reset">Filter zurücksetzen</button>';
  const n = state.hidden.size;
  const note = $('#hiddenNote');
  note.hidden = n === 0 || none;
  note.innerHTML = `${plural(n, 'Getränk', 'Getränke')} ausgeblendet · <button class="link" data-act="manage">Meine Bar bearbeiten</button>`;
  $('#manageCount').textContent = n ? String(n) : '';
  const active = state.filter !== 'all' || state.query.trim();
  $('#resultCount').textContent = plural(list.length, 'Drink', 'Drinks');
  $('#resetBtn').hidden = !active;
}

function rerender() { renderChips(); renderGrid(); }

/* ── Favoriten & zuletzt gemixt ── */
function toggleFav(id) {
  const on = !state.favs.has(id);
  on ? state.favs.add(id) : state.favs.delete(id);
  store.set('favs', [...state.favs]);
  haptic(8);
  $$(`[data-fav="${id}"]`).forEach((b) => {
    b.setAttribute('aria-pressed', String(on));
    b.setAttribute('aria-label', `${byId(id).name} ${on ? 'aus Favoriten entfernen' : 'als Favorit merken'}`);
  });
  renderChips();
  if (state.filter === 'fav') renderGrid();
  toast(on ? 'Als Favorit gemerkt' : 'Aus Favoriten entfernt');
}
function addRecent(id) {
  state.recent = [id, ...state.recent.filter((x) => x !== id)].slice(0, 12);
  store.set('recent', state.recent);
}

/* ── Meine Bar (Sheet) ── */
function selectionRowHTML(r) {
  const on = isVisible(r);
  const base = r.variationOf && byId(r.variationOf);
  return `<li class="sel-item${base ? ' is-var' : ''}"><button class="sel-row" data-toggle="${r.id}" role="switch" aria-checked="${on}" style="--drink:${r.color};--accent:${r.accent}">
    <span class="sel-dot" aria-hidden="true"></span>
    <span class="sel-name">${esc(r.name)}<small>${base ? `Variation von ${esc(base.name)}` : esc(r.category)}${r.custom ? ' · von Mixxer' : ''}</small></span>
    <span class="switch" aria-hidden="true"></span>
  </button>${r.custom ? `<button class="sel-del" data-delete="${r.id}" aria-label="${esc(r.name)} löschen">${ICON.trash}</button>` : ''}</li>`;
}
function ingRowHTML(e, unlock) {
  const on = state.have.has(e.key);
  const plus = !on && unlock.get(e.key);
  return `<li class="sel-item" data-ingname="${esc(e.name.toLowerCase())}"><button class="sel-row ing-row" data-ing="${esc(e.key)}" role="switch" aria-checked="${on}">
    <span class="sel-name">${esc(e.name)}<small>für ${plural(e.drinks.size, 'Drink', 'Drinks')}${plus ? ` · <em class="unlock">+${plus} mixbar</em>` : ''}</small></span>
    <span class="switch" aria-hidden="true"></span>
  </button></li>`;
}
function selectionCount() {
  return `${visibleRecipes().length} von ${state.recipes.length} sichtbar`;
}
function ingCount() {
  const all = allIngredients();
  return `${all.filter((e) => state.have.has(e.key)).length} von ${all.length} zu Hause`;
}
function barResultHTML() {
  if (!state.barSet) return '<p class="bar-result idle">Noch nichts ausgewählt – hak an, was du da hast.</p>';
  const { can, almost } = barSummary(visibleRecipes(), state.have);
  return `<div class="bar-result"><p><b>${plural(can.length, 'Drink', 'Drinks')}</b> kannst du mixen${almost.length ? ` · bei ${almost.length} fehlt nur eine Zutat` : ''}</p>
    ${can.length ? '<button class="btn primary" data-sheet="show-can">Anzeigen</button>'
    : almost.length ? '<button class="btn ghost" data-sheet="show-almost">Fast mixbar</button>' : ''}</div>`;
}
function barBodyHTML() {
  if (state.barTab === 'ings') {
    const all = allIngredients();
    const { unlock } = barSummary(visibleRecipes(), state.have);
    const groups = [...new Set(all.map((e) => e.group))];
    return `<p class="sheet-sub">Hak an, was du zu Hause hast – MixBar zeigt dir, was du damit mixen kannst.</p>
      <div id="barResult">${barResultHTML()}</div>
      <label class="search sheet-search"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>
        <input id="ingSearch" type="search" placeholder="Zutat suchen" autocomplete="off" value="${esc(state.ingQuery)}" aria-label="Zutat suchen"></label>
      <div class="sel-bar"><span id="ingCount">${ingCount()}</span>
        <span><button class="link" data-ingsel="all">Alle</button>${state.barSet ? '<button class="link" data-ingsel="reset">Zurücksetzen</button>' : ''}</span></div>
      <div class="sel-list">${groups.map((g) => `<section class="sel-group"><h3>${esc(g)}</h3><ul>${all.filter((e) => e.group === g).map((e) => ingRowHTML(e, unlock)).join('')}</ul></section>`).join('')}</div>`;
  }
  return `<p class="sheet-sub">Was gerade nicht zur Auswahl steht, ausschalten – es verschwindet aus Übersicht, Filtern und Suche.</p>
    <div class="sel-bar"><span id="selCount">${selectionCount()}</span>
      <span><button class="link" data-sel="none">Alle aus</button><button class="link" data-sel="all">Alle ein</button></span></div>
    <ul class="sel-list">${orderedRecipes().map(selectionRowHTML).join('')}</ul>`;
}
function openManage(tab) {
  if (tab) state.barTab = tab;
  openSheet(`<h2 class="sheet-title">Meine Bar</h2>
    <div class="seg" role="tablist" aria-label="Meine Bar">
      <button role="tab" data-bartab="ings" aria-selected="${state.barTab === 'ings'}">Zu Hause</button>
      <button role="tab" data-bartab="drinks" aria-selected="${state.barTab === 'drinks'}">Drinks ausblenden</button>
    </div>
    <div class="bar-body" id="barBody" role="tabpanel">${barBodyHTML()}</div>
    <button class="sheet-btn" data-sheet="done">Fertig</button>`, { label: 'Meine Bar' });
}
function refreshBar() {
  const b = $('#barBody');
  if (!b) return;
  const scroll = $('.sel-list', b)?.scrollTop || 0;
  b.innerHTML = barBodyHTML();
  const l = $('.sel-list', b);
  if (l) l.scrollTop = scroll;
  filterIngs();
  $$('[data-bartab]').forEach((t) => t.setAttribute('aria-selected', String(t.dataset.bartab === state.barTab)));
}

/* ── Einstellungen ── */
function unitsToggleHTML() {
  return `<div class="units" role="group" aria-label="Einheit">${UNITS.map((u) =>
    `<button data-units="${u}" aria-pressed="${state.units === u}"${state.units === u ? ' class="on"' : ''}>${u === 'cups' ? 'Cups' : u}</button>`).join('')}</div>`;
}
function openSettings() {
  openSheet(`<h2 class="sheet-title">Einstellungen</h2>
    <div class="set-row wrap"><div><b>Einheit</b><small>1 oz ≈ 3 cl · ½ oz ≈ 1,5 cl · Cups = in deinen Messbechern</small></div><div id="unitsTop">${unitsToggleHTML()}</div></div>
    <div class="set-row wrap cups-row"><div><b>Deine Cups</b><small>Größen deiner Messbecher. Das Rezept wird leicht skaliert, damit alles in die Becher passt – das Verhältnis bleibt so gut wie gleich.</small></div>
      <div class="cup-fields">
        ${[0, 1, 2].map((i) => `<label class="cup-field"><span class="sr-only">Becher ${i + 1}</span><input type="number" inputmode="decimal" min="0" max="30" step="0.25" data-cup="${i}" value="${state.cups.sizes[i] ?? ''}" placeholder="${i === 2 ? '–' : ''}" aria-label="Becher ${i + 1} (${state.cups.unit})"></label>`).join('')}
        <div class="units" role="group" aria-label="Maßeinheit der Cups">${['cl', 'oz'].map((u) => `<button data-cupunit="${u}" aria-pressed="${state.cups.unit === u}"${state.cups.unit === u ? ' class="on"' : ''}>${u}</button>`).join('')}</div>
      </div></div>
    <div class="set-row"><div><b>Ansicht</b><small>Kompakt zum Auswählen, ausführlich mit allen Zutaten</small></div>
      <div class="units" role="group" aria-label="Ansicht">${[['compact', 'Kompakt'], ['detail', 'Ausführlich']].map(([v, l]) =>
        `<button data-view="${v}" aria-pressed="${state.view === v}"${state.view === v ? ' class="on"' : ''}>${l}</button>`).join('')}</div></div>
    <button class="sheet-btn" data-sheet="done">Fertig</button>`, { label: 'Einstellungen' });
}
function setView(v) {
  if (v === state.view) return;
  state.view = v;
  store.set('view', v);
  $$('[data-view]').forEach((b) => { const on = b.dataset.view === v; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
  withTransition(renderGrid);
}

/* ── Eigene Rezepte (von Mixxer) ── */
function saveCustom() {
  store.set('customRecipes', state.recipes.filter((r) => r.custom));
  syncCloud();
}

/* ── In claude.ai: eigene Rezepte im privaten Speicher des Nutzers (alle Geräte) ── */
const cloud = { col: null, known: new Map() }; // known: id → JSON des zuletzt gespeicherten Stands
const cloudDoc = (id) => cloud.col.doc(`r-${id}`);
async function initCloud() {
  const [db, user] = await Promise.all([capability('db'), capability('user')]);
  const uid = await Promise.resolve(user?.id?.()).catch(() => null);
  if (!db || !uid) return;
  const col = db.collection(`data/users/${uid}`);
  const snap = await Promise.race([col.get(), new Promise((_, no) => { setTimeout(() => no(new Error('timeout')), 10000); })]).catch(() => null);
  if (!snap) return;
  const builtin = new Set(state.recipes.filter((r) => !r.custom).map((r) => r.id));
  let added = 0;
  for (const d of snap.docs) {
    const r = d.data()?.recipe;
    if (!r?.id || builtin.has(r.id)) continue;
    cloud.known.set(r.id, JSON.stringify(r));
    if (!byId(r.id)) { state.recipes.push({ ...r, custom: true }); added++; }
  }
  cloud.col = col;
  store.set('customRecipes', state.recipes.filter((r) => r.custom));
  syncCloud(); // Rezepte, die bisher nur auf diesem Gerät lagen, hochladen
  if (added) { rerender(); toast(`${added} eigene ${added === 1 ? 'Rezept' : 'Rezepte'} von deinen anderen Geräten`); }
}
let cloudBusy = Promise.resolve();
function syncCloud() {
  if (!cloud.col) return;
  const mine = new Map(state.recipes.filter((r) => r.custom).map((r) => [r.id, r]));
  const jobs = [];
  for (const [id, r] of mine) {
    const json = JSON.stringify(r);
    if (cloud.known.get(id) !== json) { cloud.known.set(id, json); jobs.push(() => cloudDoc(id).set({ recipe: r, savedAt: Date.now() })); }
  }
  for (const id of [...cloud.known.keys()]) {
    if (!mine.has(id)) { cloud.known.delete(id); jobs.push(() => cloudDoc(id).delete()); }
  }
  // nacheinander schreiben (eine Schreiboperation pro Dokument zur Zeit)
  cloudBusy = cloudBusy.then(async () => { for (const j of jobs) await j().catch(() => {}); });
}
function addCustomRecipe(recipe, replaceId) {
  if (replaceId && byId(replaceId)?.custom) {
    const idx = state.recipes.findIndex((r) => r.id === replaceId);
    recipe = { ...recipe, id: replaceId };
    state.recipes[idx] = recipe;
  } else {
    state.recipes.push(recipe);
  }
  state.hidden.delete(recipe.id);
  store.set('hidden', [...state.hidden]);
  saveCustom();
  rerender();
  return recipe;
}
function deleteCustomRecipe(id) {
  const r = byId(id);
  if (!r?.custom) return;
  const idx = state.recipes.indexOf(r);
  const wasHidden = state.hidden.has(id);
  state.recipes.splice(idx, 1);
  state.hidden.delete(id);
  store.set('hidden', [...state.hidden]);
  saveCustom();
  refreshBar();
  rerender();
  haptic(10);
  // Löschen mit „Rückgängig“ statt Rückfrage – das Foto wird erst endgültig entfernt, wenn die Meldung verschwindet
  toast(`${r.name} gelöscht`, {
    action: 'Rückgängig',
    onAction: () => {
      state.recipes.splice(Math.min(idx, state.recipes.length), 0, r);
      if (wasHidden) state.hidden.add(id);
      store.set('hidden', [...state.hidden]);
      saveCustom();
      refreshBar();
      rerender();
    },
    onExpire: async () => {
      if (byId(id) || !state.photos.has(id)) return;
      await deletePhoto(id).catch(() => {});
      URL.revokeObjectURL(state.photos.get(id));
      state.photos.delete(id);
    },
  });
}

function setUnits(u) {
  if (u === state.units || !UNITS.includes(u)) return;
  state.units = u;
  store.set('units', u);
  haptic(6);
  $$('.units [data-units]').forEach((b) => { const on = b.dataset.units === u; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
  refreshAmounts();
}
function setCups(sizes, unit = state.cups.unit) {
  const clean = sizes.map(Number).filter((x) => Number.isFinite(x) && x > 0 && x <= 30).slice(0, 3);
  if (!clean.length) return;
  state.cups = { sizes: clean, unit };
  store.set('cups', state.cups);
  $$('[data-cupunit]').forEach((b) => { const on = b.dataset.cupunit === unit; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
  refreshAmounts();
}
function refreshAmounts() {
  renderGrid();
  const r = state.current;
  if (r) {
    const d = $('#detail');
    $('[data-checklist]', d).innerHTML = checklistHTML(r);
    $$('.slide-step', d).forEach((el) => {
      const s = state.slides[+el.dataset.i];
      $('.step-text', el).innerHTML = stepText(r, s.step.text);
    });
  }
}

function setHidden(ids, hide) {
  ids.forEach((id) => (hide ? state.hidden.add(id) : state.hidden.delete(id)));
  store.set('hidden', [...state.hidden]);
  $$('#sheet [data-toggle]').forEach((b) => b.setAttribute('aria-checked', String(!state.hidden.has(b.dataset.toggle))));
  const c = $('#selCount');
  if (c) c.textContent = selectionCount();
  rerender();
}
function setHave(keys, have) {
  keys.forEach((k) => (have ? state.have.add(k) : state.have.delete(k)));
  state.barSet = true;
  saveBar();
}
function resetBar() {
  state.have.clear();
  state.barSet = false;
  if (state.filter === 'can' || state.filter === 'almost') state.filter = 'all';
  saveBar();
}
function saveBar() {
  store.set('have', [...state.have]);
  store.set('barSet', state.barSet);
  // Liste im Sheet an Ort und Stelle aktualisieren (Suche und Scroll-Position bleiben)
  const { unlock } = barSummary(visibleRecipes(), state.have);
  $$('#sheet [data-ing]').forEach((b) => {
    const on = state.have.has(b.dataset.ing);
    b.setAttribute('aria-checked', String(on));
    const e = allIngredients().find((x) => x.key === b.dataset.ing);
    const plus = !on && unlock.get(b.dataset.ing);
    $('small', b).innerHTML = `für ${plural(e.drinks.size, 'Drink', 'Drinks')}${plus ? ` · <em class="unlock">+${plus} mixbar</em>` : ''}`;
  });
  const c = $('#ingCount');
  if (c) c.textContent = ingCount();
  const res = $('#barResult');
  if (res) res.innerHTML = barResultHTML();
  const reset = $('#sheet [data-ingsel="reset"]');
  if (!state.barSet) reset?.remove();
  else if (!reset) $('#sheet [data-ingsel="all"]')?.insertAdjacentHTML('afterend', '<button class="link" data-ingsel="reset">Zurücksetzen</button>');
  rerender();
}
function filterIngs() {
  const q = state.ingQuery.trim().toLowerCase();
  $$('#sheet [data-ingname]').forEach((li) => { li.hidden = !!q && !li.dataset.ingname.includes(q); });
  $$('#sheet .sel-group').forEach((g) => { g.hidden = !$$('[data-ingname]', g).some((li) => !li.hidden); });
}

/* ───────────────────────── Detail / Mix-Modus ───────────────────────── */

function buildSlides(r) {
  const n = r.steps.length;
  return [
    { kind: 'prep', label: 'Zutaten', phase: 'Vorbereiten', pos: '1/2' },
    { kind: 'glass', label: 'Glas', phase: 'Vorbereiten', pos: '2/2' },
    ...r.steps.map((s, i) => ({ kind: 'step', label: s.title || `Schritt ${i + 1}`, step: s, index: i, phase: 'Mixen', pos: `${i + 1}/${n}` })),
    { kind: 'serve', label: 'Garnieren', phase: 'Servieren', pos: '' },
  ];
}

function stepText(r, text) {
  return esc(text).replace(/\{\{(\d+)\}\}/g, (_, n) => {
    const ing = r.ingredients[+n];
    if (!ing) return '';
    return `<span class="tok"><b>${amountText(ing)}</b> ${esc(ing.short || ing.name)}${ing.optional ? ' <small>(optional)</small>' : ''}</span>`;
  });
}

function checklistHTML(r) {
  const n = state.portions;
  const set = state.checked.get(r.id) || new Set();
  const row = (ing, i) => {
    const b = bottleInfo(ing, n);
    const l = litersText(ing, n);
    const missing = isMissingIng(ing);
    const recipeAmt = state.units === 'cups' && ing.unit === 'cl' ? `Rezept ${nf(ing.amount * n)}${ing.amountMax ? `–${nf(ing.amountMax * n)}` : ''} cl` : '';
    const sub = [missing ? 'fehlt in deiner Bar' : '', ing.note, ing.optional ? 'optional' : '', recipeAmt, l ? `= ${l}` : ''].filter(Boolean).join(' · ');
    const on = set.has(i);
    return `<li><button class="check${on ? ' on' : ''}${missing ? ' missing' : ''}" data-check="${i}" aria-pressed="${on}">
      <span class="box">${ICON.check}</span>
      <span class="c-main">
        <span class="c-line"><span class="c-amt">${amountText(ing, n)}</span><span class="c-name">${esc(ingName(ing, n))}</span></span>
        ${sub ? `<span class="c-sub">${esc(sub)}</span>` : ''}
        ${b ? `<span class="c-bottle">${ICON.bottle}${esc(b.text)}<em>${esc(b.usage)}</em></span>` : ''}
      </span>
    </button></li>`;
  };
  const main = r.ingredients.map((x, i) => [x, i]).filter(([x]) => !x.garnish);
  const garn = r.ingredients.map((x, i) => [x, i]).filter(([x]) => x.garnish);
  const done = set.size;
  let cupNote = '';
  if (state.units === 'cups' && r.ingredients.some((i) => i.unit === 'cl')) {
    const pct = Math.round((cupPlan(r).ratio - 1) * 100);
    cupNote = `<p class="cup-note">Abgemessen mit deinen Cups (${esc(cupsSummary())}). ${Math.abs(pct) >= 2 ? `Der Drink wird dadurch etwa ${Math.abs(pct)} % ${pct > 0 ? 'größer' : 'kleiner'} – ` : ''}das Verhältnis der Zutaten bleibt so gut wie gleich.</p>`;
  }
  return `<h3 class="section-h">Zutaten <span class="count">${done}/${r.ingredients.length} bereit</span></h3>${cupNote}
    <ul class="checklist">${main.map(([x, i]) => row(x, i)).join('')}</ul>
    ${garn.length ? `<h3 class="section-h">Garnitur</h3><ul class="checklist">${garn.map(([x, i]) => row(x, i)).join('')}</ul>` : ''}
    <button class="pill share-btn" data-act="shop">${ICON.share}<span>Einkaufsliste teilen</span></button>`;
}

function portionsHTML() {
  const n = state.portions;
  return `<div class="portions">
    <div class="p-row">
      <button class="round" data-act="minus" aria-label="Weniger"${n <= 1 ? ' disabled' : ''}>−</button>
      <output class="p-out" aria-live="polite"><b>${n}</b><span>${n === 1 ? 'Drink' : 'Drinks'}</span></output>
      <button class="round" data-act="plus" aria-label="Mehr"${n >= 30 ? ' disabled' : ''}>+</button>
    </div>
    <input class="p-range no-swipe" type="range" min="1" max="30" step="1" value="${n}" aria-label="Anzahl Drinks" style="--p:${((n - 1) / 29) * 100}%">
    <div class="p-scale" aria-hidden="true"><span>1</span><span>10</span><span>20</span><span>30</span></div>
    <div class="p-units"><span>Einheit</span>${unitsToggleHTML()}<small>1 oz ≈ 3 cl · ½ oz ≈ 1,5 cl</small></div>
  </div>`;
}

function timerHTML(sec) {
  const C = 2 * Math.PI * 54;
  return `<button class="timer" data-timer="${sec}" aria-label="Timer ${sec} Sekunden starten">
    <svg viewBox="0 0 120 120" aria-hidden="true">
      <circle class="t-bg" cx="60" cy="60" r="54"/>
      <circle class="t-fg" cx="60" cy="60" r="54" stroke-dasharray="${C.toFixed(2)}" stroke-dashoffset="0"/>
    </svg>
    <span class="t-num">${sec}</span>
    <span class="t-lbl">${ICON.play}Timer starten</span>
  </button>`;
}

function slideHTML(r, s, i) {
  const n = state.portions;
  switch (s.kind) {
    case 'prep': {
      const base = r.variationOf && byId(r.variationOf);
      return `<section class="slide slide-prep" data-i="${i}">
        <div class="hero media" data-hero data-media="${r.id}">${mediaHTML(r)}</div>
        <div class="hero-tools">${favBtn(r).replace('class="fav"', 'class="fav pill-fav glass"')}<button class="pill glass" data-act="photo">${ICON.camera}<span>Eigenes Foto</span></button></div>
        <div class="slide-inner">
          <p class="eyebrow">${base ? `Variation von ${esc(base.name)}` : esc(r.category)}</p>
          <h2 class="d-name">${esc(r.name)}</h2>
          ${metaChips(r)}
          <div class="prep-cols">
            <div class="block" data-portions>${portionsHTML()}</div>
            <div class="block" data-checklist>${checklistHTML(r)}</div>
          </div>
        </div>
      </section>`;
    }
    case 'glass': {
      const g = r.glass;
      return `<section class="slide slide-glass" data-i="${i}">
        <div class="slide-inner center">
          <p class="eyebrow">Das Glas</p>
          <div class="glass-art">${drinkArt(r, { bare: true, empty: true })}</div>
          <h2 class="big">${esc(g.name)}</h2>
          <p class="count-note" data-pnote>${n > 1 ? `${n} Gläser bereitstellen` : '1 Glas bereitstellen'}</p>
          <div class="facts">
            <div class="fact${g.chill ? ' on' : ''}">${ICON.snow}<div><b>${g.chill ? 'Vorkühlen' : 'Nicht vorkühlen'}</b><span>${esc(g.chillNote || '')}</span></div></div>
            <div class="fact">${ICON.ice}<div><b>Eis</b><span>${esc(r.ice)}</span></div></div>
          </div>
        </div>
      </section>`;
    }
    case 'step':
      return `<section class="slide slide-step" data-i="${i}">
        <div class="slide-inner">
          <p class="step-no" aria-hidden="true">${String(s.index + 1).padStart(2, '0')}</p>
          <h2 class="sr-only">${esc(s.label)}</h2>
          <p class="step-text">${stepText(r, s.step.text)}</p>
          ${s.step.timer ? timerHTML(s.step.timer) : ''}
          <p class="count-note" data-pnote>${n > 1 ? `Mengen pro Glas · ${n} Gläser` : ''}</p>
        </div>
      </section>`;
    case 'serve': {
      const gar = r.garnish;
      return `<section class="slide slide-serve" data-i="${i}">
        <div class="target media" data-target data-media="${r.id}">${mediaHTML(r)}</div>
        <span class="target-tag glass">So sieht er aus</span>
        <div class="slide-inner">
          <p class="eyebrow">Garnieren &amp; Servieren</p>
          <h2 class="big">${esc(gar.text)}</h2>
          ${gar.how ? `<p class="lead">${esc(gar.how)}</p>` : ''}
          ${gar.options?.length ? `<ul class="options">${gar.options.map((o) => `<li>${ICON.leaf}${esc(o)}</li>`).join('')}</ul>` : ''}
          ${r.tips?.length ? `<div class="tips">${r.tips.map((t) => `<p class="tip">${ICON.bulb}<span>${esc(t)}</span></p>`).join('')}</div>` : ''}
        </div>
      </section>`;
    }
    default:
      return '';
  }
}

function renderDetail(r) {
  state.slides = buildSlides(r);
  const d = $('#detail');
  d.style.setProperty('--drink', r.color);
  d.style.setProperty('--accent', r.accent);
  d.setAttribute('aria-label', `Mix-Modus: ${r.name}`);
  let prev = null;
  const segs = state.slides.map((s) => { const start = prev && prev !== s.phase; prev = s.phase; return `<i${start ? ' class="ph"' : ''}></i>`; }).join('');
  d.innerHTML = `
    <div class="d-viewport" id="dViewport">
      <div class="track" id="track">${state.slides.map((s, i) => slideHTML(r, s, i)).join('')}</div>
    </div>
    <div class="d-top glass">
      <button class="icon-btn" data-act="close" aria-label="Schließen">${ICON.close}</button>
      <div class="d-progress">
        <div class="segs" aria-hidden="true">${segs}</div>
        <p class="d-label" aria-live="polite"><b id="dNum"></b><span id="dLbl"></span></p>
      </div>
      <button class="icon-btn ings-btn" data-act="ings" aria-label="Zutaten ansehen">${ICON.list}</button>
      <span class="wake" id="wake" role="img" aria-label="Display bleibt an">${ICON.sun}<span>an</span></span>
    </div>
    <div class="d-bottom">
      <button class="btn ghost" data-act="prev" aria-label="Zurück">${ICON.arrowL}</button>
      <button class="btn primary" data-act="next"><span id="nextLbl">Weiter</span>${ICON.arrowR}</button>
    </div>`;
  bindSwipe($('#dViewport'), $('#track'));
  goTo(0, false);
}

function goTo(i, animate = true) {
  const last = state.slides.length - 1;
  i = clamp(i, 0, last);
  const changed = i !== state.step;
  state.step = i;
  const track = $('#track');
  if (!track) return;
  track.style.transition = animate && !reducedMotion() ? '' : 'none';
  track.style.transform = `translate3d(${-100 * i}%,0,0)`;
  $$('.segs i').forEach((el, k) => { el.classList.toggle('done', k < i); el.classList.toggle('on', k === i); });
  const s = state.slides[i];
  $('#dNum').textContent = s.pos ? `${s.phase} · ${s.pos}` : s.phase;
  $('#dLbl').textContent = s.label;
  $$('.slide').forEach((el, k) => {
    el.setAttribute('aria-hidden', k !== i);
    el.inert = k !== i;
  });
  $('.ings-btn').hidden = i === 0; // Auf dem Zutaten-Screen ist die Liste ja schon da
  const prev = $('[data-act="prev"]');
  prev.disabled = i === 0;
  const next = $('[data-act="next"]');
  next.classList.toggle('finish', i === last);
  next.classList.remove('pulse');
  $('#nextLbl').textContent = i === 0 ? 'Los geht’s' : i === last ? 'Prost – fertig' : 'Weiter';
  if (changed && animate) haptic(6);
}

/* ── Wischen ── */
let suppressClick = false;
function bindSwipe(viewport, track) {
  let s = null;
  viewport.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (e.target.closest('.no-swipe')) return;
    s = { x: e.clientX, y: e.clientY, t: e.timeStamp, id: e.pointerId, mode: null, dx: 0 };
  });
  viewport.addEventListener('pointermove', (e) => {
    if (!s || e.pointerId !== s.id) return;
    const dx = e.clientX - s.x;
    const dy = e.clientY - s.y;
    if (!s.mode) {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
      s.mode = Math.abs(dx) > Math.abs(dy) * 1.15 ? 'x' : 'y';
      if (s.mode === 'x') {
        try { viewport.setPointerCapture(e.pointerId); } catch { /* ok */ }
        track.style.transition = 'none';
        s.x = e.clientX; // ruckfreier Start
      }
    }
    if (s.mode !== 'x') return;
    const raw = e.clientX - s.x;
    const edge = (state.step === 0 && raw > 0) || (state.step === state.slides.length - 1 && raw < 0);
    s.dx = edge ? raw * 0.28 : raw;
    s.vt = e.timeStamp;
    track.style.transform = `translate3d(calc(${-100 * state.step}% + ${s.dx}px),0,0)`;
  });
  const end = (e) => {
    if (!s || e.pointerId !== s.id) return;
    if (s.mode === 'x') {
      const w = viewport.clientWidth;
      const v = s.dx / Math.max(1, e.timeStamp - s.t);
      let target = state.step;
      if (e.type !== 'pointercancel') {
        if (s.dx < -w * 0.18 || v < -0.5) target++;
        else if (s.dx > w * 0.18 || v > 0.5) target--;
      }
      suppressClick = Math.abs(s.dx) > 6;
      setTimeout(() => { suppressClick = false; }, 60);
      track.style.transition = '';
      goTo(target);
    }
    s = null;
  };
  viewport.addEventListener('pointerup', end);
  viewport.addEventListener('pointercancel', end);
  viewport.addEventListener('click', (e) => { if (suppressClick) { e.stopPropagation(); e.preventDefault(); } }, true);
}

/* ── Öffnen / Schließen mit Shared-Element-Übergang ── */
function withTransition(update) {
  if (!document.startViewTransition || reducedMotion()) { update(); return Promise.resolve(); }
  return document.startViewTransition(update).finished.catch(() => {});
}

let detailOpener = null;
async function openDetail(id, { push = true } = {}) {
  await state.closing; // laufende Schließ-Animation abwarten
  const r = byId(id);
  if (!r || state.current) return;
  haptic(10);
  detailOpener = document.activeElement;
  const d0 = $('#detail');
  delete d0.dataset.ready;
  state.current = r;
  state.step = 0;
  state.portions = store.get(`portions:${id}`, 1);
  addRecent(id);
  const cardMedia = $(`.card[data-id="${id}"] .media`);
  const d = $('#detail');
  if (cardMedia) cardMedia.style.viewTransitionName = 'hero';
  const usesVT = !!document.startViewTransition && !reducedMotion();
  await withTransition(() => {
    renderDetail(r);
    d.hidden = false;
    document.body.classList.add('detail-open');
    if (cardMedia) cardMedia.style.viewTransitionName = '';
    const hero = $('[data-hero]', d);
    if (hero && cardMedia) hero.style.viewTransitionName = 'hero';
  });
  $$('[style*="view-transition-name"]', d).forEach((el) => { el.style.viewTransitionName = ''; });
  if (!usesVT && !reducedMotion()) d.animate([{ opacity: 0, transform: 'translateY(24px)' }, { opacity: 1, transform: 'none' }], { duration: 320, easing: 'cubic-bezier(.2,.8,.2,1)' });
  if (push && safeHistory(() => history.pushState({ detail: id }, '', `#${id}`))) state.pushed = true;
  d.dataset.ready = '1';
  $('[data-act="close"]', d)?.focus({ preventScroll: true });
  requestWake();
}

function closeDetail() {
  if (!state.current) return state.closing;
  state.closing = doClose().finally(() => { state.closing = null; });
  return state.closing;
}

async function doClose() {
  const r = state.current;
  state.current = null;
  state.pushed = false;
  // Anker aus der URL entfernen, damit ein Neuladen nicht wieder das Rezept öffnet
  if (location.hash) safeHistory(() => history.replaceState(null, '', location.pathname + location.search));
  delete $('#detail').dataset.ready;
  resetTimer();
  releaseWake();
  if (!$('#sheet').hidden) closeSheet();
  const d = $('#detail');
  const slide = $$('.slide', d)[state.step];
  const from = slide && $('[data-hero],[data-target]', slide);
  const cardMedia = $(`.card[data-id="${r.id}"] .media`);
  if (from && cardMedia) from.style.viewTransitionName = 'hero';
  const usesVT = !!document.startViewTransition && !reducedMotion();
  if (!usesVT && !reducedMotion()) {
    await d.animate([{ opacity: 1 }, { opacity: 0, transform: 'translateY(24px)' }], { duration: 220, easing: 'ease-in' }).finished;
  }
  await withTransition(() => {
    d.hidden = true;
    d.innerHTML = '';
    document.body.classList.remove('detail-open');
    renderChips(); // „Zuletzt gemixt“ kann neu sein
    if (from && cardMedia) cardMedia.style.viewTransitionName = 'hero';
  });
  if (cardMedia) cardMedia.style.viewTransitionName = '';
  const back = detailOpener?.isConnected ? detailOpener : $(`.card[data-id="${r.id}"] .card-link`);
  back?.focus({ preventScroll: true });
}

function requestClose() {
  if (state.pushed && history.state?.detail) history.back(); // popstate schließt
  else closeDetail();
}

/* ── Portionen & Checkliste ── */
function setPortions(n) {
  const r = state.current;
  n = clamp(Math.round(n), 1, 30);
  if (n === state.portions) return;
  state.portions = n;
  store.set(`portions:${r.id}`, n);
  const d = $('#detail');
  const p = $('[data-portions]', d);
  // Nur Werte aktualisieren – Slider nicht neu bauen (sonst bricht das Ziehen ab)
  $('.p-out', p).innerHTML = `<b>${n}</b><span>${n === 1 ? 'Drink' : 'Drinks'}</span>`;
  $('[data-act="minus"]', p).disabled = n <= 1;
  $('[data-act="plus"]', p).disabled = n >= 30;
  const range = $('.p-range', p);
  range.value = n;
  range.style.setProperty('--p', `${((n - 1) / 29) * 100}%`);
  $('[data-checklist]', d).innerHTML = checklistHTML(r);
  $$('[data-pnote]', d).forEach((el) => {
    const isGlass = el.closest('.slide-glass');
    el.textContent = isGlass ? (n > 1 ? `${n} Gläser bereitstellen` : '1 Glas bereitstellen') : (n > 1 ? `Mengen pro Glas · ${n} Gläser` : '');
  });
  haptic(4);
}

function toggleCheck(i) {
  const r = state.current;
  const set = state.checked.get(r.id) || new Set();
  set.has(i) ? set.delete(i) : set.add(i);
  state.checked.set(r.id, set);
  $('[data-checklist]', $('#detail')).innerHTML = checklistHTML(r);
  $(`[data-check="${i}"]`, $('#detail'))?.focus({ preventScroll: true });
  haptic(8);
  if (set.size === r.ingredients.length) {
    $('[data-act="next"]').classList.add('pulse');
    toast('Alles bereit – los geht’s!');
  }
}

/* ── Zutaten während der Schritte ── */
function openIngredients() {
  const r = state.current;
  const n = state.portions;
  const rows = r.ingredients.map((ing) =>
    `<li><span class="c-amt">${amountText(ing)}</span><span>${esc(ing.name)}${ing.garnish ? ' <small>Garnitur</small>' : ''}${n > 1 ? ` <small>· gesamt ${esc(amountText(ing, n))}</small>` : ''}</span></li>`).join('');
  openSheet(`<h2 class="sheet-title">Zutaten pro Glas</h2>
    <ul class="ing-sheet">${rows}</ul>
    <button class="sheet-btn" data-sheet="done">Weiter mixen</button>`, { label: 'Zutaten' });
}

/* ── Einkaufsliste ── */
async function shareShopping() {
  const r = state.current;
  const n = state.portions;
  const lines = r.ingredients.map((ing) => {
    const b = bottleInfo(ing, n);
    const amt = state.units === 'cups' && ing.unit === 'cl' ? `${nf(clMid(ing) * n)} cl` : amountText(ing, n); // Einkaufen in cl
    return `• ${amt} ${ingName(ing, n)}${b ? ` (${b.text})` : ''}${isMissingIng(ing) ? ' – fehlt' : ''}`;
  });
  const text = `Einkaufsliste – ${r.name} für ${plural(n, 'Drink', 'Drinks')}\n${lines.join('\n')}`;
  try {
    if (navigator.share) { await navigator.share({ title: `Einkaufsliste ${r.name}`, text }); return; }
  } catch (e) { if (e?.name === 'AbortError') return; }
  try { await navigator.clipboard.writeText(text); toast('Einkaufsliste kopiert'); } catch { toast('Teilen nicht möglich'); }
}

/* ── Timer ── */
let timer = null;
let audioCtx = null;
function beep(freq = 880, dur = 0.12, vol = 0.18) {
  try {
    audioCtx ||= new (window.AudioContext || window.webkitAudioContext)();
    const o = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    o.type = 'sine';
    o.frequency.value = freq;
    g.gain.setValueAtTime(vol, audioCtx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + dur);
    o.connect(g).connect(audioCtx.destination);
    o.start();
    o.stop(audioCtx.currentTime + dur);
  } catch { /* kein Audio */ }
}
function renderTimer() {
  const { btn, dur } = timer;
  const left = Math.max(0, dur - timer.elapsed);
  const C = 2 * Math.PI * 54;
  $('.t-fg', btn).style.strokeDashoffset = String(C * Math.min(1, timer.elapsed / dur));
  $('.t-num', btn).textContent = timer.done ? '✓' : String(Math.ceil(left));
  $('.t-lbl', btn).innerHTML = timer.done ? 'Fertig!' : timer.running ? 'Tippen = Pause' : `${ICON.play}Weiter`;
}
function tick() {
  if (!timer || !timer.running) return;
  const now = performance.now();
  timer.elapsed = timer.base + (now - timer.started) / 1000;
  const left = timer.dur - timer.elapsed;
  const sec = Math.ceil(left);
  if (sec <= 3 && sec > 0 && sec !== timer.lastBeep) { timer.lastBeep = sec; beep(660, 0.08, 0.12); }
  if (left <= 0) {
    timer.running = false;
    timer.done = true;
    timer.elapsed = timer.dur;
    timer.btn.classList.remove('running');
    timer.btn.classList.add('done');
    renderTimer();
    beep(988, 0.5, 0.25);
    haptic([180, 80, 180]);
    $('[data-act="next"]')?.classList.add('pulse');
    return;
  }
  renderTimer();
  timer.raf = requestAnimationFrame(tick);
}
function toggleTimer(btn) {
  beep(0, 0.001, 0.0001); // Audio auf iOS per Tap entsperren
  if (!timer || timer.btn !== btn || timer.done) {
    resetTimer();
    timer = { btn, dur: +btn.dataset.timer, base: 0, elapsed: 0, started: performance.now(), running: true, done: false };
    btn.classList.add('running');
    haptic(12);
    tick();
    return;
  }
  if (timer.running) {
    timer.running = false;
    timer.base = timer.elapsed;
    cancelAnimationFrame(timer.raf);
    btn.classList.remove('running');
    renderTimer();
  } else {
    timer.running = true;
    timer.started = performance.now();
    btn.classList.add('running');
    tick();
  }
}
function resetTimer() {
  if (!timer) return;
  cancelAnimationFrame(timer.raf);
  const { btn } = timer;
  btn.classList.remove('running', 'done');
  timer = null;
  if (btn.isConnected) {
    $('.t-fg', btn).style.strokeDashoffset = '0';
    $('.t-num', btn).textContent = btn.dataset.timer;
    $('.t-lbl', btn).innerHTML = `${ICON.play}Timer starten`;
  }
}

/* ── Wake Lock ── */
let wakeLock = null;
async function requestWake() {
  const el = () => $('#wake');
  if (!('wakeLock' in navigator)) { el()?.classList.add('off'); return; }
  try {
    wakeLock = await navigator.wakeLock.request('screen');
    el()?.classList.add('on');
    if (!store.get('wakeHint', false)) { toast('Display bleibt an, solange du mixt'); store.set('wakeHint', true); }
    wakeLock.addEventListener('release', () => { el()?.classList.remove('on'); });
  } catch {
    el()?.classList.add('off');
  }
}
function releaseWake() { wakeLock?.release().catch(() => {}); wakeLock = null; }
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && state.current) requestWake();
});

/* ── Eigene Fotos ── */
let photoTarget = null;
function choosePhoto() {
  const r = state.current;
  photoTarget = r.id;
  if (state.photos.has(r.id)) {
    openSheet(`<h2 class="sheet-title">Foto für ${esc(r.name)}</h2>
      <button class="sheet-btn" data-sheet="new">${ICON.camera}Neues Foto aufnehmen oder wählen</button>
      <button class="sheet-btn danger" data-sheet="reset">Standardbild wiederherstellen</button>
      <button class="sheet-btn ghost" data-sheet="cancel">Abbrechen</button>`, { label: 'Foto' });
  } else {
    $('#photoInput').click();
  }
}
async function onPhotoPicked(file) {
  if (!file || !photoTarget) return;
  try {
    const blob = await resizeImage(file);
    await savePhoto(photoTarget, blob);
    const old = state.photos.get(photoTarget);
    if (old) URL.revokeObjectURL(old);
    state.photos.set(photoTarget, URL.createObjectURL(blob));
    refreshMedia(photoTarget);
    toast('Foto gespeichert – nur auf diesem Gerät');
  } catch (e) {
    console.error(e);
    toast('Foto konnte nicht gespeichert werden');
  }
}
async function resetPhoto() {
  await deletePhoto(photoTarget);
  const old = state.photos.get(photoTarget);
  if (old) URL.revokeObjectURL(old);
  state.photos.delete(photoTarget);
  refreshMedia(photoTarget);
  toast('Standardbild wiederhergestellt');
}

/* ── Sheet: Fokus halten, Wischen zum Schließen ── */
let sheetOpener = null;
let sheetTimer = null;
function openSheet(html, { label = 'Optionen' } = {}) {
  const s = $('#sheet');
  clearTimeout(sheetTimer);
  if (s.hidden) sheetOpener = document.activeElement;
  s.innerHTML = `<div class="sheet-grip" aria-hidden="true"></div>${html}`;
  s.setAttribute('aria-label', label);
  s.style.transform = '';
  s.hidden = false;
  $('#sheetBackdrop').hidden = false;
  requestAnimationFrame(() => {
    s.classList.add('open');
    $('#sheetBackdrop').classList.add('open');
    s.focus({ preventScroll: true });
  });
}
function closeSheet() {
  const s = $('#sheet');
  if (s.hidden) return;
  s.classList.remove('open');
  s.style.transform = '';
  $('#sheetBackdrop').classList.remove('open');
  clearTimeout(sheetTimer);
  sheetTimer = setTimeout(() => { s.hidden = true; $('#sheetBackdrop').hidden = true; }, 260);
  if (sheetOpener?.isConnected) sheetOpener.focus({ preventScroll: true });
  sheetOpener = null;
}
function trapFocus(e, root) {
  if (e.key !== 'Tab') return;
  const f = $$('button:not([disabled]):not([hidden]), input, textarea, [href], [tabindex]:not([tabindex="-1"])', root).filter((el) => el.offsetParent !== null);
  if (!f.length) return;
  const first = f[0];
  const last = f[f.length - 1];
  if (e.shiftKey && (document.activeElement === first || document.activeElement === root)) { e.preventDefault(); last.focus(); }
  else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
}
function bindSheetDrag() {
  const s = $('#sheet');
  let d = null;
  s.addEventListener('pointerdown', (e) => {
    // Nur am Griff bzw. an der Überschrift ziehen – Listen sollen normal scrollen
    if (!e.target.closest('.sheet-grip, .sheet-title')) return;
    d = { y: e.clientY, id: e.pointerId, dy: 0 };
    s.setPointerCapture(e.pointerId);
    s.style.transition = 'none';
  });
  s.addEventListener('pointermove', (e) => {
    if (!d || e.pointerId !== d.id) return;
    d.dy = Math.max(0, e.clientY - d.y);
    s.style.transform = `translateY(${d.dy}px)`;
  });
  const end = (e) => {
    if (!d || e.pointerId !== d.id) return;
    s.style.transition = '';
    if (d.dy > 90) closeSheet();
    else s.style.transform = '';
    d = null;
  };
  s.addEventListener('pointerup', end);
  s.addEventListener('pointercancel', end);
}

/* ── Toast (optional mit „Rückgängig“) ── */
let toastT;
let toastCb = null;
function toast(msg, { action, onAction, onExpire } = {}) {
  const t = $('#toast');
  if (toastCb?.onExpire) toastCb.onExpire(); // vorherige Aktion endgültig machen
  toastCb = action ? { onAction, onExpire } : null;
  $('#toastMsg').textContent = msg;
  const b = $('#toastAct');
  b.hidden = !action;
  b.textContent = action || '';
  t.classList.toggle('has-action', !!action);
  t.classList.add('show');
  clearTimeout(toastT);
  toastT = setTimeout(() => {
    t.classList.remove('show');
    const cb = toastCb;
    toastCb = null;
    cb?.onExpire?.();
  }, action ? 5000 : 2400);
}

/* ── Mixxer per Einrichtungs-Link verbinden (QR-Code vom eigenen Rechner) ── */
let mixxer = null;
let linkKey = null;
function offerLinkKey(key) {
  if (key === null) return;
  if (!key) { toast('Der Einrichtungs-Link enthält keinen gültigen Schlüssel'); return; }
  if (store.get('mixxerKey', '') === key) { toast('Mixxer ist auf diesem Gerät schon verbunden'); return; }
  linkKey = key;
  openSheet(`<h2 class="sheet-title">Mixxer verbinden?</h2>
    <p class="sheet-sub">Dieser Link enthält einen Claude-API-Schlüssel (<code>${esc(key.slice(0, 10))}…${esc(key.slice(-4))}</code>). Er wird nur auf diesem Gerät gespeichert. Bestätige nur, wenn du den Link selbst erzeugt hast.</p>
    <button class="sheet-btn primary" data-sheet="key-yes">Verbinden</button>
    <button class="sheet-btn ghost" data-sheet="key-no">Abbrechen</button>`, { label: 'Mixxer verbinden' });
}

/* ───────────────────────── Events ───────────────────────── */

function bindEvents() {
  $('#grid').addEventListener('click', (e) => {
    const f = e.target.closest('[data-fav]');
    if (f) { e.stopPropagation(); toggleFav(f.dataset.fav); return; }
    const v = e.target.closest('[data-open]');
    if (v) { e.stopPropagation(); openDetail(v.dataset.open); return; }
    const card = e.target.closest('.card');
    if (card) openDetail(card.dataset.id);
  });
  $('#chips').addEventListener('click', (e) => {
    const b = e.target.closest('[data-filter]');
    if (!b) return;
    if (b.dataset.filter === 'setup') { openManage('ings'); return; }
    state.filter = b.dataset.filter;
    haptic(5);
    renderChips();
    withTransition(renderGrid);
    b.scrollIntoView?.({ block: 'nearest', inline: 'nearest', behavior: reducedMotion() ? 'auto' : 'smooth' });
  });
  let qT;
  $('#search').addEventListener('input', (e) => {
    clearTimeout(qT);
    qT = setTimeout(() => { state.query = e.target.value; renderGrid(); }, 120);
  });

  const d = $('#detail');
  d.addEventListener('click', (e) => {
    const f = e.target.closest('[data-fav]');
    if (f) { toggleFav(f.dataset.fav); return; }
    const t = e.target.closest('[data-act],[data-check],[data-timer]');
    if (!t) return;
    if (t.dataset.timer) return toggleTimer(t);
    if (t.dataset.check != null) return toggleCheck(+t.dataset.check);
    switch (t.dataset.act) {
      case 'close': return requestClose();
      case 'prev': return goTo(state.step - 1);
      case 'next': return state.step === state.slides.length - 1 ? requestClose() : goTo(state.step + 1);
      case 'minus': return setPortions(state.portions - 1);
      case 'plus': return setPortions(state.portions + 1);
      case 'photo': return choosePhoto();
      case 'ings': return openIngredients();
      case 'shop': return shareShopping();
      default:
    }
  });
  d.addEventListener('input', (e) => { if (e.target.matches('.p-range')) setPortions(+e.target.value); });

  document.addEventListener('keydown', (e) => {
    if (!state.current || e.target.matches('input, textarea') || !$('#sheet').hidden) return;
    if (e.key === 'ArrowRight') goTo(state.step + 1);
    else if (e.key === 'ArrowLeft') goTo(state.step - 1);
    else if (e.key === 'Escape') requestClose();
  });

  // Zurück-Taste / Wischgeste des Systems und geänderter #anker
  const syncWithUrl = async () => {
    if (location.hash.startsWith('#mixxer-key=')) { offerLinkKey(takeKeyFromHash()); return; }
    const target = location.hash.slice(1);
    if (state.current && state.current.id !== target) {
      state.pushed = false;
      await closeDetail();
    }
    if (target && byId(target) && !state.current) openDetail(target, { push: false });
  };
  window.addEventListener('popstate', syncWithUrl);
  window.addEventListener('hashchange', syncWithUrl);

  $('#photoInput').addEventListener('change', (e) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    onPhotoPicked(f);
  });
  $('#sheetBackdrop').addEventListener('click', closeSheet);
  $('#sheet').addEventListener('click', (e) => {
    const del = e.target.closest('[data-delete]');
    if (del) { deleteCustomRecipe(del.dataset.delete); return; }
    const tab = e.target.closest('[data-bartab]');
    if (tab) { state.barTab = tab.dataset.bartab; refreshBar(); return; }
    const t = e.target.closest('[data-toggle]');
    if (t) { haptic(6); setHidden([t.dataset.toggle], !state.hidden.has(t.dataset.toggle)); return; }
    const ing = e.target.closest('[data-ing]');
    if (ing) { haptic(6); setHave([ing.dataset.ing], !state.have.has(ing.dataset.ing)); return; }
    const isel = e.target.closest('[data-ingsel]');
    if (isel) {
      haptic(6);
      if (isel.dataset.ingsel === 'all') setHave(allIngredients().map((x) => x.key), true);
      else {
        const before = { have: [...state.have], set: state.barSet };
        resetBar();
        toast('Zutaten zurückgesetzt', { action: 'Rückgängig', onAction: () => { state.have = new Set(before.have); state.barSet = before.set; saveBar(); } });
      }
      return;
    }
    const sel = e.target.closest('[data-sel]');
    if (sel) {
      haptic(6);
      const before = [...state.hidden];
      const hide = sel.dataset.sel === 'none';
      setHidden(state.recipes.map((r) => r.id), hide);
      if (hide) {
        toast('Alle Drinks ausgeblendet', {
          action: 'Rückgängig',
          onAction: () => { state.hidden = new Set(before); setHidden([], false); },
        });
      }
      return;
    }
    const v = e.target.closest('[data-view]');
    if (v) { setView(v.dataset.view); return; }
    const cu = e.target.closest('[data-cupunit]');
    if (cu) { setCups(state.cups.sizes, cu.dataset.cupunit); return; }
    const b = e.target.closest('[data-sheet]');
    if (!b) return;
    const a = b.dataset.sheet;
    if (a === 'key-yes' && linkKey) { saveKey(linkKey); mixxer?.reconnect(); toast('Mixxer ist verbunden'); }
    if (a === 'key-yes' || a === 'key-no') linkKey = null;
    if (a === 'show-can' || a === 'show-almost') { state.filter = a === 'show-can' ? 'can' : 'almost'; state.query = ''; $('#search').value = ''; rerender(); scrollTo({ top: 0, behavior: reducedMotion() ? 'auto' : 'smooth' }); }
    if (a === 'new') $('#photoInput').click();
    if (a === 'reset') resetPhoto();
    closeSheet();
  });
  $('#sheet').addEventListener('keydown', (e) => trapFocus(e, $('#sheet')));
  $('#sheet').addEventListener('input', (e) => {
    if (e.target.id === 'ingSearch') { state.ingQuery = e.target.value; filterIngs(); }
  });
  $('#sheet').addEventListener('change', (e) => {
    if (!e.target.matches('[data-cup]')) return;
    const sizes = $$('#sheet [data-cup]').map((el) => parseFloat(String(el.value).replace(',', '.'))).filter((x) => x > 0);
    if (!sizes.length) { toast('Mindestens einen Becher angeben'); return; }
    setCups(sizes);
    if (state.units !== 'cups') setUnits('cups');
  });
  bindSheetDrag();

  $('#toastAct').addEventListener('click', () => {
    const cb = toastCb;
    toastCb = null;
    clearTimeout(toastT);
    $('#toast').classList.remove('show');
    cb?.onAction?.();
    haptic(8);
  });

  // Kopfzeile, Hinweise, Leer-Zustand
  document.addEventListener('click', (e) => {
    const u = e.target.closest('[data-units]');
    if (u) { setUnits(u.dataset.units); return; }
    if (e.target.closest('#detail')) return;
    if (e.target.closest('[data-act="manage-ings"]')) openManage('ings');
    else if (e.target.closest('[data-act="manage"]')) openManage();
    else if (e.target.closest('[data-act="settings"]')) openSettings();
    else if (e.target.closest('[data-act="reset"]')) {
      state.filter = 'all';
      state.query = '';
      $('#search').value = '';
      rerender();
    } else if (e.target.closest('[data-act="retry"]')) location.reload();
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('#sheet').hidden) { e.stopImmediatePropagation(); closeSheet(); } }, true);

  // Kopfzeile verdichtet sich beim Scrollen, Mixxer-Button wird beim Runterscrollen klein
  const tb = $('#topbar');
  let lastY = scrollY;
  addEventListener('scroll', () => {
    const y = scrollY;
    tb.classList.toggle('scrolled', y > 8);
    if (Math.abs(y - lastY) > 6) {
      document.body.classList.toggle('fab-mini', y > lastY && y > 120);
      lastY = y;
    }
  }, { passive: true });
}

/* ───────────────────────── Start ───────────────────────── */

async function init() {
  const h = new Date().getHours();
  $('#brandSub').textContent = h >= 5 && h < 17 ? 'Bereit für den Aperitivo?' : 'Was mixen wir heute?';
  const fromLink = takeKeyFromHash(); // vor allem anderen: Schlüssel sofort aus der Adresse entfernen
  bindEvents();
  const [data, photos] = await Promise.all([
    fetch('data/recipes.json').then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); }),
    loadAllPhotos().catch(() => new Map()),
    loadLocalSetup(),
  ]);
  const builtin = new Set(data.recipes.map((r) => r.id));
  const custom = store.get('customRecipes', []).filter((r) => r && r.id && !builtin.has(r.id)).map((r) => ({ ...r, custom: true }));
  state.recipes = [...data.recipes, ...custom];
  state.collections = data.collections || [];
  state.photos = photos;
  // Früher: „fehlt“-Liste → jetzt: „zu Hause“-Liste
  const oldMissing = store.get('missing', null);
  if (Array.isArray(oldMissing) && oldMissing.length && !store.get('barSet', false)) {
    state.have = new Set(allIngredients().map((e) => e.key).filter((k) => !oldMissing.includes(k)));
    state.barSet = true;
    store.set('have', [...state.have]);
    store.set('barSet', true);
  }
  try { localStorage.removeItem('missing'); } catch { /* egal */ }
  const known = new Set(state.recipes.map((r) => r.id));
  state.recent = state.recent.filter((id) => known.has(id));
  mixxer = initMixxer({
    recipes: () => state.recipes,
    collections: () => state.collections.map((c) => c.id),
    add: addCustomRecipe,
    open: (id) => openDetail(id),
    esc, toast, haptic, drinkArt, amountText,
    sample: capability('sample'),
    // Vorschlag „Mit meinen Zutaten“, sobald die Bar ausgewählt ist
    suggestions: () => {
      if (!state.barSet || !state.have.size) return [];
      const names = allIngredients().filter((e) => state.have.has(e.key)).map((e) => e.name);
      return [{ label: 'Mit meinen Zutaten', text: `Ein neuer Drink, den ich nur mit dem mixen kann, was ich zu Hause habe (dazu Eis, Wasser, Zucker): ${names.join(', ')}` }];
    },
  });
  rerender();
  if (inClaude()) initCloud().catch(() => {});
  offerLinkKey(fromLink);
  const id = location.hash.slice(1);
  if (id && byId(id)) {
    safeHistory(() => history.replaceState(null, '', location.pathname + location.search));
    openDetail(id);
  }
}

init().catch((e) => {
  console.error(e);
  const g = $('#grid');
  g.removeAttribute('aria-busy');
  g.innerHTML = '<div class="load-error"><p>Rezepte konnten nicht geladen werden.</p><button class="sheet-btn" data-act="retry">Erneut versuchen</button></div>';
});

if ('serviceWorker' in navigator && location.protocol !== 'file:' && !inClaude()) {
  // Neue Version übernommen → einmal neu laden, damit sie sofort zu sehen ist (nicht mitten im Mixen)
  const hadController = !!navigator.serviceWorker.controller;
  let reloading = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController || reloading) return;
    if (state.current) { toast('Neue Version verfügbar', { action: 'Neu laden', onAction: () => location.reload() }); return; }
    reloading = true;
    location.reload();
  });
  addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js').then((reg) => {
      // Home-Bildschirm-Apps laufen oft tagelang weiter: beim Zurückkehren nach Updates schauen
      document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') reg.update().catch(() => {}); });
    }).catch(() => {});
  });
}
