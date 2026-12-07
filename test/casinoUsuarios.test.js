const test = require('node:test');
const assert = require('node:assert/strict');

const connectorPath = require.resolve('../src/conectorMysql/conectorSqlServer');
const servicePath = require.resolve('../src/services/casinoMaestros.service');
const previousConnector = require.cache[connectorPath];
const previousService = require.cache[servicePath];
const writes = [];
let eligible = [];
let rolledBack = false;

class FakeTransaction {
  async begin() {}
  async commit() {}
  async rollback() { rolledBack = true; }
}
class FakeRequest {
  constructor() { this.params = {}; }
  input(name, _type, value) { this.params[name] = value; return this; }
  async query(statement) {
    if (statement.includes('SELECT RTRIM(E.UsuLogin) login')) {
      return { recordsets: [[{ CASICod: 7 }], eligible] };
    }
    if (statement.startsWith('DELETE FROM SSP06MACasinoUsuario')) {
      writes.push({ type: 'delete', params: this.params });
      return { rowsAffected: [1] };
    }
    if (statement.startsWith('INSERT SSP06MACasinoUsuario')) {
      writes.push({ type: 'insert', params: this.params });
      return { rowsAffected: [1] };
    }
    throw new Error(`Consulta inesperada: ${statement}`);
  }
}
const sql = {
  Int: 'int', Bit: 'bit', SmallInt: 'smallint', Char: () => 'char', VarChar: () => 'varchar',
  Decimal: () => 'decimal', Transaction: FakeTransaction, Request: FakeRequest,
  ISOLATION_LEVEL: { SERIALIZABLE: 'serializable' }
};
require.cache[connectorPath] = { id: connectorPath, filename: connectorPath, loaded: true, exports: { getPool: async () => ({}), sql } };
delete require.cache[servicePath];
const { setCasinoUsers } = require(servicePath);
if (previousConnector) require.cache[connectorPath] = previousConnector;
else delete require.cache[connectorPath];
if (previousService) require.cache[servicePath] = previousService;
else delete require.cache[servicePath];

test('asocia varios CASINO_ADM activos al mismo casino de la empresa', async () => {
  writes.length = 0;
  rolledBack = false;
  eligible = [{ login: 'CASINO1', assignedCasinoId: null }, { login: 'CASINO2', assignedCasinoId: 7 }];
  const result = await setCasinoUsers(7, { logins: ['casino1', 'CASINO2'] }, { empCod: 6100 });
  assert.deepEqual(result, { casinoId: 7, logins: ['CASINO1', 'CASINO2'] });
  assert.deepEqual(writes.map((entry) => entry.type), ['delete', 'insert', 'insert']);
  assert.ok(writes.every((entry) => entry.params.empCod === 6100 && entry.params.id === 7));
  assert.equal(rolledBack, false);
});

test('rechaza un usuario asociado a otro casino antes de modificar relaciones', async () => {
  writes.length = 0;
  rolledBack = false;
  eligible = [{ login: 'CASINO1', assignedCasinoId: 9 }];
  await assert.rejects(
    setCasinoUsers(7, { logins: ['CASINO1'] }, { empCod: 6100 }),
    (error) => error.code === 'CASINO_USER_ASSIGNED'
  );
  assert.deepEqual(writes, []);
  assert.equal(rolledBack, true);
});
