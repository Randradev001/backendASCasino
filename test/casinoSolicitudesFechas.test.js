const test = require('node:test');
const assert = require('node:assert/strict');
const { normalizeRequestsQuery } = require('../src/services/casinoSolicitudes.rules');
test('rango de solicitudes admite límites abiertos y días iguales', () => {
  assert.equal(normalizeRequestsQuery({ from: '2026-12-06' }).from, '2026-12-06');
  assert.equal(normalizeRequestsQuery({ to: '2026-12-08' }).to, '2026-12-08');
  assert.equal(normalizeRequestsQuery({ from: '2026-12-07', to: '2026-12-07' }).to, '2026-12-07');
});
test('rango de solicitudes rechaza fechas inválidas y rango invertido', () => {
  assert.throws(() => normalizeRequestsQuery({ from: '2026-02-30' }));
  assert.throws(() => normalizeRequestsQuery({ from: '2026-12-08', to: '2026-12-06' }));
});
