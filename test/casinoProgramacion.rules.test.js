const test = require('node:test');
const assert = require('node:assert/strict');
const { normalizeDates } = require('../src/services/casinoProgramacion.rules');
test('programación ordena fechas y elimina duplicados incluida la original', () => {
  assert.deepEqual(normalizeDates('2026-12-08', ['2027-01-03', '2026-12-08', '2027-01-03']), ['2026-12-08', '2027-01-03']);
});
test('programación no impone horizonte de días', () => {
  assert.deepEqual(normalizeDates('2026-12-08', ['2030-12-31']), ['2026-12-08', '2030-12-31']);
});
test('rechaza fechas inválidas y colecciones manipuladas', () => {
  for (const dates of [['2026-02-30'], ['incorrecta'], '2026-12-09', [null]]) assert.throws(() => normalizeDates('2026-12-08', dates));
});
