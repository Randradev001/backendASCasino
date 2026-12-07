/*
  Limpieza de solicitudes de prueba y todos sus registros asociados.
  1. Indicar empresa, fechas inclusivas y campo de fecha.
  2. Ejecutar con @Aplicar=0 y revisar la vista previa.
  3. Detener los workers de correo y notificaciones; cambiar @Aplicar=1 y ejecutar.
  No reinicia MACorrelativos ni modifica maestros, usuarios o permisos.
*/
SET NOCOUNT ON;
SET XACT_ABORT ON;

DECLARE @BaseEsperada sysname = N'BDADP_CASINO';
DECLARE @Empresa decimal(10,0) = NULL; -- Ejemplo: 6100
DECLARE @Desde date = NULL; -- Ejemplo: '2026-11-30'
DECLARE @Hasta date = NULL; -- Ejemplo: '2026-12-02'
DECLARE @CampoFecha varchar(8) = 'ENTREGA'; -- ENTREGA (igual que Ver solicitudes) o CREACION
DECLARE @Aplicar bit = 0;

IF DB_NAME() <> @BaseEsperada
  THROW 51000, 'Base de datos distinta de @BaseEsperada.', 1;
IF @Empresa IS NULL OR @Empresa <= 0
  THROW 51001, 'Indique @Empresa.', 1;
IF @Desde IS NULL OR @Hasta IS NULL OR @Desde > @Hasta OR @Hasta >= '9999-12-31'
  THROW 51002, 'Indique @Desde y @Hasta en orden valido; ambas fechas son inclusivas.', 1;
IF @CampoFecha IS NULL OR @CampoFecha NOT IN ('ENTREGA', 'CREACION')
  THROW 51003, '@CampoFecha debe ser ENTREGA o CREACION.', 1;
IF @Aplicar IS NULL
  THROW 51004, '@Aplicar debe ser 0 o 1.', 1;

IF OBJECT_ID(N'dbo.CasinoNotificacion', N'U') IS NULL
   AND OBJECT_ID(N'dbo.CasinoNotificacionLectura', N'U') IS NOT NULL
  THROW 51005, 'Existe la tabla de lecturas sin la tabla de notificaciones.', 1;
IF OBJECT_ID(N'dbo.CasinoNotificacion', N'U') IS NOT NULL
   AND OBJECT_ID(N'dbo.CasinoNotificacionLectura', N'U') IS NULL
  THROW 51006, 'Existe la tabla de notificaciones sin la tabla de lecturas.', 1;
IF EXISTS (
  SELECT 1 FROM sys.foreign_keys
  WHERE referenced_object_id = OBJECT_ID(N'dbo.SSP06OPPedidosPlanta')
    AND parent_object_id NOT IN (
      OBJECT_ID(N'dbo.SSP06OPPedidosPlantaDet'),
      OBJECT_ID(N'dbo.SSP06OPPedidosPlantaDecision'),
      OBJECT_ID(N'dbo.SSP06OPPedidosPlantaEntrega'),
      OBJECT_ID(N'dbo.SSP06OPEvalPedidoCasino'),
      OBJECT_ID(N'dbo.SSP06OPPedidosPlantaPagoHistorial'),
      OBJECT_ID(N'dbo.SSP06OPCorreoOutbox')
    )
)
  THROW 51007, 'Hay nuevas tablas dependientes del pedido: revise sus claves foraneas antes de borrar.', 1;

BEGIN TRY
  BEGIN TRANSACTION;

  SELECT P.GECODEMP, P.PEDNumero
  INTO #Objetivo
  FROM dbo.SSP06OPPedidosPlanta AS P WITH (UPDLOCK, HOLDLOCK)
  WHERE P.GECODEMP = @Empresa
    AND ((@CampoFecha = 'ENTREGA' AND P.pedfechaEntrega >= @Desde AND P.pedfechaEntrega < DATEADD(day, 1, @Hasta))
      OR (@CampoFecha = 'CREACION' AND P.PEDFechaCrea >= @Desde AND P.PEDFechaCrea < DATEADD(day, 1, @Hasta)));

  SELECT P.GECODEMP, P.PEDNumero, RTRIM(P.PEDDescripcion) AS Descripcion,
         P.PEDFechaCrea, P.pedfechaEntrega, P.PedEstadoIngreso, P.PEDAlerta, P.PEDComenAlert,
         (SELECT COUNT(*) FROM dbo.SSP06OPPedidosPlantaDet D WHERE D.GECODEMP=P.GECODEMP AND D.PEDNumero=P.PEDNumero) AS Detalles,
         (SELECT COUNT(*) FROM dbo.SSP06OPEvalPedidoCasino E WHERE E.GECODEMP=P.GECODEMP AND E.PEDNumero=P.PEDNumero) AS Evaluaciones,
         (SELECT COUNT(*) FROM dbo.SSP06OPCorreoOutbox C WHERE C.GECODEMP=P.GECODEMP AND C.PEDNumero=P.PEDNumero) AS Correos
  FROM dbo.SSP06OPPedidosPlanta P
  INNER JOIN #Objetivo O ON O.GECODEMP=P.GECODEMP AND O.PEDNumero=P.PEDNumero
  ORDER BY P.PEDNumero;
  SELECT @Empresa AS Empresa, @Desde AS FechaDesde, @Hasta AS FechaHasta,
         @CampoFecha AS CampoFecha, COUNT(*) AS SolicitudesSeleccionadas
  FROM #Objetivo;

  IF OBJECT_ID(N'dbo.CasinoNotificacion', N'U') IS NOT NULL
    EXEC sys.sp_executesql N'
      SELECT N.PEDNumero, COUNT(DISTINCT N.Id) AS Notificaciones,
             COUNT(L.Id) AS Lecturas
      FROM dbo.CasinoNotificacion N
      INNER JOIN #Objetivo O ON O.GECODEMP=N.GECODEMP AND O.PEDNumero=N.PEDNumero
      LEFT JOIN dbo.CasinoNotificacionLectura L ON L.Id=N.Id
      GROUP BY N.PEDNumero ORDER BY N.PEDNumero;';

  IF @Aplicar = 0
  BEGIN
    ROLLBACK TRANSACTION;
    SELECT N'Vista previa: no se elimino ningun registro. Revise los pedidos y luego cambie @Aplicar a 1.' AS Resultado;
    RETURN;
  END;

  IF NOT EXISTS (SELECT 1 FROM #Objetivo)
    THROW 51008, 'El periodo no contiene solicitudes para esa empresa. No se borro nada.', 1;

  IF OBJECT_ID(N'dbo.CasinoNotificacion', N'U') IS NOT NULL
  BEGIN
    EXEC sys.sp_executesql N'
      DELETE L FROM dbo.CasinoNotificacionLectura L
      INNER JOIN dbo.CasinoNotificacion N ON N.Id=L.Id
      INNER JOIN #Objetivo O ON O.GECODEMP=N.GECODEMP AND O.PEDNumero=N.PEDNumero;
      DELETE N FROM dbo.CasinoNotificacion N
      INNER JOIN #Objetivo O ON O.GECODEMP=N.GECODEMP AND O.PEDNumero=N.PEDNumero;';
  END;

  DELETE I FROM dbo.SSP06OPCorreoIntento I
  INNER JOIN dbo.SSP06OPCorreoOutbox C ON C.GECODEMP=I.GECODEMP AND C.CorreoId=I.CorreoId
  INNER JOIN #Objetivo O ON O.GECODEMP=C.GECODEMP AND O.PEDNumero=C.PEDNumero;
  DELETE C FROM dbo.SSP06OPCorreoOutbox C
  INNER JOIN #Objetivo O ON O.GECODEMP=C.GECODEMP AND O.PEDNumero=C.PEDNumero;
  DELETE E FROM dbo.SSP06OPEvalPedidoCasino E
  INNER JOIN #Objetivo O ON O.GECODEMP=E.GECODEMP AND O.PEDNumero=E.PEDNumero;
  DELETE H FROM dbo.SSP06OPPedidosPlantaPagoHistorial H
  INNER JOIN #Objetivo O ON O.GECODEMP=H.GECODEMP AND O.PEDNumero=H.PEDNumero;
  DELETE D FROM dbo.SSP06OPPedidosPlantaDecision D
  INNER JOIN #Objetivo O ON O.GECODEMP=D.GECODEMP AND O.PEDNumero=D.PEDNumero;
  DELETE E FROM dbo.SSP06OPPedidosPlantaEntrega E
  INNER JOIN #Objetivo O ON O.GECODEMP=E.GECODEMP AND O.PEDNumero=E.PEDNumero;
  DELETE D FROM dbo.SSP06OPPedidosPlantaDet D
  INNER JOIN #Objetivo O ON O.GECODEMP=D.GECODEMP AND O.PEDNumero=D.PEDNumero;
  DELETE P FROM dbo.SSP06OPPedidosPlanta P
  INNER JOIN #Objetivo O ON O.GECODEMP=P.GECODEMP AND O.PEDNumero=P.PEDNumero;

  COMMIT TRANSACTION;
  SELECT N'Solicitudes' AS Entidad, COUNT(*) AS RegistrosRestantes
  FROM dbo.SSP06OPPedidosPlanta P INNER JOIN #Objetivo O ON O.GECODEMP=P.GECODEMP AND O.PEDNumero=P.PEDNumero
  UNION ALL
  SELECT N'Detalles', COUNT(*) FROM dbo.SSP06OPPedidosPlantaDet D INNER JOIN #Objetivo O ON O.GECODEMP=D.GECODEMP AND O.PEDNumero=D.PEDNumero
  UNION ALL
  SELECT N'Evaluaciones', COUNT(*) FROM dbo.SSP06OPEvalPedidoCasino E INNER JOIN #Objetivo O ON O.GECODEMP=E.GECODEMP AND O.PEDNumero=E.PEDNumero
  UNION ALL
  SELECT N'Pagos', COUNT(*) FROM dbo.SSP06OPPedidosPlantaPagoHistorial H INNER JOIN #Objetivo O ON O.GECODEMP=H.GECODEMP AND O.PEDNumero=H.PEDNumero
  UNION ALL
  SELECT N'Correos', COUNT(*) FROM dbo.SSP06OPCorreoOutbox C INNER JOIN #Objetivo O ON O.GECODEMP=C.GECODEMP AND O.PEDNumero=C.PEDNumero;
  IF OBJECT_ID(N'dbo.CasinoNotificacion', N'U') IS NOT NULL
    EXEC sys.sp_executesql N'
      SELECT N''Notificaciones'' AS Entidad, COUNT(*) AS RegistrosRestantes
      FROM dbo.CasinoNotificacion N
      INNER JOIN #Objetivo O ON O.GECODEMP=N.GECODEMP AND O.PEDNumero=N.PEDNumero;';
  SELECT N'Limpieza aplicada. Las alertas se eliminaron junto con las solicitudes; el correlativo se conservo.' AS Resultado;
END TRY
BEGIN CATCH
  IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
  THROW;
END CATCH;
