/* Habilita el historial completo de pedidos Casino para la cuenta indicada de 6100.
   El permiso 55/5/6 permite consultar los pedidos de toda la empresa. */
SET NOCOUNT ON;
SET XACT_ABORT ON;

DECLARE @Empresa decimal(10,0) = 6100;
DECLARE @Login char(10) = '10804742';
DECLARE @Correo varchar(50) = 'nguajardo@agrosuper.com';
DECLARE @Agregados int = 0;

BEGIN TRY
  BEGIN TRANSACTION;

  IF DB_NAME() <> 'BDADP_CASINO'
    THROW 51000, 'Este script solo se puede ejecutar en BDADP_CASINO.', 1;

  IF NOT EXISTS (
    SELECT 1 FROM dbo.USUARIOS U
    INNER JOIN dbo.SEGUSUEMP E ON E.GECODEMP=U.GECODEMP AND E.UsuLogin=U.UsuLogin
    WHERE U.GECODEMP=@Empresa AND U.UsuLogin=@Login AND E.UsuEstado=1
      AND LOWER(RTRIM(U.UsuCorreo))=LOWER(@Correo)
  )
    THROW 51001, 'La cuenta activa indicada no existe en la empresa 6100.', 1;

  IF NOT EXISTS (
    SELECT 1 FROM dbo.PROGRAM
    WHERE SistCod=55 AND Modcod=5 AND ProgCod=6 AND ProgTipo=1
  )
    THROW 51002, 'No existe el programa de historial 55/5/6.', 1;

  IF NOT EXISTS (
    SELECT 1 FROM dbo.ASIGPROG WITH (UPDLOCK,HOLDLOCK)
    WHERE GECODEMP=@Empresa AND UsuLogin=@Login
      AND SistCod=55 AND Modcod=5 AND ProgCod=6
  )
  BEGIN
    INSERT dbo.ASIGPROG(GECODEMP,UsuLogin,SistCod,Modcod,ProgCod,ProgUsuC)
    VALUES(@Empresa,@Login,55,5,6,'MIGRACION');
    SET @Agregados = 1;
  END;

  COMMIT TRANSACTION;
END TRY
BEGIN CATCH
  IF XACT_STATE() <> 0 ROLLBACK TRANSACTION;
  THROW;
END CATCH;

SELECT @Empresa Empresa,RTRIM(@Login) Usuario,@Agregados AsignacionesNuevas,
  (SELECT COUNT(*) FROM dbo.ASIGPROG
    WHERE GECODEMP=@Empresa AND UsuLogin=@Login
      AND SistCod=55 AND Modcod=5 AND ProgCod=6) PermisoHistorial;
