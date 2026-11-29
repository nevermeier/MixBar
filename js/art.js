// Generierte Drink-Illustrationen (Fallback, wenn kein Foto vorhanden ist).
// Alles als SVG – gestochen scharf, winzig und offline verfügbar.
// Glas, Eis, Flüssigkeit, Zutaten im Glas und Garnituren werden aus den Rezeptdaten zusammengesetzt,
// damit das Bild zu dem passt, was wirklich im Glas landet.
import { normArt } from './art-spec.js';

/* Glasformen im Raster 400 × 320, Mitte bei x = 200.
   prof: halbe Innenbreite entlang der Höhe [t (0 = Rand, 1 = Boden), halbe Breite] */
const GLASSES = {
  wine: {
    bowl: 'M148 52 C146 128 166 176 200 178 C234 176 254 128 252 52 Z',
    top: 52, bottom: 178,
    prof: [[0, 51], [0.4, 49], [0.7, 40], [0.9, 22], [1, 2]],
    stem: 'M200 178 L200 270', foot: [200, 277, 40],
  },
  copa: {
    bowl: 'M126 56 C124 150 160 196 200 198 C240 196 276 150 274 56 Z',
    top: 56, bottom: 198,
    prof: [[0, 73], [0.4, 71], [0.7, 58], [0.9, 34], [1, 2]],
    stem: 'M200 198 L200 272', foot: [200, 279, 44],
  },
  highball: {
    bowl: 'M156 34 L244 34 L239 280 Q238 290 228 290 L172 290 Q162 290 161 280 Z',
    top: 34, bottom: 278,
    prof: [[0, 43], [1, 38]],
    base: [163, 237, 278, 290],
  },
  tumbler: {
    bowl: 'M134 124 L266 124 L259 278 Q258 290 246 290 L154 290 Q142 290 141 278 Z',
    top: 124, bottom: 272,
    prof: [[0, 65], [1, 59]],
    base: [144, 256, 270, 290],
  },
  coupe: {
    bowl: 'M112 104 C118 160 160 184 200 184 C240 184 282 160 288 104 Z',
    top: 104, bottom: 184,
    prof: [[0, 87], [0.4, 76], [0.7, 56], [1, 2]],
    stem: 'M200 184 L200 272', foot: [200, 279, 42],
  },
  martini: {
    bowl: 'M110 80 L290 80 L205 174 Q200 180 195 174 Z',
    top: 80, bottom: 176,
    prof: [[0, 89], [1, 3]],
    stem: 'M200 176 L200 272', foot: [200, 279, 42],
  },
  hurricane: {
    bowl: 'M164 34 C160 70 186 92 184 120 C182 146 160 170 162 210 C164 244 180 258 200 258 C220 258 236 244 238 210 C240 170 218 146 216 120 C214 92 240 70 236 34 Z',
    top: 34, bottom: 256,
    prof: [[0, 35], [0.15, 29], [0.38, 16], [0.6, 25], [0.79, 37], [0.93, 26], [1, 4]],
    stem: 'M200 258 L200 272', foot: [200, 279, 36],
  },
};

let uidCounter = 0;
const f1 = (v) => v.toFixed(1);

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

/** Halbe Innenbreite des Glases auf Höhe y. */
function halfWidth(g, y) {
  const t = Math.min(1, Math.max(0, (y - g.top) / (g.bottom - g.top)));
  const p = g.prof;
  for (let i = 1; i < p.length; i++) {
    if (t <= p[i][0]) {
      const [t0, w0] = p[i - 1];
      const [t1, w1] = p[i];
      return w0 + ((t - t0) / (t1 - t0 || 1)) * (w1 - w0);
    }
  }
  return p[p.length - 1][1];
}
/** Zufälliger Punkt innerhalb der Flüssigkeit zwischen y0 und y1. */
function pointIn(g, rand, y0, y1, margin = 8) {
  const y = y0 + rand() * Math.max(0, y1 - y0);
  const hw = Math.max(0, halfWidth(g, y) - margin);
  return [200 + (rand() * 2 - 1) * hw, y];
}

/* ───────────── Eis ───────────── */

function iceCubes(g, level, rand, { from = level, to = g.bottom } = {}) {
  const out = [];
  const s = Math.min(46, halfWidth(g, (from + to) / 2) * 0.72);
  if (s < 10) return '';
  for (let y = from - s * 0.4; y < to - s * 0.3; y += s * 0.86) {
    const hw = halfWidth(g, y + s / 2);
    const perRow = Math.max(1, Math.round((hw * 2) / (s * 1.08)));
    for (let c = 0; c < perRow; c++) {
      const x = 200 - hw + (c + 0.5) * ((hw * 2) / perRow) - s / 2 + (rand() - 0.5) * 8;
      const yy = y + (rand() - 0.5) * 8;
      const rot = (rand() - 0.5) * 44;
      const cx = x + s / 2;
      const cy = yy + s / 2;
      out.push(`<g transform="rotate(${f1(rot)} ${f1(cx)} ${f1(cy)})">
        <rect x="${f1(x)}" y="${f1(yy)}" width="${f1(s)}" height="${f1(s)}" rx="${f1(s * 0.2)}" fill="rgba(255,255,255,.13)" stroke="rgba(255,255,255,.42)" stroke-width="1.4"/>
        <path d="M${f1(x + s * 0.18)} ${f1(yy + s * 0.22)} L${f1(x + s * 0.55)} ${f1(yy + s * 0.16)}" stroke="#fff" stroke-opacity=".55" stroke-width="2" stroke-linecap="round"/>
        <rect x="${f1(x + s * 0.25)}" y="${f1(yy + s * 0.3)}" width="${f1(s * 0.5)}" height="${f1(s * 0.45)}" rx="${f1(s * 0.12)}" fill="#fff" opacity=".07"/>
      </g>`);
    }
  }
  return out.join('');
}

function crushedIce(g, level, rand, { from = level - 10, to = g.bottom, n = 80, mound = 0 } = {}) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const [x, y] = pointIn(g, rand, from, to, 2);
    out.push(shard(x, y, 4 + rand() * 8, rand));
  }
  // Eis-Haube über dem Flüssigkeitsspiegel (Crushed Ice wird hoch aufgefüllt)
  for (let i = 0; i < mound; i++) {
    const hw = halfWidth(g, g.top + 2) - 4;
    const x = 200 + (rand() * 2 - 1) * hw;
    const y = g.top - 4 + rand() * (level - g.top + 16);
    out.push(shard(x, y, 5 + rand() * 7, rand));
  }
  return out.join('');
}
function shard(x, y, r, rand) {
  const k = 5 + Math.floor(rand() * 3);
  const pts = [];
  for (let j = 0; j < k; j++) {
    const a = (j / k) * Math.PI * 2 + rand() * 0.6;
    const rr = r * (0.55 + rand() * 0.55);
    pts.push(`${f1(x + Math.cos(a) * rr)},${f1(y + Math.sin(a) * rr)}`);
  }
  return `<polygon points="${pts.join(' ')}" fill="rgba(255,255,255,${(0.16 + rand() * 0.22).toFixed(2)})" stroke="rgba(255,255,255,.45)" stroke-width=".9"/>`;
}

/* ───────────── Flüssigkeit ───────────── */

function bubbles(g, level, rand, n = 26) {
  const out = [];
  // Perlenketten, die vom Boden aufsteigen, plus einzelne Perlen
  for (let c = 0; c < 4; c++) {
    const x0 = 200 + (rand() * 2 - 1) * (halfWidth(g, g.bottom - 20) - 10);
    for (let y = g.bottom - 10; y > level + 6; y -= 9 + rand() * 9) {
      out.push(`<circle cx="${f1(x0 + (rand() - 0.5) * 3)}" cy="${f1(y)}" r="${f1(0.9 + (g.bottom - y) / 120)}" fill="none" stroke="rgba(255,255,255,.6)" stroke-width=".9"/>`);
    }
  }
  for (let i = 0; i < n; i++) {
    const [x, y] = pointIn(g, rand, level + 6, g.bottom - 6);
    out.push(`<circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(1 + rand() * 2.2)}" fill="rgba(255,255,255,.12)" stroke="rgba(255,255,255,.55)" stroke-width=".9"/>`);
  }
  return out.join('');
}

function creamySwirl(g, level, rand) {
  const out = [];
  for (let i = 0; i < 4; i++) {
    const y = level + 14 + rand() * (g.bottom - level - 30);
    const hw = halfWidth(g, y) - 8;
    if (hw < 10) continue;
    out.push(`<path d="M${f1(200 - hw)} ${f1(y)} q${f1(hw * 0.5)} -10 ${f1(hw)} 0 t${f1(hw)} 0" fill="none" stroke="#fff" stroke-opacity=".12" stroke-width="5" stroke-linecap="round"/>`);
  }
  for (let i = 0; i < 18; i++) {
    const [x, y] = pointIn(g, rand, level + 6, g.bottom - 6);
    out.push(`<circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(0.8 + rand() * 1.3)}" fill="#fff" opacity=".18"/>`);
  }
  return out.join('');
}

function foamTop(level, color, rand, g) {
  const h = 15;
  const dots = Array.from({ length: 40 }, () => {
    const y = level + 2 + rand() * (h - 3);
    const hw = halfWidth(g, y);
    return `<circle cx="${f1(200 + (rand() * 2 - 1) * hw)}" cy="${f1(y)}" r="${f1(0.7 + rand() * 1.4)}" fill="#fff" opacity="${(0.12 + rand() * 0.22).toFixed(2)}"/>`;
  }).join('');
  return `<rect x="0" y="${f1(level - 1)}" width="400" height="${h}" fill="${color}"/>
    <rect x="0" y="${f1(level - 1)}" width="400" height="4" fill="#fff" opacity=".18"/>
    <rect x="0" y="${f1(level + h - 1)}" width="400" height="5" fill="${color}" opacity=".45"/>${dots}`;
}

function creamLayer(g, level, color, rand, id) {
  const h = (g.bottom - level) * 0.32;
  const tendrils = Array.from({ length: 6 }, () => {
    const hw = halfWidth(g, level + h) - 6;
    const x = 200 + (rand() * 2 - 1) * hw;
    const len = 18 + rand() * (g.bottom - level - h) * 0.6;
    return `<path d="M${f1(x)} ${f1(level + h - 4)} c${f1((rand() - 0.5) * 20)} ${f1(len * 0.4)} ${f1((rand() - 0.5) * 30)} ${f1(len * 0.7)} ${f1((rand() - 0.5) * 16)} ${f1(len)}" fill="none" stroke="${color}" stroke-opacity="${(0.28 + rand() * 0.3).toFixed(2)}" stroke-width="${f1(3 + rand() * 6)}" stroke-linecap="round"/>`;
  }).join('');
  return `<rect x="0" y="${f1(level)}" width="400" height="${f1(h + 18)}" fill="url(#${id}cream)"/>${tendrils}`;
}

/* ───────────── Zutaten im Glas ───────────── */

function wheelShape(cx, cy, r, c, rot = 0, segs = 9) {
  const seg = Array.from({ length: segs }, (_, i) => {
    const a0 = (i / segs) * Math.PI * 2 + 0.05;
    const a1 = ((i + 1) / segs) * Math.PI * 2 - 0.05;
    const ri = r * 0.78;
    return `<path d="M${f1(cx + Math.cos(a0) * ri * 0.14)} ${f1(cy + Math.sin(a0) * ri * 0.14)} L${f1(cx + Math.cos(a0) * ri)} ${f1(cy + Math.sin(a0) * ri)} A${f1(ri)} ${f1(ri)} 0 0 1 ${f1(cx + Math.cos(a1) * ri)} ${f1(cy + Math.sin(a1) * ri)} Z" fill="${c.flesh}"/>`;
  }).join('');
  return `<g transform="rotate(${f1(rot)} ${f1(cx)} ${f1(cy)})">
    <circle cx="${f1(cx)}" cy="${f1(cy)}" r="${f1(r)}" fill="${c.peel}"/>
    <circle cx="${f1(cx)}" cy="${f1(cy)}" r="${f1(r * 0.86)}" fill="${c.pith}"/>
    ${seg}
    <circle cx="${f1(cx - r * 0.3)}" cy="${f1(cy - r * 0.35)}" r="${f1(r * 0.22)}" fill="#fff" opacity=".18"/>
  </g>`;
}
const CITRUS = {
  orange: { peel: '#E9781F', pith: '#FFE3BF', flesh: '#FFA03A' },
  grapefruit: { peel: '#E8873F', pith: '#FFE6D4', flesh: '#F2665B' },
  lime: { peel: '#3F8A2E', pith: '#E9F5C8', flesh: '#A6D65B' },
  lemon: { peel: '#E8C326', pith: '#FFF6CF', flesh: '#F8E06A' },
};

function limeWedgeShape(cx, cy, r, rot, opacity = 1) {
  return `<g transform="rotate(${f1(rot)} ${f1(cx)} ${f1(cy)})" opacity="${opacity}">
    <path d="M${f1(cx - r)} ${f1(cy)} A${f1(r)} ${f1(r)} 0 0 0 ${f1(cx + r)} ${f1(cy)} Z" fill="${CITRUS.lime.peel}"/>
    <path d="M${f1(cx - r * 0.84)} ${f1(cy)} A${f1(r * 0.84)} ${f1(r * 0.84)} 0 0 0 ${f1(cx + r * 0.84)} ${f1(cy)} Z" fill="${CITRUS.lime.flesh}"/>
    <path d="M${f1(cx)} ${f1(cy)} l${f1(-r * 0.5)} ${f1(r * 0.6)} M${f1(cx)} ${f1(cy)} l0 ${f1(r * 0.78)} M${f1(cx)} ${f1(cy)} l${f1(r * 0.5)} ${f1(r * 0.6)}" stroke="${CITRUS.lime.pith}" stroke-width="1.2" opacity=".8"/>
  </g>`;
}
function leafShape(x, y, len, rot, fill = '#3F9A4C', vein = '#2A6E35', opacity = 1) {
  const w = len * 0.42;
  return `<g transform="translate(${f1(x)} ${f1(y)}) rotate(${f1(rot)})" opacity="${opacity}">
    <path d="M0 0 C${f1(w)} ${f1(-len * 0.25)} ${f1(w * 0.8)} ${f1(-len * 0.8)} 0 ${f1(-len)} C${f1(-w * 0.8)} ${f1(-len * 0.8)} ${f1(-w)} ${f1(-len * 0.25)} 0 0 Z" fill="${fill}"/>
    <path d="M0 -2 L0 ${f1(-len * 0.9)} M0 ${f1(-len * 0.35)} l${f1(w * 0.45)} ${f1(-len * 0.14)} M0 ${f1(-len * 0.35)} l${f1(-w * 0.45)} ${f1(-len * 0.14)} M0 ${f1(-len * 0.6)} l${f1(w * 0.35)} ${f1(-len * 0.12)} M0 ${f1(-len * 0.6)} l${f1(-w * 0.35)} ${f1(-len * 0.12)}" stroke="${vein}" stroke-width="1" fill="none" opacity=".7"/>
  </g>`;
}

function insideArt(kind, g, level, rand) {
  const lo = level + 10;
  const hi = g.bottom - 8;
  switch (kind) {
    case 'lime-pieces':
      return Array.from({ length: 5 }, () => {
        const [x, y] = pointIn(g, rand, lo + (hi - lo) * 0.35, hi, 14);
        return limeWedgeShape(x, y, 11 + rand() * 4, rand() * 360, 0.92);
      }).join('');
    case 'mint-leaves':
      return Array.from({ length: 9 }, () => {
        const [x, y] = pointIn(g, rand, lo, hi, 10);
        return leafShape(x, y, 12 + rand() * 6, rand() * 360, '#2F7E3B', '#1E5A28', 0.85);
      }).join('');
    case 'passion-seeds':
      return Array.from({ length: 30 }, () => {
        const [x, y] = pointIn(g, rand, lo - 6, hi, 6);
        return `<ellipse cx="${f1(x)}" cy="${f1(y)}" rx="3.6" ry="2.6" fill="#F6C24A" opacity=".55"/><ellipse cx="${f1(x)}" cy="${f1(y)}" rx="1.9" ry="1.4" fill="#1B120B"/>`;
      }).join('');
    case 'cucumber-slices':
      return [0.35, 0.65].map((t) => {
        const y = lo + (hi - lo) * t;
        const x = 200 - halfWidth(g, y) + 16;
        return `<g opacity=".9"><ellipse cx="${f1(x)}" cy="${f1(y)}" rx="7" ry="16" fill="#2F6B37"/><ellipse cx="${f1(x + 1)}" cy="${f1(y)}" rx="5.5" ry="14" fill="#CFEFB8"/><ellipse cx="${f1(x + 1)}" cy="${f1(y)}" rx="2.5" ry="8" fill="#A8DC92"/></g>`;
      }).join('');
    case 'citrus-slice': {
      // Scheibe zwischen Eis und Glaswand – groß und leicht schräg an der Wand
      const y = level + (g.bottom - level) * 0.42;
      const hw = halfWidth(g, y);
      const r = Math.min(34, hw * 0.62);
      return `<g opacity=".95">${wheelShape(200 - hw + r * 0.75, y, r, CITRUS.orange, -12, 10)}</g>`;
    }
    default:
      return '';
  }
}

/* ───────────── Garnituren ───────────── */

function garnishArt(kind, ctx) {
  const { g, level, rand, slot } = ctx;
  const top = g.top;
  const rimR = 200 + halfWidth(g, top);
  const rimL = 200 - halfWidth(g, top);
  const surf = Math.max(level, top + 4);
  switch (kind) {
    case 'orange-wheel':
    case 'grapefruit-wheel':
    case 'lime-wheel': {
      const c = kind === 'lime-wheel' ? CITRUS.lime : kind === 'grapefruit-wheel' ? CITRUS.grapefruit : CITRUS.orange;
      const r = kind === 'lime-wheel' ? 22 : 28;
      const x = slot() === 'left' ? rimL + 4 : rimR - 4;
      return wheelShape(x, top + 4, r, c, 8);
    }
    case 'lime-wedge': {
      const x = slot() === 'left' ? rimL + 6 : rimR - 6;
      return limeWedgeShape(x, top - 2, 22, 200);
    }
    case 'lemon-zest':
    case 'orange-zest': {
      const c = kind === 'lemon-zest' ? CITRUS.lemon : CITRUS.orange;
      const x = slot() === 'left' ? rimL + 10 : rimR - 6;
      // Lange Zeste, über den Rand gehängt und außen am Glas herabgedreht
      const d = `M${x - 26} ${top + 8} C${x - 14} ${top - 14} ${x + 6} ${top - 12} ${x + 8} ${top + 2} C${x + 10} ${top + 16} ${x + 2} ${top + 22} ${x + 10} ${top + 32} C${x + 18} ${top + 42} ${x + 8} ${top + 50} ${x + 14} ${top + 62}`;
      return `<g fill="none" stroke-linecap="round">
        <path d="${d}" stroke="${c.peel}" stroke-width="8"/>
        <path d="${d}" stroke="${c.flesh}" stroke-width="3" opacity=".8" stroke-dasharray="10 8"/>
        <path d="${d}" stroke="#fff" stroke-width="1.2" opacity=".35" transform="translate(-1.5 -1.5)"/>
      </g>`;
    }
    case 'cucumber': {
      const x = slot() === 'left' ? rimL + 4 : rimR - 6;
      return `<g><circle cx="${x}" cy="${top + 4}" r="24" fill="#2F6B37"/><circle cx="${x}" cy="${top + 4}" r="20.5" fill="#D6F2C2"/><circle cx="${x}" cy="${top + 4}" r="11" fill="#A9DB93" opacity=".9"/>${
        Array.from({ length: 7 }, (_, i) => { const a = (i / 7) * Math.PI * 2; return `<ellipse cx="${f1(x + Math.cos(a) * 7)}" cy="${f1(top + 4 + Math.sin(a) * 7)}" rx="1.8" ry="1.1" fill="#F2FBEA" transform="rotate(${f1((a * 180) / Math.PI)} ${f1(x + Math.cos(a) * 7)} ${f1(top + 4 + Math.sin(a) * 7)})"/>`; }).join('')
      }</g>`;
    }
    case 'mint': {
      const cx = 200 - halfWidth(g, top) * 0.25;
      const base = Math.max(top + 14, 30);
      const stem = `<path d="M${cx} ${base + 18} C${cx - 2} ${base} ${cx + 2} ${base - 18} ${cx - 2} ${base - 30}" stroke="#2A6E35" stroke-width="3" fill="none" stroke-linecap="round"/>`;
      const leaves = [[-2, base - 28, -10, 26], [-4, base - 18, -55, 22], [0, base - 18, 50, 22], [-2, base - 6, -75, 20], [0, base - 6, 75, 20], [0, base + 6, -95, 18], [0, base + 6, 95, 17]]
        .map(([dx, y, rot, len], i) => leafShape(cx + dx, y, len, rot, i % 2 ? '#4FA45A' : '#3F9A4C'))
        .join('');
      return `<g>${stem}${leaves}</g>`;
    }
    case 'passion': {
      const cx = 200 + halfWidth(g, top) * 0.2;
      const cy = Math.max(top + 6, surf - 4);
      const seeds = Array.from({ length: 14 }, () => `<ellipse cx="${f1(cx - 17 + rand() * 34)}" cy="${f1(cy - 4 + rand() * 6)}" rx="2.2" ry="1.6" fill="#1B120B"/>`).join('');
      return `<g>
        <path d="M${cx - 28} ${cy} A28 24 0 0 0 ${cx + 28} ${cy} Z" fill="#4B1F3D"/>
        <path d="M${cx - 28} ${cy} A28 24 0 0 0 ${cx - 8} ${cy + 22}" fill="none" stroke="#7A3C63" stroke-width="3" opacity=".7"/>
        <ellipse cx="${cx}" cy="${cy}" rx="28" ry="9" fill="#F2EAD8"/>
        <ellipse cx="${cx}" cy="${cy}" rx="24" ry="7" fill="#F4B63A"/>
        ${seeds}
        <ellipse cx="${cx - 8}" cy="${cy - 2}" rx="6" ry="2" fill="#fff" opacity=".35"/>
      </g>`;
    }
    case 'beans': {
      const y = surf + 4;
      return [-17, 0, 17].map((dx) =>
        `<g transform="translate(${200 + dx} ${y}) rotate(${dx * 2.2})"><ellipse rx="7" ry="5" fill="#2A170C"/><ellipse rx="7" ry="5" fill="none" stroke="#6A4429" stroke-width="1"/><path d="M-5.5 .3 Q0 -2.2 5.5 .3" stroke="#8A5E3B" stroke-width="1.3" fill="none"/><ellipse cx="-2.5" cy="-2.2" rx="2" ry=".9" fill="#fff" opacity=".25"/></g>`).join('');
    }
    case 'pineapple': {
      // Ananasspalte schräg auf den Rand gesteckt: Schale außen, Fruchtfleisch mit Fasern, Blatt dahinter
      const left = slot() === 'left';
      const x = left ? rimL + 6 : rimR - 6;
      const y = top + 12;
      const fibers = Array.from({ length: 5 }, (_, i) => `<path d="M0 0 L${f1(-30 + i * 15)} -40" stroke="#E9B530" stroke-width="1.1" opacity=".6"/>`).join('');
      return `<g transform="translate(${x} ${y}) rotate(${left ? -28 : 28})">
        <path d="M-6 -36 c-5 -12 -2 -22 6 -30 c2 10 0 20 -2 30 Z" fill="#3F8E42"/>
        <path d="M2 -36 c6 -10 15 -16 24 -18 c-4 9 -12 15 -21 19 Z" fill="#4FA45A"/>
        <path d="M0 0 L-34 -40 A52 52 0 0 1 34 -40 Z" fill="#F9D762"/>
        <path d="M0 0 L-20 -24 A31 31 0 0 1 20 -24 Z" fill="#FCE9A0" opacity=".7"/>
        ${fibers}
        <path d="M-34 -40 A52 52 0 0 1 34 -40" fill="none" stroke="#9C6A27" stroke-width="7"/>
        <path d="M-34 -40 A52 52 0 0 1 34 -40" fill="none" stroke="#5E3A17" stroke-width="2.2" stroke-dasharray="4 5"/>
        <path d="M-4 -2 l4 8 l4 -8" fill="#F0C64A"/>
      </g>`;
    }
    case 'cherry': {
      const x = (ctx.has('pineapple') ? rimR - 30 : rimR - 6);
      const y = top - 6;
      return `<g>
        <path d="M${x} ${y - 10} C${x + 2} ${y - 28} ${x + 12} ${y - 38} ${x + 22} ${y - 44}" stroke="#4E7A2E" stroke-width="2.4" fill="none" stroke-linecap="round"/>
        <circle cx="${x}" cy="${y}" r="11" fill="#B3122E"/>
        <circle cx="${x + 2}" cy="${y + 2}" r="9" fill="#D01E3C"/>
        <ellipse cx="${x - 4}" cy="${y - 4}" rx="3.5" ry="2.2" fill="#fff" opacity=".6"/>
      </g>`;
    }
    case 'straw':
      return ''; // wird separat gezeichnet (teils im Glas)
    case 'juniper':
      return [[-14, 0], [2, 3], [14, -1]].map(([dx, dy]) => {
        const x = 200 + dx;
        const y = surf + 2 + dy;
        return `<g><circle cx="${x}" cy="${y}" r="5" fill="#2C2E5A"/><circle cx="${x}" cy="${y}" r="5" fill="#8C93C9" opacity=".35"/><circle cx="${x - 1.5}" cy="${y - 1.8}" r="1.4" fill="#fff" opacity=".5"/></g>`;
      }).join('');
    case 'rosemary': {
      const x = 200 + halfWidth(g, top) * 0.35;
      const y0 = top + 30;
      const needles = Array.from({ length: 14 }, (_, i) => {
        const y = y0 - 8 - i * 4.2;
        const s = i % 2 ? 1 : -1;
        return `<path d="M${f1(x + i * 0.4)} ${f1(y)} l${s * 9} -4" stroke="#3E6B4A" stroke-width="2.4" stroke-linecap="round"/>`;
      }).join('');
      return `<g><path d="M${x} ${y0} L${x + 6} ${y0 - 66}" stroke="#5A4A2E" stroke-width="2.5"/>${needles}</g>`;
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
 * @param {object} opt { bare: true } = ohne Hintergrund · { empty: true } = leeres Glas (Glas-Schritt)
 */
export function drinkArt(r, opt = {}) {
  const id = `a${++uidCounter}`;
  const art = normArt(r.art || {});
  const type = art.glass || r.glass.type;
  const g = GLASSES[type] || GLASSES.highball;
  const rand = rng(hash(r.id || r.name || 'x'));
  const empty = !!opt.empty;
  const level = g.top + (g.bottom - g.top) * (1 - (empty ? 0 : art.fill));
  const color = r.color;
  const accent = r.accent || color;
  const tex = art.texture;
  const has = (k) => art.garnish.includes(k);
  let side = 0;
  const slot = () => (side++ === 0 ? 'right' : 'left');

  // Hintergrund: dunkle Bar mit Lichtern, Tresen und farbigem Schein
  const bokeh = opt.bare ? '' : Array.from({ length: 6 }, () => {
    const x = rand() * 400;
    const y = 20 + rand() * 170;
    return `<circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(10 + rand() * 26)}" fill="url(#${id}bokeh)" opacity="${(0.25 + rand() * 0.45).toFixed(2)}"/>`;
  }).join('');
  const bg = opt.bare ? '' : `
    <rect width="400" height="320" fill="url(#${id}bg)"/>
    ${bokeh}
    <rect width="400" height="320" fill="url(#${id}glow)"/>
    <rect y="284" width="400" height="36" fill="url(#${id}bar)"/>
    <rect y="284" width="400" height="1" fill="#fff" opacity=".07"/>
    <ellipse cx="200" cy="291" rx="110" ry="10" fill="#000" opacity=".45" filter="url(#${id}blur)"/>
    <ellipse cx="200" cy="296" rx="120" ry="14" fill="${color}" opacity=".28" filter="url(#${id}blur)"/>`;

  // Inhalt des Glases
  let liquid = '';
  if (!empty) {
    const opaque = tex === 'creamy' || tex === 'foam';
    liquid += `<rect x="0" y="${f1(level)}" width="400" height="${f1(320 - level)}" fill="url(#${id}liq)" opacity="${opaque ? 1 : 0.9}"/>`;
    liquid += `<rect x="${f1(200 - 4)}" y="${f1(level)}" width="400" height="${f1(320 - level)}" fill="url(#${id}shade)"/>`;
    liquid += art.inside.map((k) => insideArt(k, g, level, rand)).join('');
    if (tex === 'sparkling') liquid += bubbles(g, level, rand);
    if (tex === 'creamy') liquid += creamySwirl(g, level, rand);
    if (tex === 'layered') liquid += creamLayer(g, level, art.layer || '#F4EBDD', rand, id);
    // Eis: bei cremigen Drinks nur oben sichtbar
    if (art.ice === 'crushed') {
      liquid += tex === 'creamy'
        ? crushedIce(g, level, rand, { from: level - 8, to: level + 10, n: 22, mound: 26 })
        : crushedIce(g, level, rand, { mound: art.fill > 0.8 ? 34 : 0 });
    } else if (art.ice === 'cubes') {
      liquid += tex === 'creamy' ? iceCubes(g, level, rand, { from: level, to: level + 30 }) : iceCubes(g, level, rand);
    }
    if (tex === 'foam') liquid += foamTop(level, art.foam || '#E8D9C4', rand, g);
    // Flüssigkeitsspiegel (Meniskus)
    if (tex !== 'foam') liquid += `<ellipse cx="200" cy="${f1(level)}" rx="${f1(halfWidth(g, level))}" ry="3.5" fill="${tex === 'layered' ? '#fff' : accent}" opacity=".35"/>`;
    // Kondenswasser bei kalten Drinks
    if (art.ice !== 'none' || r.glass?.chill) {
      liquid += Array.from({ length: 22 }, () => {
        const [x, y] = pointIn(g, rand, Math.max(level, g.top) + 6, g.bottom - 4, 2);
        const s = 0.9 + rand() * 1.8;
        return `<ellipse cx="${f1(x)}" cy="${f1(y)}" rx="${f1(s)}" ry="${f1(s * 1.3)}" fill="#fff" opacity="${(0.18 + rand() * 0.25).toFixed(2)}"/>`;
      }).join('');
    }
  }

  // Strohhalm: im Glas gebrochen (Lichtbrechung), darüber frei
  let strawIn = '';
  let strawOut = '';
  if (has('straw') && !empty && !opt.bare) {
    const x1 = 200 + halfWidth(g, g.bottom - 30) * 0.35;
    const y1 = g.bottom - 14;
    const x2 = 200 + halfWidth(g, g.top) * 0.55 + 22;
    const y2 = Math.max(4, g.top - 44);
    const straw = (dx, op) => `<path d="M${f1(x1 + dx)} ${y1} L${f1(x2 + dx)} ${y2}" stroke="#1E1B22" stroke-width="7" stroke-linecap="round" opacity="${op}"/><path d="M${f1(x1 + dx - 1.5)} ${y1} L${f1(x2 + dx - 1.5)} ${y2}" stroke="#fff" stroke-width="1.4" opacity="${op * 0.35}"/>`;
    strawIn = straw(3, 0.55);
    strawOut = `<g clip-path="url(#${id}above)">${straw(0, 1)}</g>`;
  }

  const garnish = opt.bare || empty ? '' : art.garnish.map((k) => garnishArt(k, { g, level, rand, slot, has })).join('');
  const stem = g.stem ? `<path d="${g.stem}" stroke="rgba(255,255,255,.16)" stroke-width="9" stroke-linecap="round"/><path d="${g.stem}" stroke="rgba(255,255,255,.62)" stroke-width="3.5" stroke-linecap="round"/>` : '';
  const foot = g.foot ? `<path d="${footPath(g.foot)}" fill="rgba(255,255,255,.1)" stroke="rgba(255,255,255,.6)" stroke-width="2.2"/>` : '';
  const base = g.base ? `<rect x="${g.base[0]}" y="${g.base[2]}" width="${g.base[1] - g.base[0]}" height="${g.base[3] - g.base[2]}" fill="url(#${id}base)"/>` : '';
  const hwTop = halfWidth(g, g.top);
  const rim = `<ellipse cx="200" cy="${g.top}" rx="${f1(hwTop + 1)}" ry="${f1(Math.max(3, hwTop * 0.07))}" fill="none" stroke="rgba(255,255,255,.55)" stroke-width="1.5"/>`;

  return `<svg class="art" viewBox="0 0 400 320" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  <defs>
    <linearGradient id="${id}bg" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#16131A"/><stop offset="1" stop-color="#0B0A0D"/>
    </linearGradient>
    <radialGradient id="${id}bokeh"><stop offset="0" stop-color="${accent}" stop-opacity=".55"/><stop offset=".7" stop-color="${accent}" stop-opacity=".15"/><stop offset="1" stop-color="${accent}" stop-opacity="0"/></radialGradient>
    <radialGradient id="${id}glow" cx="50%" cy="62%" r="60%">
      <stop offset="0" stop-color="${color}" stop-opacity=".45"/>
      <stop offset=".55" stop-color="${color}" stop-opacity=".1"/>
      <stop offset="1" stop-color="${color}" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="${id}bar" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#241E1A"/><stop offset="1" stop-color="#110E0D"/>
    </linearGradient>
    <linearGradient id="${id}liq" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${tex === 'creamy' ? '#fff' : accent}" stop-opacity="${tex === 'creamy' ? '.9' : '.95'}"/>
      <stop offset="${tex === 'creamy' ? '.12' : '.0'}" stop-color="${tex === 'creamy' ? accent : accent}"/>
      <stop offset=".5" stop-color="${color}"/>
      <stop offset="1" stop-color="${color}" stop-opacity="${tex === 'creamy' || tex === 'foam' ? 1 : 0.8}"/>
    </linearGradient>
    <linearGradient id="${id}shade" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#000" stop-opacity="0"/><stop offset=".25" stop-color="#000" stop-opacity=".18"/>
    </linearGradient>
    <linearGradient id="${id}cream" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${art.layer || '#fff'}"/>
      <stop offset=".6" stop-color="${art.layer || '#fff'}" stop-opacity=".95"/>
      <stop offset="1" stop-color="${art.layer || '#fff'}" stop-opacity="0"/>
    </linearGradient>
    <linearGradient id="${id}glass" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#fff" stop-opacity=".18"/>
      <stop offset=".22" stop-color="#fff" stop-opacity=".03"/>
      <stop offset=".78" stop-color="#fff" stop-opacity=".02"/>
      <stop offset="1" stop-color="#fff" stop-opacity=".14"/>
    </linearGradient>
    <linearGradient id="${id}base" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#fff" stop-opacity=".06"/><stop offset="1" stop-color="#fff" stop-opacity=".2"/>
    </linearGradient>
    <clipPath id="${id}clip"><path d="${g.bowl}"/></clipPath>
    <clipPath id="${id}above"><rect x="0" y="0" width="400" height="${g.top + 1}"/></clipPath>
    <filter id="${id}blur" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="8"/></filter>
  </defs>
  ${bg}
  <g transform="translate(20 29) scale(.9)">
  ${foot}${stem}
  <g clip-path="url(#${id}clip)">
    <path d="${g.bowl}" fill="url(#${id}glass)"/>
    ${liquid}
    ${strawIn}
    ${base}
    <rect x="${f1(200 - hwTop + 7)}" y="${g.top + 8}" width="7" height="${f1((g.bottom - g.top) * 0.6)}" rx="3.5" fill="#fff" opacity=".24"/>
    <rect x="${f1(200 + hwTop - 16)}" y="${g.top + 14}" width="3.5" height="${f1((g.bottom - g.top) * 0.3)}" rx="1.75" fill="#fff" opacity=".16"/>
  </g>
  <path d="${g.bowl}" fill="none" stroke="rgba(255,255,255,.09)" stroke-width="7" stroke-linejoin="round"/>
  <path d="${g.bowl}" fill="none" stroke="rgba(255,255,255,.66)" stroke-width="2.2" stroke-linejoin="round"/>
  ${rim}
  ${strawOut}
  ${garnish}
  </g>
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
