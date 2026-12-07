const router = require('express').Router();
const biController = require('../controllers/casinoBiController');
const profileDashboardController = require('../controllers/casinoProfileDashboardController');
const historyController = require('../controllers/casinoHistorialController');
const ordersController = require('../controllers/casinoPedidosController');
const requestsController = require('../controllers/casinoSolicitudesController');
const mastersController = require('../controllers/casinoMaestrosController');
const reportsController = require('../controllers/casinoConsultasController');
const generalDownloadController = require('../controllers/casinoDescargaController');
const evaluationsController = require('../controllers/casinoEvaluacionesController');
const mailController = require('../controllers/casinoCorreoController');
const loadController = require('../controllers/casinoCargaController');
const requestersController = require('../controllers/casinoSolicitantesController');
const multer = require('multer');
const authContext = require('../middleware/authContext');
const { requirePermission, requireAnyPermission } = require('../middleware/securityAuthorization');

const orderPermission = { sistema: 55, modulo: 1, programa: 1 };
const historyPermission = { sistema: 55, modulo: 5, programa: 6 };
const historyAccess = requireAnyPermission([
  { sistema: 55, modulo: 1, programa: 90 },
  historyPermission,
  orderPermission,
  { sistema: 2, modulo: 1, programa: 2 },
  { sistema: 2, modulo: 2, programa: 3 }
]);
const requestsPermission = { sistema: 55, modulo: 1, programa: 10 };
const masterPermissions = { casinos: 1, destinos: 2, motivos: 3, 'tipos-producto': 10, productos: 11 };
const requireMasterPermission = requirePermission((req) => ({ sistema: 55, modulo: 10, programa: masterPermissions[req.params.catalogo] }));
const reportPermissions = { 'tipo-producto': 1, 'centro-costo': 2, persona: 3, motivo: 4 };
const requireReportPermission = requirePermission((req) => ({ sistema: 55, modulo: 5, programa: reportPermissions[req.params.consulta] }));
const workbookUpload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024, files: 1 } });
const productImageUpload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 2 * 1024 * 1024, files: 1 } });
const orderPdfUpload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 3 * 1024 * 1024, files: 1 } });
const optionalOrderPdf = (req, res, next) => {
  if (!req.is('multipart/form-data')) return next();
  return orderPdfUpload.single('pdf')(req, res, (error) => {
    if (!error) return next();
    return res.status(400).json({ code: 'INVALID_ORDER_PDF', message: error.code === 'LIMIT_FILE_SIZE' ? 'El PDF admite un máximo de 3 MB.' : 'No fue posible procesar el PDF.' });
  });
};
const optionalProductImage = (req, res, next) => {
  if (req.params.catalogo !== 'productos' || !req.is('multipart/form-data')) return next();
  return productImageUpload.single('image')(req, res, (error) => {
    if (!error) return next();
    return res.status(400).json({ code: 'INVALID_PRODUCT_IMAGE', message: error.code === 'LIMIT_FILE_SIZE' ? 'La imagen admite un máximo de 2 MB.' : 'No fue posible procesar la imagen.' });
  });
};

router.use(authContext);
const notifications = require('../controllers/casinoNotificacionesController');
router.get('/notificaciones', notifications.list);
router.post('/notificaciones/:id/leida', notifications.read);
router.get('/bi/pedidos', requirePermission({ sistema: 2, modulo: 1, programa: 1 }), biController.dashboard);
router.get('/bi/mis-pedidos', requirePermission({ sistema: 2, modulo: 1, programa: 2 }), profileDashboardController.person);
router.get('/bi/casino', requirePermission({ sistema: 2, modulo: 1, programa: 3 }), profileDashboardController.casino);
router.get('/bi/historial', historyAccess, historyController.history);
router.get('/bi/pedidos/:numero', historyAccess, historyController.detail);
router.post('/bi/pedidos/:numero/alerta', historyAccess, historyController.alert);
router.post('/bi/pedidos/:numero/recibir', historyAccess, historyController.receive);
router.post('/bi/pedidos/:numero/anular', historyAccess, historyController.cancel);
router.get('/consultas/descarga-general', requirePermission({ sistema: 55, modulo: 5, programa: 5 }), generalDownloadController.get);
router.get('/consultas/:consulta', requireReportPermission, reportsController.get);
router.get('/correos', requirePermission({ sistema: 55, modulo: 1, programa: 92 }), mailController.list);
router.get('/correos/:id', requirePermission({ sistema: 55, modulo: 1, programa: 92 }), mailController.detail);
router.post('/correos/:id/reintentar', requirePermission({ sistema: 55, modulo: 1, programa: 92 }), mailController.retry);
router.post('/correos-procesar', requirePermission({ sistema: 55, modulo: 1, programa: 92 }), mailController.process);
router.get('/cargas/formato', requirePermission({ sistema: 55, modulo: 10, programa: 13 }), loadController.template);
router.post('/cargas/validar', requirePermission({ sistema: 55, modulo: 10, programa: 13 }), workbookUpload.single('file'), loadController.validate);
router.post('/cargas/importar', requirePermission({ sistema: 55, modulo: 10, programa: 13 }), workbookUpload.single('file'), loadController.apply);
router.get('/maestros/solicitantes', requirePermission({ sistema: 55, modulo: 10, programa: 12 }), requestersController.list);
router.post('/maestros/solicitantes', requirePermission({ sistema: 55, modulo: 10, programa: 12 }), requestersController.create);
router.put('/maestros/solicitantes/:id', requirePermission({ sistema: 55, modulo: 10, programa: 12 }), requestersController.update);
router.delete('/maestros/solicitantes/:id', requirePermission({ sistema: 55, modulo: 10, programa: 12 }), requestersController.remove);
router.get('/pedidos/contexto', requirePermission(orderPermission), ordersController.context);
router.get('/pedidos/productos/:id/imagen', requirePermission(orderPermission), ordersController.image);
router.post('/pedidos', requirePermission(orderPermission), optionalOrderPdf, ordersController.create);
router.get('/pedidos/:numero/borrador', requirePermission(orderPermission), ordersController.draft);
router.put('/pedidos/:numero', requirePermission(orderPermission), optionalOrderPdf, ordersController.update);
router.post('/pedidos/:numero/enviar', requirePermission(orderPermission), ordersController.send);
router.post('/pedidos/:numero/evaluacion', historyAccess, evaluationsController.evaluate);
router.get('/solicitudes', requirePermission(requestsPermission), requestsController.list);
router.get('/solicitudes/exportar/pdf', requirePermission(requestsPermission), requestsController.listPdf);
router.get('/solicitudes/personas/:rut/historial', requirePermission(requestsPermission), requestsController.personHistory);
router.get('/solicitudes/:numero', requirePermission(requestsPermission), requestsController.detail);
router.get('/solicitudes/:numero/pdf', requirePermission(requestsPermission), requestsController.pdf);
router.post('/solicitudes/:numero/aprobar', requirePermission(requestsPermission), requestsController.approve);
router.post('/solicitudes/:numero/rechazar', requirePermission(requestsPermission), requestsController.reject);
router.post('/solicitudes/:numero/entregar', requirePermission(requestsPermission), requestsController.deliver);
router.post('/solicitudes/:numero/alerta/visto', requirePermission(requestsPermission), requestsController.markAlertSeen);
router.post('/solicitudes/:numero/observacion', requirePermission(requestsPermission), evaluationsController.observe);
router.post('/solicitudes/:numero/control-pago', requirePermission(requestsPermission), evaluationsController.payment);
router.get('/maestros/opciones', requirePermission({ sistema: 55, modulo: 10, programa: 11 }), mastersController.options);
router.get('/maestros/productos/:id/imagen', requirePermission({ sistema: 55, modulo: 10, programa: 11 }), mastersController.image);
router.get('/maestros/casinos/:id/usuarios', requirePermission({ sistema: 55, modulo: 10, programa: 1 }), mastersController.casinoUsers);
router.put('/maestros/casinos/:id/usuarios', requirePermission({ sistema: 55, modulo: 10, programa: 1 }), mastersController.setCasinoUsers);
router.get('/maestros/:catalogo', requireMasterPermission, mastersController.list);
router.post('/maestros/:catalogo', requireMasterPermission, optionalProductImage, mastersController.create);
router.put('/maestros/:catalogo/:id', requireMasterPermission, optionalProductImage, mastersController.update);
router.delete('/maestros/:catalogo/:id', requireMasterPermission, mastersController.remove);

module.exports = router;
