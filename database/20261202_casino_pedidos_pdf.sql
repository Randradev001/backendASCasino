SET XACT_ABORT ON;
BEGIN TRANSACTION;

IF COL_LENGTH('dbo.SSP06OPPedidosPlanta', 'PEDArchivoPDF') IS NULL
  ALTER TABLE dbo.SSP06OPPedidosPlanta ADD PEDArchivoPDF varbinary(max) NULL;

IF COL_LENGTH('dbo.SSP06OPPedidosPlanta', 'PEDArchivoNombre') IS NULL
  ALTER TABLE dbo.SSP06OPPedidosPlanta ADD PEDArchivoNombre nvarchar(255) NULL;

IF NOT EXISTS (
  SELECT 1 FROM sys.check_constraints
  WHERE parent_object_id=OBJECT_ID('dbo.SSP06OPPedidosPlanta')
    AND name='CK_SSP06OPPedidosPlanta_PDFTamano'
)
  EXEC(N'ALTER TABLE dbo.SSP06OPPedidosPlanta
    ADD CONSTRAINT CK_SSP06OPPedidosPlanta_PDFTamano
    CHECK (PEDArchivoPDF IS NULL OR DATALENGTH(PEDArchivoPDF) <= 3145728)');

COMMIT TRANSACTION;

SELECT name,TYPE_NAME(user_type_id) AS data_type,max_length,is_nullable
FROM sys.columns
WHERE object_id=OBJECT_ID('dbo.SSP06OPPedidosPlanta')
  AND name IN ('PEDArchivoPDF','PEDArchivoNombre');

SELECT name FROM sys.check_constraints
WHERE parent_object_id=OBJECT_ID('dbo.SSP06OPPedidosPlanta')
  AND name='CK_SSP06OPPedidosPlanta_PDFTamano';
