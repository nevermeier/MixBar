// Prüft die Rezeptdaten auf Konsistenz – fängt Tippfehler beim Hinzufügen neuer Rezepte ab.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const data = JSON.parse(await readFile(new URL('../data/recipes.json', import.meta.url), 'utf8'));
const GLASSES = ['wine', 'copa', 'highball', 'tumbler', 'coupe', 'martini', 'hurricane'];
const GARNISH = ['citrus', 'cucumber', 'mint', 'passion', 'beans', 'pineapple', 'none'];
const ICE = ['cubes', 'crushed', 'none'];
const HEX = /^#[0-9a-f]{6}$/i;

test('IDs sind eindeutig und URL-tauglich', () => {
  const ids = data.recipes.map((r) => r.id);
  assert.equal(new Set(ids).size, ids.length);
  ids.forEach((id) => assert.match(id, /^[a-z0-9-]+$/));
});

test('Pflichtfelder und erlaubte Werte', () => {
  for (const r of data.recipes) {
    const at = `(${r.id})`;
    for (const k of ['name', 'category', 'method', 'ice']) assert.ok(r[k], `${k} fehlt ${at}`);
    assert.match(r.color, HEX, `color ${at}`);
    assert.match(r.accent, HEX, `accent ${at}`);
    assert.ok(GLASSES.includes(r.glass.type), `glass.type ${at}`);
    assert.ok(r.glass.name, `glass.name ${at}`);
    assert.equal(typeof r.glass.chill, 'boolean', `glass.chill ${at}`);
    if (r.art) {
      if (r.art.garnish) assert.ok(GARNISH.includes(r.art.garnish), `art.garnish ${at}`);
      if (r.art.ice) assert.ok(ICE.includes(r.art.ice), `art.ice ${at}`);
      if (r.art.glass) assert.ok(GLASSES.includes(r.art.glass), `art.glass ${at}`);
    }
    assert.ok(r.ingredients.length > 0, `Zutaten ${at}`);
    assert.ok(r.steps.length > 0, `Schritte ${at}`);
    assert.ok(r.garnish?.text, `garnish.text ${at}`);
  }
});

test('Zutaten haben gültige Mengen und Flaschenangaben', () => {
  for (const r of data.recipes) {
    for (const i of r.ingredients) {
      const at = `${i.name} (${r.id})`;
      assert.ok(i.amount > 0, `amount ${at}`);
      if (i.amountMax != null) assert.ok(i.amountMax > i.amount, `amountMax ${at}`);
      assert.equal(typeof i.unit, 'string', `unit ${at}`);
      if (i.bottle) {
        assert.ok(i.bottle.size > 0 && i.bottle.label && i.bottle.labelPlural, `bottle ${at}`);
        assert.ok(i.unit === 'cl' || i.perUnitCl > 0, `bottle braucht cl oder perUnitCl ${at}`);
      }
    }
  }
});

test('Schritt-Platzhalter verweisen auf existierende Zutaten', () => {
  for (const r of data.recipes) {
    for (const s of r.steps) {
      for (const [, n] of s.text.matchAll(/\{\{(\d+)\}\}/g)) {
        assert.ok(r.ingredients[+n], `{{${n}}} in "${s.text}" (${r.id})`);
      }
      if (s.timer != null) assert.ok(Number.isInteger(s.timer) && s.timer > 0, `timer (${r.id})`);
    }
  }
});

test('Variationen zeigen auf ein Basis-Rezept, Tags auf Sammlungen', () => {
  const ids = new Set(data.recipes.map((r) => r.id));
  const cols = new Set((data.collections || []).map((c) => c.id));
  for (const r of data.recipes) {
    if (r.variationOf) {
      assert.ok(ids.has(r.variationOf), `variationOf ${r.id}`);
      assert.notEqual(r.variationOf, r.id);
    }
    (r.tags || []).forEach((t) => assert.ok(cols.has(t), `Tag ${t} (${r.id})`));
  }
});

test('Alle gewünschten Start-Rezepte sind vorhanden', () => {
  const names = data.recipes.map((r) => r.name);
  for (const n of ['Sarti Spritz', 'Gin Tonic', 'Passion Fruit Mojito', 'Mojito', 'Espresso Martini', 'Ube Espresso Martini', 'Ube Colada', 'Ube White Russian']) {
    assert.ok(names.includes(n), n);
  }
});
