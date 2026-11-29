// Unit-Tests: Abmessen mit eigenen Messbechern (Cups).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cupCombos, nearestCombo, planCups } from '../js/cups.js';

test('Kombinationen aus 1,5 cl und 3 cl: wenigste Abmessungen zuerst', () => {
  const c = cupCombos([1.5, 3]);
  const by = (v) => c.find((x) => x.v === v);
  assert.deepEqual(by(4.5).parts, [[3, 1], [1.5, 1]]);
  assert.deepEqual(by(6).parts, [[3, 2]]);
  assert.deepEqual(by(1.5).parts, [[1.5, 1]]);
  assert.equal(nearestCombo(5, c).v, 4.5);
  assert.equal(nearestCombo(5.3, c).v, 6);
});

test('Passt das Rezept genau, bleibt alles gleich', () => {
  const p = planCups([6, 9], [1.5, 3]);
  assert.equal(p.s, 1);
  assert.equal(p.ratio, 1);
  assert.deepEqual(p.picks.map((x) => x.parts), [[[3, 2]], [[3, 3]]]);
});

test('Sonst wird das ganze Rezept skaliert – Verhältnis bleibt (fast) gleich', () => {
  const amounts = [5, 2, 3]; // White Russian
  const p = planCups(amounts, [1.5, 3]);
  assert.ok(p.s >= 0.8 && p.s <= 1.25, `s=${p.s}`);
  const got = p.picks.map((x) => x.v);
  const share = (arr) => arr.map((v) => v / arr.reduce((a, b) => a + b, 0));
  share(got).forEach((v, i) => assert.ok(Math.abs(v - share(amounts)[i]) < 0.06, `Anteil ${i}: ${v} vs ${share(amounts)[i]}`));
  // Ohne Skalierung (jede Zutat einzeln runden) wäre es schlechter oder gleich
  const naive = amounts.map((a) => nearestCombo(a, cupCombos([1.5, 3])).v);
  const err = (arr, s) => arr.reduce((e, v, i) => e + Math.abs(v - amounts[i] * s), 0);
  assert.ok(err(got, p.s) <= err(naive, 1) + 1e-9);
});

test('Andere Becher (2 und 4 cl), zu große Mengen bleiben in cl', () => {
  const p = planCups([4, 2, 40], [2, 4]);
  assert.deepEqual(p.picks[0].parts, [[4, 1]]);
  assert.deepEqual(p.picks[1].parts, [[2, 1]]);
  assert.equal(p.picks[2], null);
  assert.deepEqual(planCups([], [1.5, 3]).picks, []);
  assert.equal(planCups([3], []).picks[0], null);
});
