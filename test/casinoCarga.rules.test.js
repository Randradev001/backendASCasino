const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { normalizeWorkbook, calculateDv, initialPasswordForRut } = require('../src/services/casinoCarga.rules');
const { readWorkbook } = require('../src/services/xlsxReader.service');

const workbook = () => ({
  'Tipo producto': [['Codigo', 'Familia de producto'], ['F1', 'Cafetería']],
  Solicitantes: [['CodigoSolicitante*', 'Nombres*', 'ApellidoPaterno*', 'ApellidoMaterno', 'Email*', 'CodigoDivision*', 'DescripcionDivision*', 'CodigoSubdivision*', 'DescripcionSubdivision*', 'CodigoCentroCosto*', 'DescripcionCentroCosto*'], [17526007, 'Andres', 'Andrade', '', 'andres@example.com', 'D1', 'División', 'S1', 'Subdivisión', 'C1', 'Costo']],
  Productos: [['CodigoProducto', 'NombreProducto*', 'CodigoTipoProducto', 'DescripcionTipoProducto', 'CodigoCasino', 'NombreCasino*', 'Precio*'], ['P1', 'Café', 'F1', 'Cafetería', 'CA1', 'Casino', 100]],
  Casinos: [['CodigoCasino*', 'NombreCasino*', 'emailResponsable*', 'EmailCasino', 'Activo*', 'RutResponsable*'], ['CA1', 'Casino', 'andres@example.com', 'casino@example.com', 'Sí', 17526007]],
  Destinos: [['CodigoDestino*', 'NombreDestino*', 'Activo*'], ['D1', 'Sala', 'Sí']],
  Motivos: [['CodigoMotivo*', 'NombreMotivo*', 'Descripcion', 'Activo*'], ['M1', 'Reunión', '', 'Sí']]
});

test('calcula digito verificador chileno', () => assert.equal(calculateDv(17526007), '2'));
test('genera la clave inicial con los ultimos cuatro digitos del rut', () => {
  assert.equal(initialPasswordForRut(17526007), '6007');
  assert.equal(initialPasswordForRut(123), '0123');
});
test('normaliza la plantilla de centro de cargas', () => {
  const result = normalizeWorkbook(workbook());
  assert.equal(result.valid, true);
  assert.equal(result.summary.requesters, 1);
  assert.equal(result.data.requesters[0].login, '17526007');
  assert.equal(result.data.products[0].categoryExternalCode, 'F1');
  assert.equal(result.data.casinos[0].responsibleRut, 17526007);
});
test('exige RUT responsable y comprueba que corresponda al correo del solicitante', () => {
  const missing = workbook();
  missing.Casinos[1][5] = '';
  assert.ok(normalizeWorkbook(missing).errors.some((error) => /RUT responsable/.test(error.message)));
  const mismatch = workbook();
  mismatch.Casinos[1][2] = 'otro@example.com';
  assert.ok(normalizeWorkbook(mismatch).errors.some((error) => /otro email/.test(error.message)));
});
test('acepta un responsable nuevo en la hoja Casinos', () => {
  const source = workbook();
  source.Casinos[1][2] = 'nuevo@example.com';
  source.Casinos[1][5] = 12345678;
  const result = normalizeWorkbook(source);
  assert.equal(result.valid, true);
  assert.equal(result.data.casinos[0].responsibleRut, 12345678);
});
test('rechaza referencias externas inexistentes', () => {
  const source = workbook();
  source.Productos[1][2] = 'F404';
  const result = normalizeWorkbook(source);
  assert.equal(result.valid, false);
  assert.match(result.errors[0].message, /no existe/);
});

test('el formato descargable contiene instrucciones y las seis pestañas válidas', async () => {
  const file = await fs.readFile(path.join(__dirname, '../src/templates/Plantilla_Cargas_Casino.xlsx'));
  const sheets = await readWorkbook(file);
  assert.match(sheets.Instrucciones[0][0], /Centro de cargas Casino/);
  assert.equal(sheets.Casinos[0][5], 'RutResponsable');
  assert.match(sheets.Instrucciones[6][1], /RutResponsable/);
  const result = normalizeWorkbook(sheets);
  assert.equal(result.valid, true);
  assert.deepEqual(result.summary, { categories: 0, requesters: 0, products: 0, casinos: 0, destinations: 0, motives: 0 });
});
