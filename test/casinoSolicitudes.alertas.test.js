const test = require('node:test');
const assert = require('node:assert/strict');

const connectorPath = require.resolve('../src/conectorMysql/conectorSqlServer');
const servicePath = require.resolve('../src/services/casinoSolicitudes.service');
const originalConnector = require.cache[connectorPath];
const originalService = require.cache[servicePath];
const calls = [];
let seenRow = null;
let existingAlert = false;
let pdfRow = null;
let orderRow = { PEDNumero: 25, PedEstadoIngreso: 3, PEDAlerta: 1, PEDComenAlert: '  Revisar entrega  ' };
const pool = {
  request() {
    const params = {};
    return {
      input(name, _type, value) { params[name] = value; return this; },
      async query(statement) {
        calls.push({ statement, params });
        if (statement.includes('SELECT TOP (1) C.CASICod')) return { recordset: [{ CASICod: 7, CASINom: 'Casino', UsuRut: 12345678 }] };
        if (statement.includes('SET PEDAlerta=2,PEDLogAlerta=GETDATE()')) return { recordset: seenRow ? [seenRow] : [] };
        if (statement.includes('SELECT PEDAlerta FROM SSP06OPPedidosPlanta')) return { recordset: existingAlert ? [{ PEDAlerta: 2 }] : [] };
        if (statement.includes('SELECT PEDArchivoPDF,PEDArchivoNombre')) return { recordset: pdfRow ? [pdfRow] : [] };
        return {
          recordsets: [
            [{ Total: 1, Pending: 0 }],
            [orderRow],
            [{ ServerNow: new Date('2026-12-02T12:00:00Z') }]
          ]
        };
      }
    };
  }
};
const sql = { Int: 'int', SmallInt: 'smallint', Decimal: () => 'decimal', VarChar: () => 'varchar', Transaction: class {} };
require.cache[connectorPath] = { id: connectorPath, filename: connectorPath, loaded: true, exports: { getPool: async () => pool, sql } };
delete require.cache[servicePath];
const { getRequests, getRequestPdf, markAlertSeen } = require(servicePath);
if (originalConnector) require.cache[connectorPath] = originalConnector;
else delete require.cache[connectorPath];
if (originalService) require.cache[servicePath] = originalService;
else delete require.cache[servicePath];

const context = { empCod: 6100, login: 'TESTUSER' };

test('acciones pendientes incluye estados 1 y 2 más alertas de cualquier estado del Casino', async () => {
  calls.length = 0;
  const result = await getRequests({ status: 'active' }, context);
  const list = calls.find(({ statement }) => statement.includes('WITH Orders AS'));
  assert.match(list.statement, /P\.GECODEMP=@empCod AND P\.CASICod=@casinoId/);
  assert.match(list.statement, /\(P\.PedEstadoIngreso IN \(1,2\) OR COALESCE\(P\.PEDAlerta,0\)=1\)/);
  assert.doesNotMatch(list.statement, /AND P\.PedEstadoIngreso<>0/);
  assert.equal(list.params.casinoId, 7);
  assert.deepEqual({ alert: result.orders[0].alert, comment: result.orders[0].alertComment }, { alert: true, comment: 'Revisar entrega' });
});

test('el filtro Todos conserva la exclusión de borradores sin alerta', async () => {
  calls.length = 0;
  await getRequests({ status: 'all' }, context);
  const list = calls.find(({ statement }) => statement.includes('WITH Orders AS'));
  assert.match(list.statement, /P\.PedEstadoIngreso<>0/);
  assert.doesNotMatch(list.statement, /PedEstadoIngreso IN \(1,2\) OR COALESCE/);
});

test('Entregado y Todos entregan la glosa y la fecha de una alerta vista', async () => {
  const seenAt = new Date('2026-12-02T15:30:00Z');
  orderRow = { PEDNumero: 25, PedEstadoIngreso: 3, PEDAlerta: 2, PEDComenAlert: 'Revisar entrega', PEDLogAlerta: seenAt };
  for (const status of ['3', 'all']) {
    calls.length = 0;
    const result = await getRequests({ status }, context);
    const list = calls.find(({ statement }) => statement.includes('WITH Orders AS'));
    assert.match(list.statement, /MAX\(P\.PEDLogAlerta\) PEDLogAlerta/);
    if (status === '3') assert.equal(list.params.status, 3);
    else assert.match(list.statement, /P\.PedEstadoIngreso<>0/);
    assert.deepEqual(
      { status: result.orders[0].alertStatus, comment: result.orders[0].alertComment, seenAt: result.orders[0].alertSeenAt },
      { status: 2, comment: 'Revisar entrega', seenAt }
    );
  }
  orderRow = { PEDNumero: 25, PedEstadoIngreso: 3, PEDAlerta: 1, PEDComenAlert: '  Revisar entrega  ' };
});

test('marca como vista solo una alerta activa del Casino de sesión y registra la hora del servidor', async () => {
  calls.length = 0;
  const seenAt = new Date('2026-12-02T15:30:00Z');
  seenRow = { PEDNumero: 25, PEDLogAlerta: seenAt };
  const result = await markAlertSeen(25, context);
  const update = calls.find(({ statement }) => statement.includes('SET PEDAlerta=2,PEDLogAlerta=GETDATE()'));
  assert.deepEqual(result, { number: 25, alert: false, alertStatus: 2, alertSeenAt: seenAt });
  assert.match(update.statement, /GECODEMP=@empCod AND CASICod=@casinoId AND PEDNumero=@orderNumber AND PEDAlerta=1/);
  assert.equal(update.params.empCod, 6100);
  assert.equal(update.params.casinoId, 7);
  assert.equal(update.params.orderNumber, 25);
  seenRow = null;
});

test('pedido ajeno responde 404 y alerta ya vista responde 409', async () => {
  seenRow = null;
  existingAlert = false;
  await assert.rejects(markAlertSeen(25, context), (error) => error.status === 404);
  existingAlert = true;
  await assert.rejects(markAlertSeen(25, context), (error) => error.status === 409);
  existingAlert = false;
});

test('descarga el PDF solo del Casino de sesión y nunca de un borrador', async () => {
  calls.length = 0;
  const content = Buffer.from('%PDF-1.7');
  pdfRow = { PEDArchivoPDF: content, PEDArchivoNombre: 'respaldo.pdf' };
  assert.deepEqual(await getRequestPdf(25, context), { content, filename: 'respaldo.pdf' });
  const download = calls.find(({ statement }) => statement.includes('SELECT PEDArchivoPDF,PEDArchivoNombre'));
  assert.match(download.statement, /GECODEMP=@empCod AND CASICod=@casinoId AND PEDNumero=@orderNumber/);
  assert.match(download.statement, /PedEstadoIngreso<>0/);
  assert.equal(download.params.empCod, 6100);
  assert.equal(download.params.casinoId, 7);
  pdfRow = null;
  await assert.rejects(getRequestPdf(25, context), (error) => error.status === 404 && error.code === 'ORDER_NOT_FOUND');
  pdfRow = { PEDArchivoPDF: null, PEDArchivoNombre: null };
  await assert.rejects(getRequestPdf(25, context), (error) => error.status === 404 && error.code === 'ORDER_PDF_NOT_FOUND');
  pdfRow = null;
});
