const test = require('node:test');
const assert = require('node:assert/strict');
const { resolveCompanySelection } = require('../src/services/seguridad.service');

const users = [
  { GECODEMP: 6100, UsuLogin: 'USUARIOA', EmpNom: 'Faenadora San Vicente' },
  { GECODEMP: 6101, UsuLogin: 'USUARIOA', EmpNom: 'Procesadora del Sur' }
];

test('un correo válido en varias empresas solicita elegir empresa', () => {
  assert.deepEqual(resolveCompanySelection(users, [users[0]]), {
    requiresCompany: true,
    companies: [
      { empCod: 6100, nombre: 'Faenadora San Vicente' },
      { empCod: 6101, nombre: 'Procesadora del Sur' }
    ]
  });
});

test('la empresa seleccionada determina la cuenta de la sesión', () => {
  const selected = resolveCompanySelection(users, users, 6101);
  assert.equal(selected.requiresCompany, false);
  assert.equal(selected.company.empCod, 6101);
  assert.equal(selected.user.UsuLogin, 'USUARIOA');
  assert.equal(resolveCompanySelection([users[0]], [users[0]]).user.UsuLogin, 'USUARIOA');
  assert.throws(() => resolveCompanySelection(users, [users[0]], 6101), { code: 'INVALID_CREDENTIALS' });
});

test('las cuentas históricas con login distinto aún permiten elegir empresa', () => {
  const historical = [users[0], { ...users[1], UsuLogin: 'OTRO' }];
  assert.equal(resolveCompanySelection(historical, historical).requiresCompany, true);
  assert.equal(resolveCompanySelection(historical, historical, 6101).user.UsuLogin, 'OTRO');
});

test('rechaza empresas ajenas y cuentas ambiguas dentro de una misma empresa', () => {
  assert.throws(() => resolveCompanySelection(users, users, 9999), { code: 'INVALID_COMPANY' });
  assert.throws(() => resolveCompanySelection(users, users, 0), { code: 'INVALID_COMPANY' });
  assert.throws(
    () => resolveCompanySelection([users[0], { ...users[0], UsuLogin: 'OTRO' }], [users[0], { ...users[0], UsuLogin: 'OTRO' }], 6100),
    { code: 'AMBIGUOUS_COMPANY_ACCOUNT' }
  );
});
