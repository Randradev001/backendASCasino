const service = require('../services/casinoHistorial.service');
const { SecurityError } = require('../services/seguridad.service');
const { hasPermission } = require('../middleware/securityAuthorization');

const historyContext = (req) => ({
  ...req.context,
  fullAccess: hasPermission(req.auth?.permissions, { sistema: 55, modulo: 1, programa: 90 })
});

const sendError = (res, error) => {
  if (error instanceof SecurityError) return res.status(error.status).json({ code: error.code, message: error.message });
  console.error('Error en historial Casino:', error);
  return res.status(500).json({ code: 'CASINO_HISTORY_ERROR', message: 'No fue posible consultar el historial de pedidos.' });
};

const history = async (req, res) => {
  try {
    return res.json(await service.getHistory(req.query, historyContext(req)));
  } catch (error) {
    return sendError(res, error);
  }
};

const detail = async (req, res) => {
  try {
    return res.json(await service.getOrderDetail(req.params.numero, historyContext(req)));
  } catch (error) {
    return sendError(res, error);
  }
};

const alert = async (req, res) => {
  try {
    return res.json(await service.createOrderAlert(req.params.numero, req.body, historyContext(req)));
  } catch (error) {
    return sendError(res, error);
  }
};

const receive = async (req, res) => {
  try {
    return res.json(await service.markOrderReceived(req.params.numero, historyContext(req)));
  } catch (error) {
    return sendError(res, error);
  }
};

const cancel = async (req, res) => {
  try { return res.json(await service.cancelOrder(req.params.numero, historyContext(req))); }
  catch (error) { return sendError(res, error); }
};
module.exports = { history, detail, alert, receive, cancel };
