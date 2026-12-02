const { getPool, sql } = require('../conectorMysql/conectorSqlServer');
const { SecurityError } = require('./seguridad.service');
const { companyDisplayName, normalizeDashboardQuery, statusLabel, buildBusinessAnalysis } = require('./casinoBi.rules');

const clean = (value) => String(value || '').trim();
const numeric = (value) => Number(value || 0);

const authorizedCompanies = async (pool, context) => {
  const result = await pool.request()
    .input('empCod', sql.Int, Number(context.empCod))
    .input('login', sql.VarChar(10), clean(context.login))
    .query(`
      SELECT DISTINCT U.GECODEMP AS CompanyCode, RTRIM(ISNULL(E.GERAZSOC,'')) AS CompanyName
      FROM USUARIOS Origin
      INNER JOIN SEGUSUEMP OriginAccess
        ON OriginAccess.GECODEMP=Origin.GECODEMP AND OriginAccess.UsuLogin=Origin.UsuLogin
      INNER JOIN USUARIOS U
        ON U.UsuRut=Origin.UsuRut
       AND UPPER(RTRIM(U.UsuLogin))=UPPER(RTRIM(Origin.UsuLogin))
       AND UPPER(RTRIM(U.UsuCorreo))=UPPER(RTRIM(Origin.UsuCorreo))
      INNER JOIN SEGUSUEMP UE
        ON UE.GECODEMP=U.GECODEMP AND UE.UsuLogin=U.UsuLogin AND UE.UsuEstado=1
      INNER JOIN G_Emp E ON E.GECODEMP=U.GECODEMP
      WHERE Origin.GECODEMP=@empCod AND RTRIM(Origin.UsuLogin)=@login
        AND OriginAccess.UsuEstado=1
        AND NULLIF(RTRIM(Origin.UsuCorreo),'') IS NOT NULL
        AND (
          EXISTS (
            SELECT 1 FROM ASIGPROG A
            WHERE A.GECODEMP=U.GECODEMP AND RTRIM(A.UsuLogin)=RTRIM(U.UsuLogin)
              AND A.SistCod=2 AND A.Modcod=1 AND A.ProgCod=1
          )
          OR EXISTS (
            SELECT 1 FROM URolesPorUser R
            INNER JOIN ASIGPROG A
              ON A.GECODEMP=0 AND RTRIM(A.UsuLogin)=RTRIM(R.ROLCod)
             AND A.SistCod=2 AND A.Modcod=1 AND A.ProgCod=1
            WHERE R.GECODEMP=U.GECODEMP AND RTRIM(R.UsuLogin)=RTRIM(U.UsuLogin)
          )
        )
      ORDER BY CompanyName, CompanyCode
    `);
  return result.recordset.map((row) => ({
    id: Number(row.CompanyCode),
    name: companyDisplayName(row.CompanyCode, row.CompanyName),
    companyName: clean(row.CompanyName)
  }));
};

const bindFilters = (request, filters, companies) => {
  companies.forEach((company, index) => request.input(`company${index}`, sql.Int, company.id));
  if (filters.from) request.input('from', sql.Date, filters.from);
  if (filters.to) request.input('to', sql.Date, filters.to);
  return request;
};

const baseCte = (filters, companies) => `
  WITH Lines AS (
    SELECT P.GECODEMP AS CompanyCode, P.PEDNumero,
           CONCAT(P.GECODEMP, ':', P.PEDNumero) AS OrderKey,
           P.PEDFechaCrea, P.pedfechaEntrega, P.PedEstadoIngreso,
           P.CASICod, P.DESTICod, P.Mot6Cod, P.PEDSolicita,
           D.PRODCodigo, D.PED1Cantidad, D.PED1Precio
    FROM SSP06OPPedidosPlanta P
    INNER JOIN SSP06OPPedidosPlantaDet D
      ON D.GECODEMP=P.GECODEMP AND D.PEDNumero=P.PEDNumero
    WHERE P.GECODEMP IN (${companies.map((_, index) => `@company${index}`).join(',')})
      ${filters.from ? 'AND P.PEDFechaCrea>=@from' : ''}
      ${filters.to ? 'AND P.PEDFechaCrea<DATEADD(day,1,@to)' : ''}
  )`;

const dashboard = async (query, context) => {
  if (!Number.isInteger(Number(context?.empCod)) || !clean(context?.login)) {
    throw new SecurityError(401, 'AUTH_REQUIRED', 'La empresa y el usuario deben provenir de la sesion autenticada.');
  }

  const filters = normalizeDashboardQuery(query);
  const pool = await getPool();
  const availableCompanies = await authorizedCompanies(pool, context);
  if (!availableCompanies.length) {
    throw new SecurityError(403, 'COMPANY_NOT_ALLOWED', 'El usuario no tiene empresas autorizadas para este panel.');
  }
  if (filters.company !== 'all' && !availableCompanies.some((company) => company.id === filters.company)) {
    throw new SecurityError(403, 'COMPANY_NOT_ALLOWED', 'La faenadora indicada no esta autorizada para este usuario.');
  }
  const companies = filters.company === 'all'
    ? availableCompanies
    : availableCompanies.filter((company) => company.id === filters.company);
  const request = bindFilters(pool.request(), filters, companies);
  const cte = baseCte(filters, companies);
  const result = await request.query(`
    ${cte}
    SELECT COUNT(DISTINCT OrderKey) AS Orders,
           COUNT(DISTINCT CASE WHEN PedEstadoIngreso IN (3,4) THEN OrderKey END) AS Delivered,
           COUNT(DISTINCT CASE WHEN PedEstadoIngreso IN (0,1,2) THEN OrderKey END) AS Pending,
           COUNT(DISTINCT CASE WHEN PedEstadoIngreso=5 THEN OrderKey END) AS Cancelled,
           ISNULL(SUM(CONVERT(decimal(18,2),PED1Cantidad)),0) AS Quantity,
           ISNULL(SUM(CONVERT(decimal(18,2),PED1Cantidad)*PED1Precio),0) AS Amount,
           MIN(PEDFechaCrea) AS DataFrom, MAX(PEDFechaCrea) AS DataTo
    FROM Lines;

    ${cte}
    SELECT CompanyCode, COUNT(DISTINCT OrderKey) AS Orders,
           SUM(CONVERT(decimal(18,2),PED1Cantidad)) AS Quantity,
           SUM(CONVERT(decimal(18,2),PED1Cantidad)*PED1Precio) AS Amount,
           COUNT(DISTINCT CASE WHEN PedEstadoIngreso IN (3,4) THEN OrderKey END) AS Delivered,
           COUNT(DISTINCT CASE WHEN PedEstadoIngreso=5 THEN OrderKey END) AS Cancelled
    FROM Lines GROUP BY CompanyCode ORDER BY Amount DESC;

    ${cte}
    SELECT CONVERT(char(7),PEDFechaCrea,120) AS Period,
           COUNT(DISTINCT OrderKey) AS Orders,
           SUM(CONVERT(decimal(18,2),PED1Cantidad)) AS Quantity,
           SUM(CONVERT(decimal(18,2),PED1Cantidad)*PED1Precio) AS Amount
    FROM Lines GROUP BY CONVERT(char(7),PEDFechaCrea,120) ORDER BY Period;

    ${cte}
    SELECT PedEstadoIngreso AS Status, COUNT(DISTINCT OrderKey) AS Orders
    FROM Lines GROUP BY PedEstadoIngreso ORDER BY PedEstadoIngreso;

    ${cte}
    SELECT TOP (8) L.PRODCodigo, RTRIM(ISNULL(PR.ProdNombre,'Producto sin nombre')) AS ProductName,
           COUNT(DISTINCT L.OrderKey) AS Orders,
           SUM(CONVERT(decimal(18,2),L.PED1Cantidad)) AS Quantity,
           SUM(CONVERT(decimal(18,2),L.PED1Cantidad)*L.PED1Precio) AS Amount
    FROM Lines L
    LEFT JOIN SSP06MAProducto PR ON PR.GECODEMP=L.CompanyCode AND PR.PRODCodigo=L.PRODCodigo
    GROUP BY L.PRODCodigo, PR.ProdNombre ORDER BY Amount DESC;

    ${cte}
    SELECT L.Mot6Cod, RTRIM(ISNULL(M.Mot6Descrip,'Sin motivo')) AS Motive,
           COUNT(DISTINCT L.OrderKey) AS Orders,
           SUM(CONVERT(decimal(18,2),L.PED1Cantidad)*L.PED1Precio) AS Amount
    FROM Lines L
    LEFT JOIN SSP06MAMotivoPedidos M ON M.GECODEMP=L.CompanyCode AND M.Mot6Cod=L.Mot6Cod
    GROUP BY L.Mot6Cod, M.Mot6Descrip ORDER BY Orders DESC;

    ${cte}
    SELECT TOP (8) L.CompanyCode, L.PEDNumero, MAX(L.PEDFechaCrea) AS CreatedAt,
           MAX(L.pedfechaEntrega) AS DeliveryAt, MAX(L.PedEstadoIngreso) AS Status,
           RTRIM(ISNULL(MAX(C.CASINom),'Casino sin nombre')) AS Casino,
           RTRIM(ISNULL(MAX(DE.DESTINom),'Destino sin nombre')) AS Destination,
           MAX(RTRIM(L.PEDSolicita)) AS RequestedBy,
           SUM(CONVERT(decimal(18,2),L.PED1Cantidad)) AS Quantity,
           SUM(CONVERT(decimal(18,2),L.PED1Cantidad)*L.PED1Precio) AS Amount
    FROM Lines L
    LEFT JOIN SSP06MACasinosPlanta C ON C.GECODEMP=L.CompanyCode AND C.CASICod=L.CASICod
    LEFT JOIN SSP06MADestinosPlanta DE ON DE.GECODEMP=L.CompanyCode AND DE.DESTICod=L.DESTICod
    GROUP BY L.CompanyCode, L.PEDNumero ORDER BY CreatedAt DESC, L.CompanyCode, L.PEDNumero DESC;
  `);

  const summary = result.recordsets[0]?.[0] || {};
  const rowsByCompany = new Map((result.recordsets[1] || []).map((row) => [Number(row.CompanyCode), row]));
  const companyCards = companies.map((company) => {
    const row = rowsByCompany.get(company.id) || {};
    return {
      id: company.id, name: company.name, companyName: company.companyName,
      orders: numeric(row.Orders), quantity: numeric(row.Quantity), amount: numeric(row.Amount),
      delivered: numeric(row.Delivered), cancelled: numeric(row.Cancelled)
    };
  });
  const orders = numeric(summary.Orders);
  const amount = numeric(summary.Amount);
  const companyById = new Map(availableCompanies.map((company) => [company.id, company]));

  const response = {
    metadata: {
      generatedAt: new Date().toISOString(),
      dataFrom: summary.DataFrom || null,
      dataTo: summary.DataTo || null,
      filters,
      company: Number(context.empCod),
      companyName: companyById.get(Number(context.empCod))?.companyName || '',
      availableCompanies: availableCompanies.map(({ id, name }) => ({ id, name })),
      source: 'SSP06OPPedidosPlanta / SSP06OPPedidosPlantaDet'
    },
    kpis: {
      orders,
      delivered: numeric(summary.Delivered),
      pending: numeric(summary.Pending),
      cancelled: numeric(summary.Cancelled),
      quantity: numeric(summary.Quantity),
      amount,
      averageTicket: orders ? amount / orders : 0,
      fulfillmentRate: orders ? (numeric(summary.Delivered) / orders) * 100 : 0
    },
    companies: companyCards,
    trend: (result.recordsets[2] || []).map((row) => ({
      period: clean(row.Period), orders: numeric(row.Orders), quantity: numeric(row.Quantity), amount: numeric(row.Amount)
    })),
    statuses: (result.recordsets[3] || []).map((row) => ({ status: Number(row.Status), label: statusLabel(row.Status), orders: numeric(row.Orders) })),
    topProducts: (result.recordsets[4] || []).map((row) => ({
      code: numeric(row.PRODCodigo), name: clean(row.ProductName), orders: numeric(row.Orders), quantity: numeric(row.Quantity), amount: numeric(row.Amount)
    })),
    motives: (result.recordsets[5] || []).map((row) => ({
      code: numeric(row.Mot6Cod), name: clean(row.Motive), orders: numeric(row.Orders), amount: numeric(row.Amount)
    })),
    recentOrders: (result.recordsets[6] || []).map((row) => ({
      company: Number(row.CompanyCode), companyName: companyById.get(Number(row.CompanyCode))?.name || '',
      number: numeric(row.PEDNumero), createdAt: row.CreatedAt, deliveryAt: row.DeliveryAt,
      status: Number(row.Status), statusLabel: statusLabel(row.Status),
      casino: clean(row.Casino), destination: clean(row.Destination), requestedBy: clean(row.RequestedBy),
      quantity: numeric(row.Quantity), amount: numeric(row.Amount)
    }))
  };

  return { ...response, ...buildBusinessAnalysis(response) };
};

module.exports = { dashboard };
