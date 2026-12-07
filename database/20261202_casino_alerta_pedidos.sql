SET XACT_ABORT ON;
BEGIN TRANSACTION;

IF COL_LENGTH('dbo.SSP06OPPedidosPlanta', 'PEDAlerta') IS NULL
  ALTER TABLE dbo.SSP06OPPedidosPlanta ADD PEDAlerta smallint NULL;

IF COL_LENGTH('dbo.SSP06OPPedidosPlanta', 'PEDComenAlert') IS NULL
  ALTER TABLE dbo.SSP06OPPedidosPlanta ADD PEDComenAlert varchar(100) NULL;

IF COL_LENGTH('dbo.SSP06OPPedidosPlanta', 'PEDLogAlerta') IS NULL
  ALTER TABLE dbo.SSP06OPPedidosPlanta ADD PEDLogAlerta datetime NULL;

EXEC(N'UPDATE dbo.SSP06OPPedidosPlanta SET PEDAlerta=0 WHERE PEDAlerta IS NULL');

IF NOT EXISTS (
  SELECT 1 FROM sys.default_constraints
  WHERE parent_object_id=OBJECT_ID('dbo.SSP06OPPedidosPlanta')
    AND parent_column_id=COLUMNPROPERTY(OBJECT_ID('dbo.SSP06OPPedidosPlanta'),'PEDAlerta','ColumnId')
)
  ALTER TABLE dbo.SSP06OPPedidosPlanta
    ADD CONSTRAINT DF_SSP06OPPedidosPlanta_PEDAlerta DEFAULT (0) FOR PEDAlerta;

COMMIT TRANSACTION;

SELECT name,TYPE_NAME(user_type_id) AS data_type,max_length,is_nullable
FROM sys.columns
WHERE object_id=OBJECT_ID('dbo.SSP06OPPedidosPlanta')
  AND name IN ('PEDAlerta','PEDComenAlert','PEDLogAlerta');
