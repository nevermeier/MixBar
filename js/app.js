import { drinkArt, glassIcon } from './art.js';
import { loadAllPhotos, savePhoto, deletePhoto, resizeImage } from './photos.js';
import { initMixxer, OZ_CL } from './mixxer.js';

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
function amountText(ing, n = 1) {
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
  units: store.get('units', 'cl') === 'oz' ? 'oz' : 'cl',
};
const byId = (id) => state.recipes.find((r) => r.id === id);
const isVisible = (r) => !state.hidden.has(r.id);
const visibleRecipes = () => state.recipes.filter(isVisible);

/* ───────────────────────── Medien ───────────────────────── */

function mediaHTML(r) {
  const own = state.photos.get(r.id);
  const src = own || r.image;
  const art = `<div class="art-wrap">${drinkArt(r)}</div>`;
  const credit = !own && r.image && r.imageCredit ? `<span class="credit">${esc(r.imageCredit)}</span>` : '';
  if (!src) return art;
  return `${art}<img src="${esc(src)}" alt="${esc(r.name)}" decoding="async" onload="this.classList.add('ok')" onerror="this.remove()">${credit}`;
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

function cardHTML(r, i) {
  const base = r.variationOf && byId(r.variationOf);
  const vars = state.recipes.filter((v) => v.variationOf === r.id && isVisible(v));
  const ings = r.ingredients.filter((x) => !x.garnish);
  return `<article class="card${base ? ' is-variation' : ''}" data-id="${r.id}" tabindex="0" role="button"
      aria-label="${esc(r.name)} – Mix-Modus starten" style="--drink:${r.color};--accent:${r.accent};--i:${i}">
    <div class="media" data-media="${r.id}">${mediaHTML(r)}</div>
    <div class="card-body">
      <p class="eyebrow">${base ? `Variation von ${esc(base.name)}` : esc(r.category)}${r.custom ? '<span class="badge">Mixxer</span>' : ''}</p>
      <h2 class="name">${esc(r.name)}</h2>
      ${metaChips(r)}
      <ul class="ings">
        ${ings.map((x) => `<li><span class="amt">${amountText(x)}</span><span class="iname">${esc(x.name)}${x.note ? ` <small>${esc(x.note)}</small>` : ''}${x.optional ? ' <small>optional</small>' : ''}</span></li>`).join('')}
      </ul>
      <p class="garnish">${ICON.leaf}<span><b>Garnitur</b>${esc(r.garnish.text)}</span></p>
      ${vars.length ? `<div class="variants"><span>Variationen</span>${vars.map((v) => `<button class="vchip" data-open="${v.id}" style="--drink:${v.color};--accent:${v.accent}">${esc(v.name)}</button>`).join('')}</div>` : ''}
      <div class="card-cta" aria-hidden="true"><span>Mixen</span>${ICON.arrowR}</div>
    </div>
  </article>`;
}

function renderChips() {
  // Nur Filter anzeigen, für die es sichtbare Getränke gibt
  const vis = visibleRecipes();
  const cats = [...new Set(vis.map((r) => r.category))];
  const cols = state.collections.filter((c) => vis.some((r) => (r.tags || []).includes(c.id)));
  const items = [['all', 'Alle'], ...cats.map((c) => [`cat:${c}`, c]), ...cols.map((c) => [`tag:${c.id}`, c.name])];
  if (!items.some(([k]) => k === state.filter)) state.filter = 'all';
  $('#chips').innerHTML = items.map(([k, l]) =>
    `<button class="fchip${state.filter === k ? ' on' : ''}" data-filter="${esc(k)}" aria-pressed="${state.filter === k}">${esc(l)}</button>`).join('');
}

function renderGrid() {
  const list = orderedRecipes().filter(isVisible).filter(matches);
  $('#grid').innerHTML = list.map(cardHTML).join('');
  const none = visibleRecipes().length === 0;
  $('#empty').hidden = list.length > 0;
  $('#empty').innerHTML = none
    ? 'Alle Getränke sind ausgeblendet. <button class="link" data-act="manage">Auswahl bearbeiten</button>'
    : 'Nichts gefunden. Anderer Suchbegriff?';
  const n = state.hidden.size;
  const note = $('#hiddenNote');
  note.hidden = n === 0 || none;
  note.innerHTML = `${n} ${n === 1 ? 'Getränk' : 'Getränke'} ausgeblendet · <button class="link" data-act="manage">Auswahl bearbeiten</button>`;
  $('#manageCount').textContent = n ? String(n) : '';
}

/* ── Getränkeauswahl: nicht verfügbare Drinks ausblenden ── */
function selectionRowHTML(r) {
  const on = isVisible(r);
  const base = r.variationOf && byId(r.variationOf);
  return `<li class="sel-item${base ? ' is-var' : ''}"><button class="sel-row" data-toggle="${r.id}" role="switch" aria-checked="${on}" style="--drink:${r.color};--accent:${r.accent}">
    <span class="sel-dot" aria-hidden="true"></span>
    <span class="sel-name">${esc(r.name)}<small>${base ? `Variation von ${esc(base.name)}` : esc(r.category)}${r.custom ? ' · von Mixxer' : ''}</small></span>
    <span class="switch" aria-hidden="true"></span>
  </button>${r.custom ? `<button class="sel-del" data-delete="${r.id}" aria-label="${esc(r.name)} löschen">${ICON.trash}</button>` : ''}</li>`;
}
function selectionCount() {
  const v = visibleRecipes().length;
  return `${v} von ${state.recipes.length} sichtbar`;
}
function openManage() {
  openSheet(`<p class="sheet-title">Getränkeauswahl</p>
    <p class="sheet-sub">Was gerade nicht zur Auswahl steht, ausschalten – es verschwindet aus Übersicht, Filtern und Suche.</p>
    <div class="sel-bar"><span id="selCount">${selectionCount()}</span>
      <span><button class="link" data-sel="none">Alle aus</button><button class="link" data-sel="all">Alle ein</button></span></div>
    <ul class="sel-list">${orderedRecipes().map(selectionRowHTML).join('')}</ul>
    <button class="sheet-btn" data-sheet="done">Fertig</button>`);
}
/* ── Eigene Rezepte (von Mixxer) ── */
function saveCustom() {
  store.set('customRecipes', state.recipes.filter((r) => r.custom));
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
  renderChips();
  renderGrid();
  return recipe;
}
async function deleteCustomRecipe(id) {
  const r = byId(id);
  if (!r?.custom || !confirm(`„${r.name}“ endgültig löschen?`)) return;
  state.recipes = state.recipes.filter((x) => x.id !== id);
  state.hidden.delete(id);
  store.set('hidden', [...state.hidden]);
  saveCustom();
  if (state.photos.has(id)) { await deletePhoto(id).catch(() => {}); URL.revokeObjectURL(state.photos.get(id)); state.photos.delete(id); }
  $('.sel-list').innerHTML = orderedRecipes().map(selectionRowHTML).join('');
  $('#selCount').textContent = selectionCount();
  renderChips();
  renderGrid();
  toast(`${r.name} gelöscht`);
}

/* ── Einheiten cl / oz ── */
function unitsToggleHTML() {
  return `<div class="units" role="group" aria-label="Einheit">${['cl', 'oz'].map((u) =>
    `<button data-units="${u}" aria-pressed="${state.units === u}"${state.units === u ? ' class="on"' : ''}>${u}</button>`).join('')}</div>`;
}
function setUnits(u) {
  if (u === state.units) return;
  state.units = u;
  store.set('units', u);
  haptic(6);
  $$('.units button').forEach((b) => { const on = b.dataset.units === u; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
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
  renderChips();
  renderGrid();
}

/* ───────────────────────── Detail / Mix-Modus ───────────────────────── */

function buildSlides(r) {
  return [
    { kind: 'prep', label: 'Zutaten' },
    { kind: 'glass', label: 'Glas' },
    ...r.steps.map((s, i) => ({ kind: 'step', label: s.title || `Schritt ${i + 1}`, step: s, index: i })),
    { kind: 'serve', label: 'Servieren' },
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
    const sub = [ing.note, ing.optional ? 'optional' : '', l ? `= ${l}` : ''].filter(Boolean).join(' · ');
    const on = set.has(i);
    return `<li><button class="check${on ? ' on' : ''}" data-check="${i}" aria-pressed="${on}">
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
  return `<h3 class="section-h">Zutaten <span class="count">${done}/${r.ingredients.length} bereit</span></h3>
    <ul class="checklist">${main.map(([x, i]) => row(x, i)).join('')}</ul>
    ${garn.length ? `<h3 class="section-h">Garnitur</h3><ul class="checklist">${garn.map(([x, i]) => row(x, i)).join('')}</ul>` : ''}`;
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
        <div class="hero-tools"><button class="pill glass" data-act="photo">${ICON.camera}<span>Eigenes Foto</span></button></div>
        <div class="slide-inner">
          <p class="eyebrow">${base ? `Variation von ${esc(base.name)}` : esc(r.category)}</p>
          <h2 class="d-name">${esc(r.name)}</h2>
          ${metaChips(r)}
          <div class="block" data-portions>${portionsHTML()}</div>
          <div class="block" data-checklist>${checklistHTML(r)}</div>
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
          <p class="step-no" aria-hidden="true">${String(i + 1).padStart(2, '0')}</p>
          <p class="eyebrow">${esc(s.label)}</p>
          <p class="step-text">${stepText(r, s.step.text)}</p>
          ${s.step.timer ? timerHTML(s.step.timer) : ''}
          <p class="count-note" data-pnote>${n > 1 ? `Mengen pro Glas · ${n} Gläser` : ''}</p>
        </div>
      </section>`;
    case 'serve': {
      const gar = r.garnish;
      return `<section class="slide slide-serve" data-i="${i}">
        <div class="target media" data-target data-media="${r.id}">${mediaHTML(r)}</div>
        <span class="target-tag glass">Zielbild</span>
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
  d.innerHTML = `
    <div class="d-viewport" id="dViewport">
      <div class="track" id="track">${state.slides.map((s, i) => slideHTML(r, s, i)).join('')}</div>
    </div>
    <div class="d-top glass">
      <button class="icon-btn" data-act="close" aria-label="Schließen">${ICON.close}</button>
      <div class="d-progress">
        <div class="segs">${state.slides.map(() => '<i></i>').join('')}</div>
        <p class="d-label"><b id="dNum"></b><span id="dLbl"></span></p>
      </div>
      <span class="wake" id="wake" title="Display bleibt an" aria-label="Display bleibt an">${ICON.sun}</span>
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
  $$('.segs i').forEach((el, k) => { el.className = k < i ? 'done' : k === i ? 'on' : ''; });
  $('#dNum').textContent = `Schritt ${i + 1}/${state.slides.length}`;
  $('#dLbl').textContent = state.slides[i].label;
  $$('.slide').forEach((el, k) => {
    el.setAttribute('aria-hidden', k !== i);
    el.inert = k !== i;
  });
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

async function openDetail(id, { push = true } = {}) {
  await state.closing; // laufende Schließ-Animation abwarten
  const r = byId(id);
  if (!r || state.current) return;
  haptic(10);
  const d0 = $('#detail');
  delete d0.dataset.ready;
  state.current = r;
  state.step = 0;
  state.portions = store.get(`portions:${id}`, 1);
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
  if (push) { history.pushState({ detail: id }, '', `#${id}`); state.pushed = true; }
  d.dataset.ready = '1';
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
  if (location.hash) history.replaceState(null, '', location.pathname + location.search);
  delete $('#detail').dataset.ready;
  resetTimer();
  releaseWake();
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
    if (from && cardMedia) cardMedia.style.viewTransitionName = 'hero';
  });
  if (cardMedia) cardMedia.style.viewTransitionName = '';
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
  haptic(8);
  if (set.size === r.ingredients.length) {
    $('[data-act="next"]').classList.add('pulse');
    toast('Alles bereit – los geht’s!');
  }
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
    openSheet(`<p class="sheet-title">Foto für ${esc(r.name)}</p>
      <button class="sheet-btn" data-sheet="new">${ICON.camera}Neues Foto aufnehmen oder wählen</button>
      <button class="sheet-btn danger" data-sheet="reset">Standardbild wiederherstellen</button>
      <button class="sheet-btn ghost" data-sheet="cancel">Abbrechen</button>`);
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

/* ── Sheet & Toast ── */
function openSheet(html) {
  const s = $('#sheet');
  s.innerHTML = `<div class="sheet-grip"></div>${html}`;
  s.hidden = false;
  $('#sheetBackdrop').hidden = false;
  requestAnimationFrame(() => { s.classList.add('open'); $('#sheetBackdrop').classList.add('open'); });
}
function closeSheet() {
  const s = $('#sheet');
  s.classList.remove('open');
  $('#sheetBackdrop').classList.remove('open');
  setTimeout(() => { s.hidden = true; $('#sheetBackdrop').hidden = true; }, 260);
}
let toastT;
function toast(msg) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastT);
  toastT = setTimeout(() => t.classList.remove('show'), 2400);
}

/* ───────────────────────── Events ───────────────────────── */

function bindEvents() {
  $('#grid').addEventListener('click', (e) => {
    const v = e.target.closest('[data-open]');
    if (v) { e.stopPropagation(); openDetail(v.dataset.open); return; }
    const card = e.target.closest('.card');
    if (card) openDetail(card.dataset.id);
  });
  $('#grid').addEventListener('keydown', (e) => {
    const card = e.target.closest('.card');
    if (card && e.target === card && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); openDetail(card.dataset.id); }
  });
  $('#chips').addEventListener('click', (e) => {
    const b = e.target.closest('[data-filter]');
    if (!b) return;
    state.filter = b.dataset.filter;
    haptic(5);
    renderChips();
    withTransition(renderGrid);
  });
  let qT;
  $('#search').addEventListener('input', (e) => {
    clearTimeout(qT);
    qT = setTimeout(() => { state.query = e.target.value; renderGrid(); }, 120);
  });

  const d = $('#detail');
  d.addEventListener('click', (e) => {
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
      default:
    }
  });
  d.addEventListener('input', (e) => { if (e.target.matches('.p-range')) setPortions(+e.target.value); });

  document.addEventListener('keydown', (e) => {
    if (!state.current || e.target.matches('input')) return;
    if (e.key === 'ArrowRight') goTo(state.step + 1);
    else if (e.key === 'ArrowLeft') goTo(state.step - 1);
    else if (e.key === 'Escape') requestClose();
  });

  // Zurück-Taste / Wischgeste des Systems und geänderter #anker
  const syncWithUrl = async () => {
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
    const t = e.target.closest('[data-toggle]');
    if (t) { haptic(6); setHidden([t.dataset.toggle], !state.hidden.has(t.dataset.toggle)); return; }
    const sel = e.target.closest('[data-sel]');
    if (sel) { haptic(6); setHidden(state.recipes.map((r) => r.id), sel.dataset.sel === 'none'); return; }
    const b = e.target.closest('[data-sheet]');
    if (!b) return;
    const a = b.dataset.sheet;
    if (a === 'new') $('#photoInput').click();
    if (a === 'reset') resetPhoto();
    closeSheet();
  });

  // Getränkeauswahl öffnen (Kopfzeile, Hinweis unter dem Raster, Leer-Zustand)
  document.addEventListener('click', (e) => {
    const u = e.target.closest('[data-units]');
    if (u) { setUnits(u.dataset.units); return; }
    if (e.target.closest('[data-act="manage"]') && !e.target.closest('#detail')) openManage();
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('#sheet').hidden) closeSheet(); });

  // Topbar verdichtet sich beim Scrollen
  const tb = $('#topbar');
  addEventListener('scroll', () => tb.classList.toggle('scrolled', scrollY > 8), { passive: true });
}

/* ───────────────────────── Start ───────────────────────── */

async function init() {
  const h = new Date().getHours();
  $('#brandSub').textContent = h >= 5 && h < 17 ? 'Bereit für den Aperitivo?' : 'Was mixen wir heute?';
  bindEvents();
  const [data, photos] = await Promise.all([
    fetch('data/recipes.json').then((r) => r.json()),
    loadAllPhotos(),
  ]);
  const builtin = new Set(data.recipes.map((r) => r.id));
  const custom = store.get('customRecipes', []).filter((r) => r && r.id && !builtin.has(r.id)).map((r) => ({ ...r, custom: true }));
  state.recipes = [...data.recipes, ...custom];
  state.collections = data.collections || [];
  state.photos = photos;
  $('#unitsTop').innerHTML = unitsToggleHTML();
  initMixxer({
    recipes: () => state.recipes,
    collections: () => state.collections.map((c) => c.id),
    add: addCustomRecipe,
    open: (id) => openDetail(id),
    esc, toast, haptic, drinkArt, amountText,
  });
  renderChips();
  renderGrid();
  const id = location.hash.slice(1);
  if (id && byId(id)) {
    history.replaceState(null, '', location.pathname + location.search);
    openDetail(id);
  }
}

init().catch((e) => {
  console.error(e);
  $('#grid').innerHTML = '<p class="empty">Rezepte konnten nicht geladen werden.</p>';
});

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}
