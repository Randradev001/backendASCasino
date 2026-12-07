SET XACT_ABORT ON;
BEGIN TRANSACTION;
IF OBJECT_ID('dbo.CasinoNotificacion','U') IS NULL
BEGIN
 CREATE TABLE dbo.CasinoNotificacion (
  Id bigint IDENTITY PRIMARY KEY,GECODEMP decimal(10,0) NOT NULL,PEDNumero decimal(10,0) NOT NULL,
  Tipo varchar(30) NOT NULL,CreadoEn datetime2 NOT NULL DEFAULT SYSUTCDATETIME(),
  Clave varchar(160) NULL,FechaEntrega datetime NULL);
 CREATE UNIQUE INDEX UX_CasinoNotificacion_Clave ON dbo.CasinoNotificacion(GECODEMP,Clave) WHERE Clave IS NOT NULL;
 CREATE INDEX IX_CasinoNotificacion_Empresa ON dbo.CasinoNotificacion(GECODEMP,Id DESC);
 CREATE TABLE dbo.CasinoNotificacionLectura (
  GECODEMP decimal(10,0) NOT NULL,UsuLogin varchar(10) NOT NULL,Id bigint NOT NULL,
  LeidoEn datetime2 NOT NULL DEFAULT SYSUTCDATETIME(),PRIMARY KEY(GECODEMP,UsuLogin,Id),
  FOREIGN KEY(Id) REFERENCES dbo.CasinoNotificacion(Id));
END;
COMMIT TRANSACTION;
GO
CREATE OR ALTER TRIGGER dbo.TR_CasinoNotificacion_Pedido ON dbo.SSP06OPPedidosPlanta
AFTER INSERT,UPDATE AS
BEGIN
 SET NOCOUNT ON;
 INSERT dbo.CasinoNotificacion(GECODEMP,PEDNumero,Tipo)
 SELECT I.GECODEMP,I.PEDNumero,
 CASE WHEN I.PedEstadoIngreso=1 THEN 'NUEVO' WHEN I.PedEstadoIngreso=2 THEN 'PREPARACION'
 WHEN I.PedEstadoIngreso=3 THEN 'ENTREGADO' WHEN I.PedEstadoIngreso=5 AND D.PedEstadoIngreso=1 THEN 'RECHAZADO'
 ELSE 'ANULADO' END
 FROM inserted I LEFT JOIN deleted D ON D.GECODEMP=I.GECODEMP AND D.PEDNumero=I.PEDNumero
 WHERE (D.PEDNumero IS NULL OR I.PedEstadoIngreso<>D.PedEstadoIngreso) AND I.PedEstadoIngreso IN(1,2,3);
 IF UPDATE(PEDDescripcion) OR UPDATE(DESTICod) OR UPDATE(CASICod) OR UPDATE(Mot6Cod)
 OR UPDATE(pedfechaEntrega) OR UPDATE(PedHHEntrega) OR UPDATE(PEDArchivoPDF)
 INSERT dbo.CasinoNotificacion(GECODEMP,PEDNumero,Tipo)
 SELECT I.GECODEMP,I.PEDNumero,'MODIFICADO' FROM inserted I JOIN deleted D
 ON D.GECODEMP=I.GECODEMP AND D.PEDNumero=I.PEDNumero
 WHERE I.PedEstadoIngreso=D.PedEstadoIngreso AND I.PedEstadoIngreso IN(0,1,2);
END;
GO
CREATE OR ALTER TRIGGER dbo.TR_CasinoNotificacion_Evaluacion ON dbo.SSP06OPEvalPedidoCasino
AFTER INSERT,UPDATE AS
BEGIN
 SET NOCOUNT ON;
 IF UPDATE(EVPedEvaluacion) OR UPDATE(EvPedObsUsuario)
 INSERT dbo.CasinoNotificacion(GECODEMP,PEDNumero,Tipo)
 SELECT DISTINCT GECODEMP,PEDNumero,'EVALUACION' FROM inserted WHERE EVPEDTipo=1;
END;
GO
SELECT name FROM sys.tables WHERE name IN('CasinoNotificacion','CasinoNotificacionLectura');
