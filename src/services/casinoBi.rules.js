const { SecurityError } = require('./seguridad.service');

const SAN_VICENTE_COMPANY_CODE = 6100;

const PLANTS = [
  { id: 'rosario', name: 'Faenadora Rosario', codes: ['D053', 'D054', 'D055'] },
  { id: 'san-vicente', name: 'Faenadora San Vicente', codes: [] },
  { id: 'lo-miranda', name: 'Faenadora Lo Miranda', codes: [] }
];

const plantsForCompany = (empCod, companyName = '') => {
  const normalizedName = String(companyName).trim().toUpperCase();
  const ids = [];
  if (Number(empCod) === 1 || normalizedName.includes('ROSARIO') || normalizedName.includes('PROCESADORA DE ALIMENTOS DEL SUR')) ids.push('rosario');
  if (Number(empCod) === SAN_VICENTE_COMPANY_CODE || normalizedName.includes('SAN VICENTE')) ids.push('san-vicente');
  if (normalizedName.includes('LO MIRANDA')) ids.push('lo-miranda');
  return PLANTS.filter((plant) => ids.includes(plant.id));
};

const companyDisplayName = (empCod, companyName = '') =>
  plantsForCompany(empCod, companyName)[0]?.name || String(companyName || '').trim() || `Empresa ${empCod}`;

const validDate = (value) => /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(`${value}T00:00:00Z`));

const normalizeDashboardQuery = (query = {}) => {
  const from = query.from ? String(query.from).trim() : null;
  const to = query.to ? String(query.to).trim() : null;
  const company = query.company === undefined || query.company === null || query.company === ''
    ? 'all' : String(query.company).trim().toLowerCase();

  if ((from && !validDate(from)) || (to && !validDate(to))) {
    throw new SecurityError(400, 'VALIDATION_ERROR', 'Las fechas deben usar el formato AAAA-MM-DD.');
  }
  if (from && to && from > to) {
    throw new SecurityError(400, 'VALIDATION_ERROR', 'La fecha desde no puede ser posterior a la fecha hasta.');
  }
  if (company !== 'all' && (!/^[1-9]\d*$/.test(company) || !Number.isSafeInteger(Number(company)) || Number(company) > 2147483647)) {
    throw new SecurityError(400, 'VALIDATION_ERROR', 'La faenadora indicada no es valida.');
  }

  return { from, to, company: company === 'all' ? 'all' : Number(company) };
};

const statusLabel = (status) => ({
  0: 'Pendiente',
  1: 'Enviado al casino',
  2: 'En preparacion',
  3: 'Entregado',
  4: 'Recibido',
  5: 'Anulado'
})[Number(status)] || `Estado ${status}`;

const percentage = (value) => `${Number(value || 0).toFixed(0)}%`;

const buildBusinessAnalysis = ({ kpis = {}, companies = [], trend = [], topProducts = [] } = {}) => {
  const orders = Number(kpis.orders || 0);
  const fulfillmentRate = Number(kpis.fulfillmentRate || 0);
  const activeCompanies = companies.filter((company) => Number(company.amount || 0) > 0).sort((left, right) => right.amount - left.amount);
  const leadCompany = activeCompanies[0];
  const leadProduct = topProducts[0];
  const currentPeriod = trend.at(-1);
  const previousPeriod = trend.at(-2);
  const variation = previousPeriod?.amount
    ? ((Number(currentPeriod?.amount || 0) - Number(previousPeriod.amount)) / Number(previousPeriod.amount)) * 100
    : null;

  const fulfillmentText = orders
    ? `${percentage(fulfillmentRate)} de los pedidos está entregado; ${Number(kpis.pending || 0)} siguen en flujo y ${Number(kpis.cancelled || 0)} están anulados.`
    : 'No hay pedidos en el período seleccionado para medir el cumplimiento operativo.';
  const companyText = leadCompany
    ? `${leadCompany.name} concentra ${percentage(kpis.amount ? (Number(leadCompany.amount) / Number(kpis.amount)) * 100 : 0)} del monto solicitado en las empresas autorizadas.`
    : 'No hay monto asociado a las empresas autorizadas dentro del período seleccionado.';
  const productText = leadProduct
    ? `${leadProduct.name} lidera el valor solicitado, con ${Number(leadProduct.orders || 0)} pedidos y ${Number(leadProduct.quantity || 0)} unidades.`
    : 'No hay productos con movimiento dentro del período seleccionado.';
  const trendText = !currentPeriod
    ? 'No hay períodos disponibles para evaluar la evolución mensual.'
    : variation === null
      ? `El período ${currentPeriod.period} todavía no tiene un mes anterior comparable.`
      : `El monto del último mes ${variation >= 0 ? 'sube' : 'baja'} ${percentage(Math.abs(variation))} frente al mes anterior.`;

  const conclusions = [
    { id: 'fulfillment', title: 'Cumplimiento operativo', text: fulfillmentText },
    { id: 'company', title: 'Concentración por empresa', text: companyText },
    { id: 'product', title: 'Producto líder', text: productText },
    { id: 'trend', title: 'Tendencia reciente', text: trendText }
  ];

  return {
    conclusions,
    assistant: {
      mode: 'grounded-zero-cost',
      welcome: 'Puedo explicar cumplimiento, empresas, productos y tendencia usando solamente los datos del filtro actual.',
      suggestions: [
        '¿Cómo está el cumplimiento?',
        '¿Qué empresa concentra más monto?',
        '¿Cuál es el producto líder?',
        '¿Cómo viene la tendencia?'
      ],
      answers: {
        overview: conclusions.map((item) => item.text).join(' '),
        fulfillment: fulfillmentText,
        company: companyText,
        product: productText,
        trend: trendText,
        fallback: 'Puedo responder sobre cumplimiento, empresas, productos o tendencia. Prueba una de las preguntas sugeridas.'
      }
    }
  };
};

module.exports = { SAN_VICENTE_COMPANY_CODE, PLANTS, plantsForCompany, companyDisplayName, normalizeDashboardQuery, statusLabel, buildBusinessAnalysis };
