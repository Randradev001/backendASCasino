const test = require('node:test');
const assert = require('node:assert/strict');

const router = require('../src/Router/seguridad.routes');
const controller = require('../src/controllers/seguridadCatalogosController');
const service = require('../src/services/seguridadCatalogos.service');

test('las rutas CRUD de Empresas envían el catálogo explícito al servicio', async () => {
  const request = {
    params: {},
    query: { search: 'Casino' },
    body: { GECODEMP: 1 },
    context: { empCod: 1, login: 'ADMIN' }
  };
  const cases = [
    { path: '/catalogos/empresas', method: 'get', handler: 'listCompanies', operation: 'list', payload: request.query },
    { path: '/catalogos/empresas/insert', method: 'post', handler: 'insertCompany', operation: 'insert', payload: request.body },
    { path: '/catalogos/empresas/update', method: 'put', handler: 'updateCompany', operation: 'update', payload: request.body },
    { path: '/catalogos/empresas/update', method: 'patch', handler: 'updateCompany', operation: 'update', payload: request.body },
    { path: '/catalogos/empresas/delete', method: 'delete', handler: 'removeCompany', operation: 'remove', payload: request.body }
  ];

  for (const entry of cases) {
    const route = router.stack.find((layer) => layer.route?.path === entry.path && layer.route.methods[entry.method]);
    assert.ok(route, `${entry.method.toUpperCase()} ${entry.path} debe existir`);
    assert.equal(route.route.stack.at(-1).handle, controller[entry.handler]);

    const original = service[entry.operation];
    let argumentsReceived;
    service[entry.operation] = async (...args) => {
      argumentsReceived = args;
      return { data: [] };
    };

    try {
      const response = {
        json(value) {
          this.body = value;
          return this;
        },
        status(code) {
          this.statusCode = code;
          return this;
        }
      };
      await controller[entry.handler](request, response);
      assert.deepEqual(argumentsReceived, ['empresas', entry.payload, request.context]);
      assert.deepEqual(response.body, { data: [] });
      assert.equal(response.statusCode, undefined);
    } finally {
      service[entry.operation] = original;
    }
  }
});
