const test = require('node:test');
const assert = require('node:assert/strict');

const { normalizeDashboardQuery, plantsForCompany, companyDisplayName, statusLabel, buildBusinessAnalysis } = require('../src/services/casinoBi.rules');
const { requireAnyPermission, requirePermission } = require('../src/middleware/securityAuthorization');

test('normaliza el filtro de empresa sin aceptar empCod de la pantalla', () => {
  assert.deepEqual(normalizeDashboardQuery({ from: '2019-12-01', to: '2020-03-31', company: '6100', empCod: 99 }), {
    from: '2019-12-01',
    to: '2020-03-31',
    company: 6100
  });
  assert.equal(normalizeDashboardQuery({}).company, 'all');
});

test('rechaza rangos y faenadoras invalidas', () => {
  assert.throws(() => normalizeDashboardQuery({ from: '2020-04-01', to: '2020-03-01' }), (error) => error.code === 'VALIDATION_ERROR');
  assert.throws(() => normalizeDashboardQuery({ company: 'el-milagro' }), (error) => error.code === 'VALIDATION_ERROR');
  assert.throws(() => normalizeDashboardQuery({ company: '2147483648' }), (error) => error.code === 'VALIDATION_ERROR');
});

test('presenta nombres conocidos de faenadoras y conserva otras razones sociales', () => {
  assert.deepEqual(plantsForCompany(1, 'Procesadora de Alimentos del Sur').map((plant) => plant.id), ['rosario']);
  assert.deepEqual(plantsForCompany(6100, 'Faenadora San Vicente').map((plant) => plant.id), ['san-vicente']);
  assert.deepEqual(plantsForCompany(6100, 'Nombre abreviado').map((plant) => plant.id), ['san-vicente']);
  assert.deepEqual(plantsForCompany(6200, 'Faenadora Lo Miranda').map((plant) => plant.id), ['lo-miranda']);
  assert.deepEqual(plantsForCompany(9999, 'Empresa sin homologar'), []);
  assert.equal(companyDisplayName(9999, 'Empresa sin homologar'), 'Empresa sin homologar');
});

test('conserva los estados del flujo de pedidos GeneXus', () => {
  assert.equal(statusLabel(1), 'Enviado al casino');
  assert.equal(statusLabel(3), 'Entregado');
  assert.equal(statusLabel(4), 'Recibido');
  assert.equal(statusLabel(5), 'Anulado');
});

test('autoriza BI con cualquiera de los programas de consulta Casino', () => {
  const middleware = requireAnyPermission([
    { sistema: 55, modulo: 5, programa: 1 },
    { sistema: 55, modulo: 5, programa: 5 }
  ]);
  let continued = false;
  middleware({ auth: { permissions: { programas: [{ SistCod: 55, Modcod: 5, ProgCod: 5 }] } } }, {}, () => { continued = true; });
  assert.equal(continued, true);
});

test('cada dashboard exige su programa del sistema 2', () => {
  for (const code of [1, 2, 3]) {
    const middleware = requirePermission({ sistema: 2, modulo: 1, programa: code });
    let continued = false;
    middleware({ auth: { permissions: { programas: [{ SistCod: 2, Modcod: 1, ProgCod: code }] } } }, {}, () => { continued = true; });
    assert.equal(continued, true);

    let responseStatus;
    const response = { status: (status) => { responseStatus = status; return response; }, json: () => response };
    middleware({ auth: { permissions: { programas: [{ SistCod: 55, Modcod: 1, ProgCod: code }] } } }, response, () => {
      assert.fail('Un programa 55 no concede acceso al dashboard 2');
    });
    assert.equal(responseStatus, 403);
  }
});

test('genera cuatro conclusiones ejecutivas y respuestas fundamentadas sin un modelo externo', () => {
  const analysis = buildBusinessAnalysis({
    kpis: { orders: 10, delivered: 7, pending: 2, cancelled: 1, amount: 100000, fulfillmentRate: 70 },
    companies: [
      { name: 'Faenadora Rosario', amount: 75000 },
      { name: 'Faenadora San Vicente', amount: 25000 }
    ],
    trend: [
      { period: '2026-06', amount: 40000 },
      { period: '2026-07', amount: 50000 }
    ],
    topProducts: [{ name: 'Almuerzo ejecutivo', orders: 6, quantity: 120 }]
  });

  assert.equal(analysis.conclusions.length, 4);
  assert.match(analysis.assistant.answers.fulfillment, /70%/);
  assert.match(analysis.assistant.answers.company, /Rosario/);
  assert.match(analysis.assistant.answers.product, /Almuerzo ejecutivo/);
  assert.match(analysis.assistant.answers.trend, /sube 25%/);
  assert.equal(analysis.assistant.mode, 'grounded-zero-cost');
});
