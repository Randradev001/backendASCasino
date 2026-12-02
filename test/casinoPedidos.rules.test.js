const test = require('node:test');
const assert = require('node:assert/strict');

const {
  normalizeOrderPayload,
  normalizeOrderPdf,
  parseOrderBody,
  MAX_ORDER_PDF_BYTES,
  resolveRequesterRut,
  getMissingRequesterLocationFields,
  buildRequesterLocationError
} = require('../src/services/casinoPedidos.rules');
const { hasPermission } = require('../src/middleware/securityAuthorization');

const validPayload = {
  requesterRut: 12911839,
  casinoId: 1,
  destinationId: 3,
  motiveId: 2,
  deliveryDate: '2026-08-03',
  deliveryTime: '14:30',
  description: 'Reunion operativa',
  lines: [{ productCode: 111, quantity: 5 }],
  empCod: 99,
  price: 1
};

test('normaliza el pedido sin aceptar empresa ni precios desde React', () => {
  assert.deepEqual(normalizeOrderPayload(validPayload), {
    requesterRut: 12911839,
    casinoId: 1,
    destinationId: 3,
    motiveId: 2,
    deliveryDate: '2026-08-03',
    deliveryTime: '14:30',
    deliveryMinutes: 870,
    description: 'Reunion operativa',
    lines: [{ productCode: 111, quantity: 5 }]
  });
});

test('acepta pedidos JSON y multipart, y rechaza un payload multipart inválido', () => {
  assert.deepEqual(parseOrderBody(validPayload), validPayload);
  assert.deepEqual(parseOrderBody({ payload: JSON.stringify(validPayload) }), validPayload);
  assert.throws(() => parseOrderBody({ payload: '{' }), (error) => error.code === 'VALIDATION_ERROR');
});

test('acepta un PDF de hasta 3 MiB y rechaza contenido, tipo o tamaño incorrectos', () => {
  const valid = { originalname: 'respaldo.pdf', mimetype: 'application/pdf', buffer: Buffer.from('%PDF-1.7\ncontenido') };
  assert.equal(normalizeOrderPdf(null), null);
  assert.equal(normalizeOrderPdf(valid).filename, 'respaldo.pdf');
  const exactLimit = Buffer.alloc(MAX_ORDER_PDF_BYTES);
  exactLimit.write('%PDF-');
  assert.equal(normalizeOrderPdf({ ...valid, buffer: exactLimit }).content.length, MAX_ORDER_PDF_BYTES);
  assert.throws(() => normalizeOrderPdf({ ...valid, originalname: 'respaldo.txt' }), (error) => error.code === 'INVALID_ORDER_PDF');
  assert.throws(() => normalizeOrderPdf({ ...valid, mimetype: 'text/plain' }), (error) => error.code === 'INVALID_ORDER_PDF');
  assert.throws(() => normalizeOrderPdf({ ...valid, buffer: Buffer.from('archivo falso') }), (error) => error.code === 'INVALID_ORDER_PDF');
  assert.throws(() => normalizeOrderPdf({ ...valid, buffer: Buffer.alloc(MAX_ORDER_PDF_BYTES + 1) }), (error) => error.code === 'INVALID_ORDER_PDF');
});

test('permite cantidades digitadas grandes dentro del smallint GeneXus', () => {
  const result = normalizeOrderPayload({ ...validPayload, lines: [{ productCode: 111, quantity: '1250' }] });
  assert.equal(result.lines[0].quantity, 1250);
});

test('rechaza productos repetidos, cantidad cero y fecha u hora invalidas', () => {
  assert.throws(
    () => normalizeOrderPayload({ ...validPayload, lines: [{ productCode: 111, quantity: 1 }, { productCode: 111, quantity: 2 }] }),
    (error) => error.code === 'VALIDATION_ERROR'
  );
  assert.throws(
    () => normalizeOrderPayload({ ...validPayload, lines: [{ productCode: 111, quantity: 0 }] }),
    (error) => error.code === 'VALIDATION_ERROR'
  );
  assert.throws(() => normalizeOrderPayload({ ...validPayload, deliveryDate: '2026-02-30' }), /fecha/);
  assert.throws(() => normalizeOrderPayload({ ...validPayload, deliveryTime: '25:10' }), /hora/);
});

test('el solicitante normal queda fijado por la sesion', () => {
  assert.equal(resolveRequesterRut({ authenticatedRut: 6563483, requestedRut: null, canManageOthers: false }), 6563483);
  assert.throws(
    () => resolveRequesterRut({ authenticatedRut: 6563483, requestedRut: 12911839, canManageOthers: false }),
    (error) => error.status === 403 && error.code === 'REQUESTER_FORBIDDEN'
  );
});

test('55/1/90 puede elegir a otra persona de la empresa', () => {
  assert.equal(resolveRequesterRut({ authenticatedRut: 14332241, requestedRut: 12911839, canManageOthers: true }), 12911839);
});

test('55/1/91 habilita tipos de producto restringidos sin reemplazar 55/1/1', () => {
  const permissions = { programas: [{ SistCod: 55, Modcod: 1, ProgCod: 91 }] };
  assert.equal(hasPermission(permissions, { sistema: 55, modulo: 1, programa: 91 }), true);
  assert.equal(hasPermission(permissions, { sistema: 55, modulo: 1, programa: 1 }), false);
  assert.equal(hasPermission({ programas: [] }, { sistema: 55, modulo: 1, programa: 91 }), false);
});

test('informa exactamente los datos organizacionales que faltan en la ficha', () => {
  const location = { divisionId: 'D053', subdivisionId: '', costCenterId: '' };
  assert.deepEqual(getMissingRequesterLocationFields(location), [
    { key: 'subdivision', label: 'Subdivisión' },
    { key: 'costCenter', label: 'Centro de costo' }
  ]);

  const error = buildRequesterLocationError({ name: 'Persona de prueba', location });
  assert.match(error.message, /subdivisión y centro de costo/);
  assert.match(error.message, /Seleccione otro solicitante/);
});
