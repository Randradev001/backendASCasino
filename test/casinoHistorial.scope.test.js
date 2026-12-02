const test = require('node:test');
const assert = require('node:assert/strict');

const connectorPath = require.resolve('../src/conectorMysql/conectorSqlServer');
const servicePath = require.resolve('../src/services/casinoHistorial.service');
const originalConnector = require.cache[connectorPath];
const originalService = require.cache[servicePath];

const calls = [];
let alertRow = null;
let existingAlert = false;
let historyOrderRow = null;
let receivedRow = null;
let existingReceivedStatus = null;
const pool = {
  request() {
    const params = {};
    return {
      input(name, _type, value) { params[name] = value; return this; },
      async query(statement) {
        calls.push({ statement, params });
        if (statement.includes('SELECT TOP (1) U.UsuRut')) return { recordset: [{ UsuRut: 12345678 }] };
        if (statement.includes('UPDATE SSP06OPPedidosPlanta SET PEDAlerta')) return { recordset: alertRow ? [alertRow] : [] };
        if (statement.includes('UPDATE SSP06OPPedidosPlanta SET PedEstadoIngreso=4')) return { recordset: receivedRow ? [receivedRow] : [] };
        if (statement.includes('SELECT PedEstadoIngreso FROM SSP06OPPedidosPlanta')) return { recordset: existingReceivedStatus === null ? [] : [{ PedEstadoIngreso: existingReceivedStatus }] };
        if (statement.includes('SELECT PEDAlerta FROM SSP06OPPedidosPlanta')) return { recordset: existingAlert ? [{ PEDAlerta: 1 }] : [] };
        if (statement.includes('WITH FilteredLines')) {
          return { recordsets: [[{ Orders: 0 }], [], [], [], [{ Total: historyOrderRow ? 1 : 0 }], historyOrderRow ? [historyOrderRow] : []] };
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
const { getHistory, getOrderDetail, createOrderAlert, markOrderReceived } = require(servicePath);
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
  assert.match(history.statement, /PedEstadoIngreso IN \(3,4\) THEN PEDNumero END\) Delivered/);
  assert.equal(result.catalogs.statuses.some((item) => item.id === 4 && item.name === 'Recibido'), true);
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
  assert.match(detail.statement, /P\.PEDLogAlerta/);
  assert.match(detail.statement, /P\.PEDNumero=D\.PEDNumero AND P\.PedRutSolicita=@rut/);
  assert.equal(detail.params.rut, 12345678);
});

test('la alerta se activa solo en un pedido del alcance personal y guarda la glosa', async () => {
  calls.length = 0;
  alertRow = { PEDNumero: 25, PEDAlerta: 1, PEDComenAlert: 'Entrega urgente' };
  const result = await createOrderAlert(25, { comment: '  Entrega urgente  ' }, { ...context, fullAccess: false });
  const update = calls.find(({ statement }) => statement.includes('UPDATE SSP06OPPedidosPlanta SET PEDAlerta'));
  assert.deepEqual(result, { number: 25, alert: true, alertStatus: 1, alertComment: 'Entrega urgente' });
  assert.match(update.statement, /GECODEMP=@empCod AND PEDNumero=@orderNumber AND COALESCE\(PEDAlerta,0\)=0/);
  assert.match(update.statement, /AND PedRutSolicita=@rut/);
  assert.equal(update.params.rut, 12345678);
  assert.equal(update.params.comment, 'Entrega urgente');
  alertRow = null;
});

test('55/1/90 puede activar alertas de la empresa sin filtro de RUT', async () => {
  calls.length = 0;
  alertRow = { PEDNumero: 25, PEDAlerta: 1, PEDComenAlert: 'Revisar pedido' };
  await createOrderAlert(25, { comment: 'Revisar pedido' }, { ...context, fullAccess: true });
  const update = calls.find(({ statement }) => statement.includes('UPDATE SSP06OPPedidosPlanta SET PEDAlerta'));
  assert.doesNotMatch(update.statement, /PedRutSolicita=@rut/);
  assert.equal(update.params.rut, undefined);
  alertRow = null;
});

test('rechaza una glosa vacía o mayor al tamaño de PEDComenAlert', async () => {
  await assert.rejects(createOrderAlert(25, { comment: '  ' }, context), (error) => error.status === 400);
  await assert.rejects(createOrderAlert(25, { comment: 'a'.repeat(101) }, context), (error) => error.status === 400);
});

test('un pedido fuera del alcance responde 404 y una alerta existente responde 409', async () => {
  alertRow = null;
  existingAlert = false;
  await assert.rejects(createOrderAlert(25, { comment: 'Revisar' }, { ...context, fullAccess: false }), (error) => error.status === 404);
  existingAlert = true;
  await assert.rejects(createOrderAlert(25, { comment: 'Revisar' }, { ...context, fullAccess: false }), (error) => error.status === 409);
  existingAlert = false;
});

test('una alerta vista conserva la glosa y no se presenta como alerta nueva', async () => {
  const seenAt = new Date('2026-12-02T15:30:00Z');
  historyOrderRow = { PEDNumero: 25, Alert: 2, AlertComment: 'Revisar entrega', AlertSeenAt: seenAt };
  const result = await getHistory({}, { ...context, fullAccess: true });
  const history = calls.find(({ statement }) => statement.includes('WITH FilteredLines'));
  assert.match(history.statement, /MAX\(F\.PEDLogAlerta\) AlertSeenAt/);
  assert.deepEqual(
    { alert: result.orders[0].alert, status: result.orders[0].alertStatus, comment: result.orders[0].alertComment, seenAt: result.orders[0].alertSeenAt },
    { alert: true, status: 2, comment: 'Revisar entrega', seenAt }
  );
  historyOrderRow = null;
});

test('marca como recibido solo un pedido entregado del alcance personal', async () => {
  calls.length = 0;
  receivedRow = { PEDNumero: 25 };
  const result = await markOrderReceived(25, { ...context, fullAccess: false });
  const update = calls.find(({ statement }) => statement.includes('UPDATE SSP06OPPedidosPlanta SET PedEstadoIngreso=4'));
  assert.deepEqual(result, { number: 25, status: 4, statusLabel: 'Recibido' });
  assert.match(update.statement, /GECODEMP=@empCod AND PEDNumero=@orderNumber AND PedEstadoIngreso=3/);
  assert.match(update.statement, /AND PedRutSolicita=@rut/);
  assert.equal(update.params.rut, 12345678);
  receivedRow = null;
});

test('la vista completa de la empresa conserva su alcance al confirmar recepción', async () => {
  calls.length = 0;
  receivedRow = { PEDNumero: 25 };
  await markOrderReceived(25, { ...context, fullAccess: true });
  const update = calls.find(({ statement }) => statement.includes('UPDATE SSP06OPPedidosPlanta SET PedEstadoIngreso=4'));
  assert.doesNotMatch(update.statement, /PedRutSolicita=@rut/);
  receivedRow = null;
});

test('rechaza pedido ajeno y transición distinta de entregado a recibido', async () => {
  receivedRow = null;
  existingReceivedStatus = null;
  await assert.rejects(markOrderReceived(25, { ...context, fullAccess: false }), (error) => error.status === 404);
  existingReceivedStatus = 4;
  await assert.rejects(markOrderReceived(25, { ...context, fullAccess: false }), (error) => error.status === 409);
  existingReceivedStatus = null;
});
