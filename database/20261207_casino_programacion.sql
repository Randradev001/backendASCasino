SET XACT_ABORT ON;
BEGIN TRANSACTION;
IF COL_LENGTH('dbo.SSP06OPPedidosPlanta','PEDProgramacion') IS NULL
  ALTER TABLE dbo.SSP06OPPedidosPlanta ADD PEDProgramacion uniqueidentifier NULL;
COMMIT TRANSACTION;
SELECT COL_LENGTH('dbo.SSP06OPPedidosPlanta','PEDProgramacion') AS ProgramacionBytes;
