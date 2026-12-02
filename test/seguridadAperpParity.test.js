const test = require('node:test');
const assert = require('node:assert/strict');
const { targetCompany } = require('../src/services/seguridadCatalogos.service');
const { retainedRoleActions, reapplyRolePermissionsForCompany } = require('../src/services/seguridadRoles.service');

test('empresa destino válida conserva el actor y no altera el contexto de sesión', () => {
  const context = { empCod: 1, login: 'ADMIN' };
  assert.deepEqual(targetCompany('6100', context), { empCod: 6100, login: 'ADMIN' });
  assert.equal(context.empCod, 1);
  for (const invalid of [undefined, '', '0', '-1', '1.5', 'otro']) {
    assert.throws(() => targetCompany(invalid, context), { code: 'VALIDATION_ERROR' });
  }
});

test('guardar rol conserva acciones solo de programas que permanecen', () => {
  const actions = [
    { SistCod: 1, Modcod: 1, ProgCod: 2, ProgOPCod: 3 },
    { SistCod: 1, Modcod: 1, ProgCod: 7, ProgOPCod: 4 }
  ];
  assert.deepEqual(retainedRoleActions(actions, [{ SistCod: 1, Modcod: 1, ProgCod: 7 }]), [actions[1]]);
});

test('actualizar rol en empresa destino exige un usuario para evitar cambios masivos', () => {
  assert.throws(
    () => reapplyRolePermissionsForCompany('ADMINFULL', { targetEmpCod: 6100 }, { empCod: 1, login: 'ADMIN' }),
    { code: 'VALIDATION_ERROR' }
  );
});

