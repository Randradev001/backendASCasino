const test = require('node:test');
const assert = require('node:assert/strict');
const { catalogs, validateUserEmail, assertSharedUserIdentity } = require('../src/services/seguridadCatalogos.service');

const identity = { UsuLogin: '17526007', UsuCorreo: 'andres@example.com', UsuRut: 17526007 };

test('el alta exige un correo válido para poder ingresar con él', () => {
  assert.equal(validateUserEmail(' Andres@Example.com '), 'Andres@Example.com');
  const longest = `${'a'.repeat(88)}@example.com`;
  assert.equal(longest.length, 100);
  assert.equal(validateUserEmail(longest), longest);
  assert.equal(catalogs.usuarios.fields.UsuCorreo.length, 100);
  for (const invalid of ['', ' ', 'sin-arroba', 'persona@', `${'a'.repeat(89)}@example.com`]) {
    assert.throws(() => validateUserEmail(invalid), { code: 'VALIDATION_ERROR' });
  }
});

test('admite el mismo login, correo y RUT en otra empresa', () => {
  assert.doesNotThrow(() => assertSharedUserIdentity(identity, [
    { UsuLogin: '17526007 ', UsuCorreo: 'ANDRES@EXAMPLE.COM ', UsuRut: 17526007 }
  ]));
});

test('rechaza reutilizar correo, login o RUT con otra identidad', () => {
  for (const conflict of [
    { ...identity, UsuLogin: 'OTRO' },
    { ...identity, UsuCorreo: 'otro@example.com' },
    { ...identity, UsuRut: 12345678 }
  ]) {
    assert.throws(() => assertSharedUserIdentity(identity, [conflict]), { code: 'USER_IDENTITY_CONFLICT' });
  }
});
