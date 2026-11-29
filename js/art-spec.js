// Gemeinsame Werte für die Drink-Illustration – genutzt von art.js, Mixxer und den Datentests.

export const GLASSES = ['wine', 'copa', 'highball', 'tumbler', 'coupe', 'martini', 'hurricane'];
export const ICE = ['cubes', 'crushed', 'none'];

/** Garnituren auf bzw. über dem Glas (mehrere möglich). */
export const GARNISH = [
  'orange-wheel', 'grapefruit-wheel', 'lime-wheel', 'lime-wedge', 'lemon-zest', 'orange-zest',
  'cucumber', 'mint', 'passion', 'beans', 'pineapple', 'cherry', 'straw', 'juniper', 'rosemary',
];
/** Zutaten, die man im Glas sieht. */
export const INSIDE = ['lime-pieces', 'mint-leaves', 'passion-seeds', 'cucumber-slices', 'citrus-slice'];
/** Wie die Flüssigkeit aussieht. */
export const TEXTURES = ['clear', 'sparkling', 'creamy', 'foam', 'layered'];

// Ältere Werte aus recipes.json / gespeicherten Mixxer-Rezepten
const LEGACY = { citrus: 'orange-wheel', none: null };

const list = (v) => (Array.isArray(v) ? v : v == null ? [] : [v]);

/**
 * Bringt die Illustrations-Angaben in ein einheitliches Format (alte Rezepte bleiben gültig).
 * @returns {{ garnish: string[], inside: string[], texture: string, ice: string, fill: number, foam?: string, layer?: string, glass?: string }}
 */
export function normArt(art = {}) {
  const garnish = [...new Set(list(art.garnish).map((g) => (g in LEGACY ? LEGACY[g] : g)).filter((g) => GARNISH.includes(g)))];
  const inside = [...new Set(list(art.inside).filter((x) => INSIDE.includes(x)))];
  let texture = TEXTURES.includes(art.texture) ? art.texture : null;
  if (!texture) texture = art.foam ? 'foam' : art.layer ? 'layered' : art.bubbles ? 'sparkling' : 'clear';
  return {
    ...art,
    garnish,
    inside,
    texture,
    ice: ICE.includes(art.ice) ? art.ice : 'cubes',
    fill: typeof art.fill === 'number' ? Math.min(0.95, Math.max(0.2, art.fill)) : 0.7,
  };
}

/**
 * Welche Garnitur-Zutat im Bild wie aussehen muss (erstes passendes Stichwort gewinnt).
 * Liste = eine der Darstellungen genügt (Garnitur auf dem Glas oder Zutat im Glas).
 */
export const GARNISH_KEYWORDS = [
  [/orangenzeste/i, ['orange-zest']],
  [/zitronenzeste|zitruszeste/i, ['lemon-zest']],
  [/limettenrad/i, ['lime-wheel']],
  [/limettenspalte|limettenschnitz|limettenecke/i, ['lime-wedge']],
  [/orange|grapefruit/i, ['orange-wheel', 'grapefruit-wheel', 'citrus-slice']],
  [/minz/i, ['mint']],
  [/maracuja|passionsfrucht/i, ['passion']],
  [/kaffeebohne/i, ['beans']],
  [/ananas/i, ['pineapple']],
  [/kirsche/i, ['cherry']],
  [/gurke/i, ['cucumber', 'cucumber-slices']],
  [/wacholder/i, ['juniper']],
  [/rosmarin/i, ['rosemary']],
  [/limette/i, ['lime-wheel', 'lime-wedge', 'lime-pieces']],
  [/zitrone/i, ['lemon-zest']],
];

/** Darstellungen, die zu einer Garnitur-Zutat passen – oder null, wenn nichts Konkretes genannt ist. */
export function expectedArt(ingredientName) {
  const hit = GARNISH_KEYWORDS.find(([re]) => re.test(ingredientName));
  return hit ? hit[1] : null;
}
