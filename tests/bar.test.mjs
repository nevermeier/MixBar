// Unit-Tests: „Was kann ich mixen?“
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { ingKey, allIngredients, missingFor, barSummary, groupOf } from '../js/bar.js';

const data = JSON.parse(await readFile(new URL('../data/recipes.json', import.meta.url), 'utf8'));

test('Schreibweisen werden zusammengefasst, Gruppen passen', () => {
  assert.equal(ingKey({ name: 'Limettensaft' }), 'limette');
  assert.equal(ingKey({ name: ' Weißer Rum ' }), 'weißer rum');
  assert.equal(groupOf('Weißer Rum'), 'Spirituosen');
  assert.equal(groupOf('Gin'), 'Spirituosen');
  assert.equal(groupOf('Ginger Beer'), 'Filler');
  assert.equal(groupOf('Maracujasirup'), 'Säfte, Sirups & Cremes');
  assert.equal(groupOf('Sarti Rosa'), 'Liköre & Aperitifs');
  assert.equal(groupOf('Sahne'), 'Frisches & Kühlschrank');
});

test('Jede Zutat der Rezepte hat eine echte Gruppe (nicht „Sonstiges“)', () => {
  const other = allIngredients(data.recipes).filter((e) => e.group === 'Sonstiges').map((e) => e.name);
  assert.deepEqual(other, []);
});

test('Ohne Auswahl fehlt nichts; mit Auswahl: mixbar, fehlt 1, was freischaltet', () => {
  const wr = data.recipes.find((r) => r.id === 'white-russian');
  assert.deepEqual(missingFor(wr, new Set(), false), []);
  const have = new Set(['wodka', 'kaffeelikör']);
  assert.deepEqual(missingFor(wr, have, true).map((i) => i.name), ['Sahne']);
  const sum = barSummary(data.recipes, have);
  assert.deepEqual(sum.can.map((r) => r.id), []);
  assert.deepEqual(sum.almost.map((r) => r.id).sort(), ['espresso-martini', 'white-russian']);
  assert.equal(sum.unlock.get('sahne'), 1);
  assert.equal(sum.unlock.get('espresso'), 1);
  have.add('sahne');
  assert.deepEqual(barSummary(data.recipes, have).can.map((r) => r.id), ['white-russian']);
});

test('Garnitur und optionale Zutaten zählen nicht', () => {
  const mojito = data.recipes.find((r) => r.id === 'mojito');
  const have = new Set(['weißer rum', 'limette', 'zuckersirup', 'minzblätter', 'soda']);
  assert.deepEqual(missingFor(mojito, have, true), []);
});
