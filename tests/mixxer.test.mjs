// Unit-Tests für die Rezeptprüfung von Mixxer (ohne Browser, ohne API).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeRecipe, slugify, RECIPE_TOOL, OZ_CL, chatPrompt, extractRecipeJson } from '../js/mixxer.js';
import { NEGRONI } from './fixtures.mjs';


test('1 oz = 3 cl (½ oz = 1,5 cl)', () => assert.equal(OZ_CL, 3));

test('gültiges Rezept wird übernommen, oz in cl umgerechnet, Flaschen gesetzt', () => {
  const { recipe, errors } = normalizeRecipe(NEGRONI, { existingIds: ['mojito'] });
  assert.deepEqual(errors, []);
  assert.equal(recipe.id, 'negroni');
  assert.equal(recipe.custom, true);
  assert.deepEqual([recipe.ingredients[0].amount, recipe.ingredients[0].unit], [3, 'cl']);
  assert.deepEqual(recipe.ingredients[1].bottle, { size: 70, label: 'Flasche', labelPlural: 'Flaschen' });
  assert.equal(recipe.ingredients[3].garnish, true);
  assert.equal(recipe.ingredients[3].bottle, undefined);
  assert.equal(recipe.steps[1].timer, 25);
  assert.equal(recipe.steps[0].timer, undefined);
  assert.equal(recipe.art.foam, undefined);
  assert.deepEqual(recipe.art.garnish, ['orange-zest']);
  assert.equal(recipe.art.texture, 'clear');
});

test('IDs bleiben eindeutig', () => {
  assert.equal(normalizeRecipe(NEGRONI, { existingIds: ['negroni'] }).recipe.id, 'negroni-2');
  assert.equal(normalizeRecipe(NEGRONI, { existingIds: ['negroni', 'negroni-2'] }).recipe.id, 'negroni-3');
  assert.equal(slugify('Piña Colada Spéciale'), 'pina-colada-speciale');
  assert.equal(slugify('Großer Grüner'), 'grosser-gruener');
});

test('Platzhalter ohne Zutat, leere Listen und fehlender Name werden abgelehnt', () => {
  const bad = { ...NEGRONI, steps: [{ title: 'x', text: '{{9}} rein.', timer: null }] };
  assert.match(normalizeRecipe(bad).errors.join(), /\{\{9\}\}/);
  assert.equal(normalizeRecipe({ ...NEGRONI, ingredients: [] }).recipe, null);
  assert.equal(normalizeRecipe({ ...NEGRONI, name: '  ' }).recipe, null);
  assert.equal(normalizeRecipe(null).recipe, null);
});

test('ungültige Werte fallen auf sichere Standards zurück', () => {
  const { recipe } = normalizeRecipe({
    ...NEGRONI, color: 'rot', variationOf: 'gibts-nicht',
    glass: { type: 'eimer', name: '', chill: 'ja', chillNote: '' },
    art: { garnish: ['feuerwerk', 'mint'], inside: ['lava'], texture: 'glitzer', ice: 'lava', fill: 7, foam: 'weiß', layer: null },
  }, { existingIds: ['mojito'] });
  assert.match(recipe.color, /^#[0-9A-F]{6}$/i);
  assert.equal(recipe.variationOf, null);
  assert.equal(recipe.glass.type, 'tumbler');
  assert.equal(recipe.glass.chill, false);
  assert.deepEqual(recipe.art.garnish, ['mint']);
  assert.deepEqual(recipe.art.inside, []);
  assert.equal(recipe.art.texture, 'clear');
  assert.equal(recipe.art.ice, 'cubes');
  assert.equal(recipe.art.fill, 0.95);
});

test('Werkzeug-Schema ist strikt (additionalProperties false, alle Felder required)', () => {
  const walk = (s, path) => {
    if (s.type === 'object') {
      assert.equal(s.additionalProperties, false, path);
      assert.deepEqual([...s.required].sort(), Object.keys(s.properties).sort(), path);
      Object.entries(s.properties).forEach(([k, v]) => walk(v, `${path}.${k}`));
    }
    if (s.type === 'array') walk(s.items, `${path}[]`);
  };
  assert.equal(RECIPE_TOOL.strict, true);
  walk(RECIPE_TOOL.input_schema, 'input');
});

test('Claude-App-Weg: Anfrage enthält Wunsch, Schema und Regeln; Antwort wird erkannt', () => {
  const p = chatPrompt('Whiskey Sour', [{ id: 'mojito', name: 'Mojito', category: 'Highball' }]);
  assert.match(p, /Whiskey Sour/);
  assert.match(p, /"additionalProperties":false/);
  assert.match(p, /1 oz = 3 cl/);
  assert.match(p, /mojito \(Mojito\)/);
  assert.equal(extractRecipeJson('Klar!\n```json\n{"name":"X"}\n```').data.name, 'X');
  assert.equal(extractRecipeJson('{"name":"Y"}').data.name, 'Y');
  assert.equal(extractRecipeJson('{"type":"tool_use","input":{"name":"Z"}}').data.name, 'Z');
  assert.match(extractRecipeJson('nur Text').error, /Keine Antwort/);
  assert.match(extractRecipeJson('{ kaputt').error, /fehlerhaft/);
});
