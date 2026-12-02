const test = require('node:test');
const assert = require('node:assert/strict');
const router = require('../src/Router/casino.routes');

const evaluationRoute = router.stack.find((layer) => layer.route?.path === '/pedidos/:numero/evaluacion');
const authorize = evaluationRoute.route.stack[0].handle;

const requestWith = (sistema, modulo, programa) => ({
  auth: { permissions: { programas: [{ SistCod: sistema, Modcod: modulo, ProgCod: programa }] } }
});

test('el solicitante con panel personal puede llegar a la evaluación de su pedido', () => {
  let passed = false;
  authorize(requestWith(2, 1, 2), {}, () => { passed = true; });
  assert.equal(passed, true);
});

test('el permiso operativo del Casino por sí solo no habilita la evaluación del solicitante', () => {
  let status;
  let passed = false;
  authorize(requestWith(55, 1, 10), {
    status(code) { status = code; return this; },
    json() { return this; }
  }, () => { passed = true; });
  assert.equal(status, 403);
  assert.equal(passed, false);
});
