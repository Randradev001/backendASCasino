/* Asigna el rol CAS_USER a todas las cuentas de la empresa 6100 en BDADP_CASINO.
   No cambia la plantilla del rol ni las demás asignaciones de cada usuario. */
SET NOCOUNT ON;
SET XACT_ABORT ON;

DECLARE @Empresa decimal(10,0) = 6100;
DECLARE @Rol char(10) = 'CAS_USER';
DECLARE @Agregados int = 0;

BEGIN TRY
  BEGIN TRANSACTION;

  IF DB_NAME() <> 'BDADP_CASINO'
    THROW 51000, 'Este script solo se puede ejecutar en BDADP_CASINO.', 1;

  IF NOT EXISTS (SELECT 1 FROM dbo.UROLES WHERE ROLCod=@Rol)
    THROW 51001, 'No existe el rol CAS_USER.', 1;

  IF NOT EXISTS (SELECT 1 FROM dbo.USUARIOS WHERE GECODEMP=@Empresa)
    THROW 51002, 'La empresa 6100 no tiene usuarios.', 1;

  IF EXISTS (
    SELECT 1 FROM dbo.USUARIOS U
    LEFT JOIN dbo.SEGUSUEMP E ON E.GECODEMP=U.GECODEMP AND E.UsuLogin=U.UsuLogin
    WHERE U.GECODEMP=@Empresa AND E.UsuLogin IS NULL
  )
    THROW 51003, 'Hay usuarios sin cuenta en SEGUSUEMP; no se aplicaron cambios.', 1;

  INSERT INTO dbo.URolesPorUser (GECODEMP,UsuLogin,ROLCod,RXUFecCrea)
  SELECT U.GECODEMP,U.UsuLogin,@Rol,SYSUTCDATETIME()
  FROM dbo.USUARIOS U
  INNER JOIN dbo.SEGUSUEMP E ON E.GECODEMP=U.GECODEMP AND E.UsuLogin=U.UsuLogin
  WHERE U.GECODEMP=@Empresa
    AND NOT EXISTS (
      SELECT 1 FROM dbo.URolesPorUser R WITH (UPDLOCK,HOLDLOCK)
      WHERE R.GECODEMP=U.GECODEMP AND R.UsuLogin=U.UsuLogin AND R.ROLCod=@Rol
    );

  SET @Agregados = @@ROWCOUNT;

  IF EXISTS (
    SELECT 1 FROM dbo.USUARIOS U
    LEFT JOIN dbo.URolesPorUser R
      ON R.GECODEMP=U.GECODEMP AND R.UsuLogin=U.UsuLogin AND R.ROLCod=@Rol
    WHERE U.GECODEMP=@Empresa AND R.UsuLogin IS NULL
  )
    THROW 51004, 'Quedaron usuarios sin CAS_USER; se revierte la asignacion.', 1;

  COMMIT TRANSACTION;
END TRY
BEGIN CATCH
  IF XACT_STATE() <> 0 ROLLBACK TRANSACTION;
  THROW;
END CATCH;

SELECT @Empresa AS Empresa,RTRIM(@Rol) AS Rol,@Agregados AS AsignacionesNuevas,
  (SELECT COUNT(*) FROM dbo.USUARIOS WHERE GECODEMP=@Empresa) AS Usuarios,
  (SELECT COUNT(*) FROM dbo.URolesPorUser WHERE GECODEMP=@Empresa AND ROLCod=@Rol) AS UsuariosConRol,
  (SELECT COUNT(*) FROM dbo.USUARIOS U LEFT JOIN dbo.URolesPorUser R
    ON R.GECODEMP=U.GECODEMP AND R.UsuLogin=U.UsuLogin AND R.ROLCod=@Rol
    WHERE U.GECODEMP=@Empresa AND R.UsuLogin IS NULL) AS UsuariosSinRol;
