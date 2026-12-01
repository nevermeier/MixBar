// „Was kann ich mixen?“ – Zutaten, die zu Hause sind, und was damit geht.
// Reine Logik ohne DOM, damit sie sich direkt testen lässt.

/** Gleiche Zutat, andere Schreibweise → ein Eintrag (Saft kommt aus der Frucht). */
const ALIAS = {
  limettensaft: 'limette',
  'frischer limettensaft': 'limette',
  zitronensaft: 'zitrone',
  'frischer zitronensaft': 'zitrone',
  minze: 'minzblätter',
  'frische minze': 'minzblätter',
  'soda / sprudelwasser': 'soda',
  sprudelwasser: 'soda',
  mineralwasser: 'soda',
};

export const ingKey = (ing) => {
  const k = String(ing?.name ?? ing).trim().toLowerCase();
  return ALIAS[k] || k;
};

/** Zählt für „was kann ich mixen“: keine Garnitur, nichts Optionales. */
export const requiredIngs = (r) => r.ingredients.filter((i) => !i.garnish && !i.optional);

/** Gruppen für die Auswahlliste – erstes passendes Stichwort gewinnt. */
export const GROUPS = [
  ['Spirituosen', /rum|wodka|vodka|gin\b|whisk|bourbon|tequila|mezcal|cognac|brandy|pisco|cachaça|korn|grappa|absinth/i],
  ['Wein & Schaumwein', /prosecco|cava|sekt|champagner|wein|wermut|vermouth|sherry|port/i],
  ['Liköre & Aperitifs', /likör|liqueur|sarti|aperol|campari|amaretto|triple sec|cointreau|bitter|chartreuse|kahl/i],
  ['Säfte, Sirups & Cremes', /saft|sirup|syrup|creme|crème|püree|nektar|grenadine/i],
  ['Filler', /soda|tonic|ginger|cola|limonade|wasser|bier|sprite/i],
  ['Frisches & Kühlschrank', /limette|zitrone|orange|grapefruit|minz|maracuja|ananas|beere|gurke|sahne|milch|ei\b|eiweiß|espresso|kaffee|kokos/i],
];
export const groupOf = (name) => (GROUPS.find(([, re]) => re.test(name)) || ['Sonstiges'])[0];

/** Alle Zutaten der Rezepte, je Schlüssel einmal, mit Gruppe und den Drinks, die sie brauchen. */
export function allIngredients(recipes) {
  const map = new Map();
  for (const r of recipes) {
    for (const i of requiredIngs(r)) {
      const key = ingKey(i);
      const e = map.get(key) || { key, name: i.name, group: groupOf(i.name), drinks: new Set() };
      if (i.name.length < e.name.length) e.name = i.name; // kürzeste Schreibweise anzeigen („Limette“ statt „Limettensaft“)
      e.drinks.add(r.id);
      map.set(key, e);
    }
  }
  const order = [...GROUPS.map(([g]) => g), 'Sonstiges'];
  return [...map.values()].sort((a, b) => order.indexOf(a.group) - order.indexOf(b.group) || a.name.localeCompare(b.name, 'de'));
}

/** Fehlende Pflicht-Zutaten eines Rezepts (ohne Auswahl: nichts fehlt). */
export function missingFor(r, have, active) {
  if (!active) return [];
  const seen = new Set();
  return requiredIngs(r).filter((i) => {
    const k = ingKey(i);
    if (have.has(k) || seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

/**
 * Überblick: was geht, was fast geht, und welche Zutat am meisten freischalten würde.
 * @returns {{ can: object[], almost: object[], unlock: Map<string, number> }}
 *   unlock: Zutat → Anzahl Drinks, denen nur diese eine Zutat fehlt
 */
export function barSummary(recipes, have) {
  const can = [];
  const almost = [];
  const unlock = new Map();
  for (const r of recipes) {
    const miss = missingFor(r, have, true);
    if (!miss.length) can.push(r);
    else if (miss.length === 1) {
      almost.push(r);
      const k = ingKey(miss[0]);
      unlock.set(k, (unlock.get(k) || 0) + 1);
    }
  }
  return { can, almost, unlock };
}
