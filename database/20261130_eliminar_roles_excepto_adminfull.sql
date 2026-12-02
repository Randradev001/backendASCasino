/*
  Elimina todos los roles salvo ADMINFULL en BDADP_CASINO.
  Ejecutar solo en la base de datos deseada. No elimina usuarios ni sus permisos
  directos (GECODEMP > 0); sí elimina membresías y plantillas de los roles borrados.
*/
SET XACT_ABORT ON;
BEGIN TRY
  BEGIN TRANSACTION;

  IF DB_NAME() <> 'BDADP_CASINO'
    THROW 51001, 'El script solo se ejecuta en BDADP_CASINO.', 1;

  IF NOT EXISTS (
    SELECT 1 FROM dbo.UROLES
    WHERE UPPER(LTRIM(RTRIM(ROLCod))) = 'ADMINFULL'
  )
    THROW 51000, 'No existe ADMINFULL; se cancela la eliminacion de roles.', 1;

  DECLARE @RolesAEliminar TABLE (ROLCod char(10) PRIMARY KEY);
  INSERT INTO @RolesAEliminar (ROLCod)
  SELECT ROLCod FROM dbo.UROLES
  WHERE UPPER(LTRIM(RTRIM(ROLCod))) <> 'ADMINFULL';

  SELECT RTRIM(R.ROLCod) AS Rol,
    (SELECT COUNT(*) FROM dbo.URolesPorUser U WHERE U.ROLCod=R.ROLCod) AS Usuarios,
    (SELECT COUNT(*) FROM dbo.ASIGPROG P WHERE P.GECODEMP=0 AND P.UsuLogin=R.ROLCod) AS Programas
  FROM @RolesAEliminar R
  ORDER BY R.ROLCod;

  DELETE A FROM dbo.ASIGPROG1 A
  INNER JOIN @RolesAEliminar R ON A.UsuLogin=R.ROLCod
  WHERE A.GECODEMP=0;

  DELETE A FROM dbo.ASIGPROG A
  INNER JOIN @RolesAEliminar R ON A.UsuLogin=R.ROLCod
  WHERE A.GECODEMP=0;

  DELETE A FROM dbo.ASIG A
  INNER JOIN @RolesAEliminar R
    ON LTRIM(RTRIM(REPLACE(A.AsigUsu,CHAR(160),' ')))=RTRIM(R.ROLCod)
  WHERE A.GECODEMP=0;

  DELETE A FROM dbo.ASIGSIST A
  INNER JOIN @RolesAEliminar R ON A.AsgSisLogin=R.ROLCod
  WHERE A.GECODEMP=0;

  DELETE U FROM dbo.URolesPorUser U
  INNER JOIN @RolesAEliminar R ON U.ROLCod=R.ROLCod;

  DELETE R FROM dbo.UROLES R
  INNER JOIN @RolesAEliminar D ON R.ROLCod=D.ROLCod;

  COMMIT TRANSACTION;
END TRY
BEGIN CATCH
  IF XACT_STATE() <> 0 ROLLBACK TRANSACTION;
  THROW;
END CATCH;

SELECT RTRIM(ROLCod) AS RolConservado FROM dbo.UROLES ORDER BY ROLCod;
