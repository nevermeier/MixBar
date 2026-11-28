// Stilvolle, generierte Drink-Illustrationen (Fallback, wenn kein Foto vorhanden ist).
// Alles als SVG – gestochen scharf, winzig und offline verfügbar.

const GLASSES = {
  wine: {
    bowl: 'M148 52 C146 128 166 176 200 178 C234 176 254 128 252 52 Z',
    top: 52, bottom: 178, x0: 150, x1: 250,
    stem: 'M200 178 L200 270', foot: [200, 277, 40],
  },
  copa: {
    bowl: 'M126 56 C124 150 160 196 200 198 C240 196 276 150 274 56 Z',
    top: 56, bottom: 198, x0: 128, x1: 272,
    stem: 'M200 198 L200 272', foot: [200, 279, 44],
  },
  highball: {
    bowl: 'M156 34 L244 34 L239 280 Q238 290 228 290 L172 290 Q162 290 161 280 Z',
    top: 34, bottom: 278, x0: 158, x1: 242,
    base: 'M163 278 L237 278',
  },
  tumbler: {
    bowl: 'M134 124 L266 124 L259 278 Q258 290 246 290 L154 290 Q142 290 141 278 Z',
    top: 124, bottom: 274, x0: 136, x1: 264,
    base: 'M144 272 L256 272',
  },
  coupe: {
    bowl: 'M112 104 C118 160 160 184 200 184 C240 184 282 160 288 104 Z',
    top: 104, bottom: 184, x0: 116, x1: 284,
    stem: 'M200 184 L200 272', foot: [200, 279, 42],
  },
  martini: {
    bowl: 'M110 80 L290 80 L205 174 Q200 180 195 174 Z',
    top: 80, bottom: 176, x0: 114, x1: 286,
    stem: 'M200 176 L200 272', foot: [200, 279, 42],
  },
  hurricane: {
    bowl: 'M166 36 C148 98 186 132 178 176 C170 222 172 246 190 256 L210 256 C228 246 230 222 222 176 C214 132 252 98 234 36 Z',
    top: 36, bottom: 256, x0: 168, x1: 232,
    stem: 'M200 256 L200 272', foot: [200, 279, 36],
  },
};

let uidCounter = 0;

function hash(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
function rng(seed) {
  let a = seed;
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function iceCubes(g, level, rand) {
  const w = g.x1 - g.x0;
  const s = Math.min(48, w * 0.36);
  const out = [];
  const rows = Math.max(1, Math.round((g.bottom - level) / (s * 0.95)));
  for (let r = 0; r < rows + 1; r++) {
    const y = level - s * 0.35 + r * s * 0.92;
    const perRow = Math.max(1, Math.round(w / (s * 1.15)));
    for (let c = 0; c < perRow; c++) {
      const x = g.x0 + (c + 0.5) * (w / perRow) - s / 2 + (rand() - 0.5) * 10;
      const rot = (rand() - 0.5) * 40;
      out.push(`<rect x="${x.toFixed(1)}" y="${(y + (rand() - 0.5) * 8).toFixed(1)}" width="${s.toFixed(1)}" height="${s.toFixed(1)}" rx="${(s * 0.18).toFixed(1)}" transform="rotate(${rot.toFixed(1)} ${(x + s / 2).toFixed(1)} ${(y + s / 2).toFixed(1)})" fill="rgba(255,255,255,.14)" stroke="rgba(255,255,255,.38)" stroke-width="1.5"/>`);
    }
  }
  return out.join('');
}

function crushedIce(g, level, rand) {
  const out = [];
  const n = 70;
  for (let i = 0; i < n; i++) {
    const x = g.x0 + rand() * (g.x1 - g.x0);
    const y = level - 14 + rand() * (g.bottom - level + 14);
    const r = 5 + rand() * 9;
    const pts = [];
    const k = 4 + Math.floor(rand() * 3);
    for (let j = 0; j < k; j++) {
      const a = (j / k) * Math.PI * 2 + rand() * 0.6;
      const rr = r * (0.6 + rand() * 0.5);
      pts.push(`${(x + Math.cos(a) * rr).toFixed(1)},${(y + Math.sin(a) * rr).toFixed(1)}`);
    }
    out.push(`<polygon points="${pts.join(' ')}" fill="rgba(255,255,255,${(0.1 + rand() * 0.16).toFixed(2)})" stroke="rgba(255,255,255,.3)" stroke-width="1"/>`);
  }
  return out.join('');
}

function bubbles(g, level, rand) {
  const out = [];
  for (let i = 0; i < 16; i++) {
    const x = g.x0 + 10 + rand() * (g.x1 - g.x0 - 20);
    const y = level + 8 + rand() * (g.bottom - level - 12);
    out.push(`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(1.2 + rand() * 2.4).toFixed(1)}" fill="none" stroke="rgba(255,255,255,.55)" stroke-width="1"/>`);
  }
  return out.join('');
}

function garnishArt(kind, g, level, rand) {
  const rx = g.x1 - 4;
  const ry = g.top + 6;
  switch (kind) {
    case 'citrus': {
      const r = 30;
      const segs = Array.from({ length: 8 }, (_, i) => {
        const a = (i / 8) * Math.PI * 2;
        return `<line x1="${rx}" y1="${ry}" x2="${(rx + Math.cos(a) * (r - 6)).toFixed(1)}" y2="${(ry + Math.sin(a) * (r - 6)).toFixed(1)}" stroke="#FFE2B8" stroke-width="2" opacity=".8"/>`;
      }).join('');
      return `<g><circle cx="${rx}" cy="${ry}" r="${r}" fill="#F7913A"/><circle cx="${rx}" cy="${ry}" r="${r - 5}" fill="#FFB25E"/>${segs}<circle cx="${rx}" cy="${ry}" r="3" fill="#FFE2B8"/></g>`;
    }
    case 'cucumber': {
      return `<g><circle cx="${rx - 6}" cy="${ry + 4}" r="26" fill="#3E7D45"/><circle cx="${rx - 6}" cy="${ry + 4}" r="22" fill="#CFEFB8"/><circle cx="${rx - 6}" cy="${ry + 4}" r="12" fill="#A8DC92" opacity=".8"/></g>`;
    }
    case 'mint': {
      const cx = (g.x0 + g.x1) / 2 + 14;
      const cy = g.top - 4;
      const leaves = [[-22, -6, -40], [0, -18, -8], [20, -8, 30], [-8, 4, -70], [12, 6, 60]].map(([dx, dy, rot]) =>
        `<ellipse cx="${cx + dx}" cy="${cy + dy}" rx="11" ry="20" transform="rotate(${rot} ${cx + dx} ${cy + dy})" fill="#4FA45A" stroke="#2E7A3A" stroke-width="1.5"/>`).join('');
      return `<g><line x1="${cx}" y1="${cy + 10}" x2="${cx - 4}" y2="${cy + 40}" stroke="#2E7A3A" stroke-width="3" stroke-linecap="round"/>${leaves}</g>`;
    }
    case 'passion': {
      const cx = (g.x0 + g.x1) / 2 - 4;
      const cy = g.top + 2;
      const seeds = Array.from({ length: 12 }, () => `<circle cx="${(cx - 18 + rand() * 36).toFixed(1)}" cy="${(cy - 2 + rand() * 12).toFixed(1)}" r="2.2" fill="#2A1A10"/>`).join('');
      return `<g><path d="M${cx - 30} ${cy} A30 30 0 0 0 ${cx + 30} ${cy} Z" fill="#5A2B4A"/><path d="M${cx - 25} ${cy} A25 22 0 0 0 ${cx + 25} ${cy} Z" fill="#F4B63A"/>${seeds}<ellipse cx="${cx}" cy="${cy}" rx="30" ry="6" fill="#F8C95A"/></g>`;
    }
    case 'beans': {
      const cx = (g.x0 + g.x1) / 2;
      const y = level + 3;
      return [-16, 0, 16].map((dx) =>
        `<g transform="translate(${cx + dx} ${y}) rotate(${dx * 2})"><ellipse rx="6.5" ry="4.5" fill="#2A170C" stroke="#5B3A22" stroke-width="1"/><path d="M-5 0 Q0 -2 5 0" stroke="#7A5232" stroke-width="1.2" fill="none"/></g>`).join('');
    }
    case 'pineapple': {
      const cx = g.x1 + 2;
      const cy = g.top + 4;
      return `<g><path d="M${cx - 26} ${cy + 18} L${cx + 22} ${cy + 18} L${cx - 2} ${cy - 22} Z" fill="#F6C945" stroke="#D9A624" stroke-width="2" stroke-linejoin="round"/><path d="M${cx - 2} ${cy - 22} l-10 -24 M${cx - 2} ${cy - 22} l4 -28 M${cx - 2} ${cy - 22} l16 -20" stroke="#4E9A4C" stroke-width="5" stroke-linecap="round"/></g>`;
    }
    default:
      return '';
  }
}

function footPath([cx, cy, r]) {
  return `M${cx - r} ${cy} C${cx - r * 0.6} ${cy - 8} ${cx + r * 0.6} ${cy - 8} ${cx + r} ${cy} C${cx + r * 0.6} ${cy + 6} ${cx - r * 0.6} ${cy + 6} ${cx - r} ${cy} Z`;
}

/**
 * Erzeugt eine Drink-Illustration als SVG-String.
 * @param {object} r Rezept
 * @param {object} opt { bare: true } = ohne Hintergrund (für die Glas-Ansicht)
 */
export function drinkArt(r, opt = {}) {
  const id = `a${++uidCounter}`;
  const type = (r.art && r.art.glass) || r.glass.type;
  const g = GLASSES[type] || GLASSES.highball;
  const art = r.art || {};
  const rand = rng(hash(r.id));
  const fill = opt.empty ? 0 : (art.fill ?? 0.7);
  const level = g.top + (g.bottom - g.top) * (1 - fill);
  const color = r.color;
  const accent = r.accent || color;

  const bg = opt.bare ? '' : `
    <rect width="400" height="320" fill="#0E0C11"/>
    <rect width="400" height="320" fill="url(#${id}glow)"/>
    <rect width="400" height="320" fill="url(#${id}glow2)"/>
    <ellipse cx="200" cy="292" rx="120" ry="16" fill="${color}" opacity=".35" filter="url(#${id}blur)"/>
    <rect y="286" width="400" height="34" fill="rgba(255,255,255,.025)"/>`;

  const ice = opt.empty ? '' : art.ice === 'crushed' ? crushedIce(g, level, rand) : art.ice === 'cubes' ? iceCubes(g, level, rand) : '';
  const foam = art.foam && !opt.empty ? `<rect x="0" y="${level - 1}" width="400" height="13" fill="${art.foam}"/><rect x="0" y="${level + 11}" width="400" height="4" fill="${art.foam}" opacity=".5"/>` : '';
  const layerH = (g.bottom - level) * 0.24;
  const layer = art.layer && !opt.empty ? `<rect x="0" y="${level}" width="400" height="${layerH}" fill="url(#${id}cream)"/>` : '';
  const bub = art.bubbles && !opt.empty ? bubbles(g, level, rand) : '';
  const garnish = opt.bare || opt.empty ? '' : garnishArt(art.garnish, g, level, rand);
  const stem = g.stem ? `<path d="${g.stem}" stroke="rgba(255,255,255,.6)" stroke-width="5" stroke-linecap="round"/>` : '';
  const foot = g.foot ? `<path d="${footPath(g.foot)}" fill="rgba(255,255,255,.12)" stroke="rgba(255,255,255,.6)" stroke-width="2.5"/>` : '';
  const base = g.base ? `<path d="${g.base}" stroke="rgba(255,255,255,.28)" stroke-width="2"/>` : '';

  return `<svg class="art" viewBox="0 0 400 320" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  <defs>
    <radialGradient id="${id}glow" cx="50%" cy="62%" r="62%">
      <stop offset="0" stop-color="${color}" stop-opacity=".55"/>
      <stop offset=".55" stop-color="${color}" stop-opacity=".12"/>
      <stop offset="1" stop-color="${color}" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="${id}glow2" cx="18%" cy="8%" r="55%">
      <stop offset="0" stop-color="${accent}" stop-opacity=".22"/>
      <stop offset="1" stop-color="${accent}" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="${id}liq" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${art.foam ? color : accent}" stop-opacity=".95"/>
      <stop offset=".45" stop-color="${color}"/>
      <stop offset="1" stop-color="${color}" stop-opacity=".85"/>
    </linearGradient>
    <linearGradient id="${id}cream" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${art.layer || '#fff'}"/>
      <stop offset=".7" stop-color="${art.layer || '#fff'}" stop-opacity=".95"/>
      <stop offset="1" stop-color="${art.layer || '#fff'}" stop-opacity="0"/>
    </linearGradient>
    <linearGradient id="${id}glass" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#fff" stop-opacity=".16"/>
      <stop offset=".25" stop-color="#fff" stop-opacity=".03"/>
      <stop offset=".8" stop-color="#fff" stop-opacity=".02"/>
      <stop offset="1" stop-color="#fff" stop-opacity=".12"/>
    </linearGradient>
    <clipPath id="${id}clip"><path d="${g.bowl}"/></clipPath>
    <filter id="${id}blur" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="10"/></filter>
  </defs>
  ${bg}
  ${foot}${stem}
  <g clip-path="url(#${id}clip)">
    <path d="${g.bowl}" fill="url(#${id}glass)"/>
    ${opt.empty ? '' : `<rect x="0" y="${level}" width="400" height="${320 - level}" fill="url(#${id}liq)"/>`}
    ${layer}${foam}${bub}${ice}
    <rect x="${g.x0 + 8}" y="${g.top + 10}" width="7" height="${(g.bottom - g.top) * 0.55}" rx="3.5" fill="#fff" opacity=".22"/>
  </g>
  <path d="${g.bowl}" fill="none" stroke="rgba(255,255,255,.62)" stroke-width="2.5" stroke-linejoin="round"/>
  ${base}
  ${garnish}
</svg>`;
}

/** Kleines Linien-Icon des Glastyps (für Chips). */
export function glassIcon(type) {
  const p = {
    wine: 'M8 3h8c0 5-1.5 8-4 8s-4-3-4-8Zm4 8v8m-3.5 2h7',
    copa: 'M6 3h12c0 6-2.5 9-6 9s-6-3-6-9Zm6 9v7m-4 2h8',
    highball: 'M7.5 2h9l-1 19.5h-7Z',
    tumbler: 'M5.5 8h13l-1 13h-11Z',
    coupe: 'M4 7h16c-.5 3.5-3.6 5-8 5s-7.5-1.5-8-5Zm8 5v7m-4 2h8',
    martini: 'M4 5h16l-8 8Zm8 8v6m-4 1h8',
    hurricane: 'M8.5 2c-1 3.5 1.5 5 1 8-.4 3-.5 6 1 7.5h3c1.5-1.5 1.4-4.5 1-7.5-.5-3 2-4.5 1-8Zm3.5 15.5v2.5m-3 1.5h6',
  }[type] || 'M7.5 2h9l-1 19.5h-7Z';
  return `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="${p}"/></svg>`;
}
