SET XACT_ABORT ON;
BEGIN TRANSACTION;

IF OBJECT_ID('dbo.SSP06OPPedidosPlanta','U') IS NULL
  THROW 51001, 'Falta SSP06OPPedidosPlanta.', 1;

IF EXISTS (
  SELECT 1 FROM sys.check_constraints
  WHERE parent_object_id=OBJECT_ID('dbo.SSP06OPPedidosPlanta')
    AND name='CK_SSP06OPPedidosPlanta_Estado'
)
  ALTER TABLE dbo.SSP06OPPedidosPlanta DROP CONSTRAINT CK_SSP06OPPedidosPlanta_Estado;

ALTER TABLE dbo.SSP06OPPedidosPlanta WITH CHECK
  ADD CONSTRAINT CK_SSP06OPPedidosPlanta_Estado
  CHECK (PedEstadoIngreso IN (0,1,2,3,4,5));

COMMIT TRANSACTION;

SELECT name,definition,is_disabled,is_not_trusted
FROM sys.check_constraints
WHERE parent_object_id=OBJECT_ID('dbo.SSP06OPPedidosPlanta')
  AND name='CK_SSP06OPPedidosPlanta_Estado';
