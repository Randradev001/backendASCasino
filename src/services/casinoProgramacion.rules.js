const { SecurityError } = require('./seguridad.service');
const { validDate } = require('./casinoPedidos.rules');
const normalizeDates = (original, additional = []) => {
  if (!Array.isArray(additional) || !validDate(original) || additional.some(date => typeof date !== 'string' || !validDate(date))) {
    throw new SecurityError(400, 'VALIDATION_ERROR', 'Las fechas de programación no son válidas.');
  }
  return [...new Set([original, ...additional])].sort();
};
module.exports = { normalizeDates };
