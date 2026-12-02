const test = require('node:test');
const assert = require('node:assert/strict');

const connectorPath = require.resolve('../src/conectorMysql/conectorSqlServer');
const servicePath = require.resolve('../src/services/casinoHistorial.service');
const originalConnector = require.cache[connectorPath];
const originalService = require.cache[servicePath];

const calls = [];
const pool = {
  request() {
    const params = {};
    return {
      input(name, _type, value) { params[name] = value; return this; },
      async query(statement) {
        calls.push({ statement, params });
        if (statement.includes('SELECT TOP (1) U.UsuRut')) return { recordset: [{ UsuRut: 12345678 }] };
        if (statement.includes('WITH FilteredLines')) {
          return { recordsets: [[{ Orders: 0 }], [], [], [], [{ Total: 0 }], []] };
        }
        if (statement.includes('SELECT C.CASICod')) return { recordsets: [[], [], [], [], []] };
        return { recordsets: [[], []] };
      }
    };
  }
};
const sql = { Int: 'int', Date: 'date', SmallInt: 'smallint', Decimal: () => 'decimal', VarChar: () => 'varchar' };
require.cache[connectorPath] = { id: connectorPath, filename: connectorPath, loaded: true, exports: { getPool: async () => pool, sql } };
delete require.cache[servicePath];
const { getHistory, getOrderDetail } = require(servicePath);
if (originalConnector) require.cache[connectorPath] = originalConnector;
else delete require.cache[connectorPath];
if (originalService) require.cache[servicePath] = originalService;
else delete require.cache[servicePath];

const context = { empCod: 6100, login: 'TESTUSER' };

test('sin 55/1/90 restringe indicadores, lista y catálogos al RUT de sesión', async () => {
  calls.length = 0;
  const result = await getHistory({}, { ...context, fullAccess: false });
  const history = calls.find(({ statement }) => statement.includes('WITH FilteredLines'));
  const catalogs = calls.find(({ statement }) => statement.includes('SELECT C.CASICod'));
  assert.equal(result.metadata.scope, 'own');
  assert.match(history.statement, /P\.GECODEMP=@empCod AND P\.PedRutSolicita=@rut/);
  assert.equal(history.params.rut, 12345678);
  assert.equal(catalogs.params.rut, 12345678);
  assert.equal((catalogs.statement.match(/P\.PedRutSolicita=@rut/g) || []).length, 5);
});

test('55/1/90 conserva el historial completo de la empresa', async () => {
  calls.length = 0;
  const result = await getHistory({}, { ...context, fullAccess: true });
  const history = calls.find(({ statement }) => statement.includes('WITH FilteredLines'));
  assert.equal(result.metadata.scope, 'all');
  assert.doesNotMatch(history.statement, /P\.PedRutSolicita=@rut/);
  assert.equal(calls.some(({ statement }) => statement.includes('SELECT TOP (1) U.UsuRut')), false);
});

test('el detalle personal exige el mismo RUT en cabecera y líneas', async () => {
  calls.length = 0;
  await assert.rejects(getOrderDetail(25, { ...context, fullAccess: false }), (error) => error.status === 404);
  const detail = calls.find(({ statement }) => statement.includes('SELECT P.PEDNumero,P.PEDDescripcion'));
  assert.match(detail.statement, /P\.PEDNumero=@orderNumber AND P\.PedRutSolicita=@rut/);
  assert.match(detail.statement, /P\.PEDNumero=D\.PEDNumero AND P\.PedRutSolicita=@rut/);
  assert.equal(detail.params.rut, 12345678);
});
