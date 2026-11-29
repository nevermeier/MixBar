// Abmessen mit den eigenen Messbechern (Jigger), z. B. 1,5 cl und 3 cl.
// Statt jede Zutat einzeln zu runden, wird das ganze Rezept leicht skaliert (Faktor s),
// sodass alle Mengen möglichst gut in die Becher passen – das Verhältnis bleibt gleich,
// der Drink wird dafür mal etwas größer, mal etwas kleiner.

const MAX_PIECES = 8; // so oft darf man pro Zutat höchstens abmessen
const S_MIN = 0.8;
const S_MAX = 1.25;
const SIZE_PENALTY = 0.35; // bevorzugt Faktoren nahe 1 (Drink bleibt etwa gleich groß)

const comboCache = new Map();

/**
 * Alle Mengen, die sich mit den Bechern abmessen lassen (in cl), jeweils mit den wenigsten Abmessungen.
 * @param {number[]} sizes Bechergrößen in cl
 * @returns {{ v: number, parts: [number, number][], pieces: number }[]} parts = [Größe, Anzahl], größte zuerst
 */
export function cupCombos(sizes) {
  const s = [...new Set(sizes.filter((x) => x > 0).map((x) => Math.round(x * 100) / 100))].sort((a, b) => b - a);
  const key = s.join('/');
  if (comboCache.has(key)) return comboCache.get(key);
  const best = new Map();
  const walk = (i, left, parts, v) => {
    if (i === s.length) {
      if (v <= 0) return;
      const k = Math.round(v * 100);
      const pieces = parts.reduce((a, [, c]) => a + c, 0);
      const cur = best.get(k);
      if (!cur || pieces < cur.pieces) best.set(k, { v: k / 100, parts: parts.filter(([, c]) => c > 0), pieces });
      return;
    }
    for (let c = 0; c <= left; c++) walk(i + 1, left - c, [...parts, [s[i], c]], v + c * s[i]);
  };
  if (s.length) walk(0, MAX_PIECES, [], 0);
  const out = [...best.values()].sort((a, b) => a.v - b.v);
  comboCache.set(key, out);
  return out;
}

/** Nächstgelegene abmessbare Menge (bei Gleichstand: weniger Abmessungen). */
export function nearestCombo(target, combos) {
  let best = null;
  for (const c of combos) {
    const d = Math.abs(c.v - target);
    if (!best || d < best.d - 1e-9 || (Math.abs(d - best.d) < 1e-9 && c.pieces < best.c.pieces)) best = { c, d };
  }
  return best?.c || null;
}

/**
 * Bestmöglicher Skalierungsfaktor für ein Rezept.
 * @param {number[]} amounts Mengen in cl (eine pro Zutat)
 * @param {number[]} sizes Bechergrößen in cl
 * @returns {{ s: number, picks: ({ v: number, parts: [number, number][] }|null)[], ratio: number }}
 *   ratio = tatsächliche Gesamtmenge / Rezeptmenge
 */
export function planCups(amounts, sizes) {
  const combos = cupCombos(sizes);
  const total = amounts.reduce((a, b) => a + b, 0);
  if (!combos.length || !amounts.length || total <= 0) return { s: 1, picks: amounts.map(() => null), ratio: 1 };
  const max = combos[combos.length - 1].v;
  let best = null;
  for (let s = S_MIN; s <= S_MAX + 1e-9; s += 0.01) {
    let err = 0;
    const picks = amounts.map((a) => {
      const want = a * s;
      if (want > max * 1.05) return null; // zu viel für die Becher (z. B. Auffüllen) → bleibt in cl
      const c = nearestCombo(want, combos);
      err += Math.abs(c.v - want);
      return c;
    });
    const score = err / (total * s) + SIZE_PENALTY * Math.abs(Math.log(s));
    if (!best || score < best.score - 1e-9) best = { s: Math.round(s * 100) / 100, picks, score };
  }
  const measured = best.picks.reduce((a, p, i) => a + (p ? p.v : amounts[i] * best.s), 0);
  return { s: best.s, picks: best.picks, ratio: measured / total };
}
