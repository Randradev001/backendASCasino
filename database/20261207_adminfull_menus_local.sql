-- Catálogo vigente de Seguridad y Dashboard; permisos heredados del rol.
SET XACT_ABORT ON;
BEGIN TRY
  BEGIN TRANSACTION;
  IF DB_NAME()<>'BDADP_CASINO' THROW 51000,'Base incorrecta.',1;
  IF NOT EXISTS(SELECT 1 FROM dbo.UROLES WHERE RTRIM(ROLCod)='ADMINFULL')
    THROW 51001,'Falta el rol ADMINFULL.',1;

  INSERT dbo.SISTEMAS(SistCod,SistNombre,SistFecCrea,SistVersion)
  SELECT V.Cod,V.Nombre,GETDATE(),1 FROM (VALUES(1,'Seguridad'),(2,'Dashboard')) V(Cod,Nombre)
  WHERE NOT EXISTS(SELECT 1 FROM dbo.SISTEMAS S WHERE S.SistCod=V.Cod);

  INSERT dbo.MODULOS(SistCod,Modcod,ModTipo,ModDes,ModFcrea,ModVersion)
  SELECT V.Sistema,V.Modulo,1,V.Nombre,GETDATE(),1
  FROM (VALUES(1,1,'Administración'),(2,1,'Gestion'),(2,2,'Accesos directos')) V(Sistema,Modulo,Nombre)
  WHERE NOT EXISTS(SELECT 1 FROM dbo.MODULOS M WHERE M.SistCod=V.Sistema AND M.Modcod=V.Modulo);

  DECLARE @Programas TABLE(Sistema int,Modulo int,Programa int,Nombre varchar(100),Ruta varchar(100));
  INSERT @Programas VALUES
  (1,1,1,'Empresas','/seguridad/empresas'),
  (1,1,2,'Sistemas','/seguridad/sistemas'),
  (1,1,3,'Módulos','/seguridad/modulos'),
  (1,1,4,'Programas','/seguridad/programas'),
  (1,1,5,'Usuarios','/seguridad/usuarios'),
  (1,1,6,'Roles','/seguridad/roles'),
  (1,1,7,'Usuarios por empresa','/seguridad/usuarios-copia'),
  (2,1,1,'Dashboard administrativo','/dashboard/default'),
  (2,1,2,'Dashboard de mis pedidos','/dashboard/mis-pedidos'),
  (2,1,3,'Dashboard del casino','/dashboard/casino'),
  (2,2,1,'Ver solicitudes','/casino/solicitudes'),
  (2,2,2,'Nuevo pedido','/casino/pedidos/nuevo'),
  (2,2,3,'Historial de pedidos','/casino/pedidos/historial');

  IF EXISTS(SELECT 1 FROM dbo.PROGRAM P JOIN @Programas V ON P.SistCod=V.Sistema AND P.Modcod=V.Modulo AND P.ProgCod=V.Programa WHERE RTRIM(ISNULL(P.ProgNomGX,''))<>V.Ruta)
    THROW 51002,'Existe un programa con otro destino; revisar antes de regularizar.',1;

  INSERT dbo.PROGRAM(SistCod,Modcod,ProgCod,ProgDes,ProgFcrea,ProgTipo,ProgNomGX,ProgIDmenu,ProgTarget)
  SELECT V.Sistema,V.Modulo,V.Programa,V.Nombre,GETDATE(),1,V.Ruta,
    CONCAT('ID',RIGHT('00'+CAST(V.Sistema AS varchar(2)),2),RIGHT('00'+CAST(V.Modulo AS varchar(2)),2),RIGHT('00'+CAST(V.Programa AS varchar(2)),2)),''
  FROM @Programas V WHERE NOT EXISTS(SELECT 1 FROM dbo.PROGRAM P WHERE P.SistCod=V.Sistema AND P.Modcod=V.Modulo AND P.ProgCod=V.Programa);

  INSERT dbo.ASIGPROG(GECODEMP,UsuLogin,SistCod,Modcod,ProgCod,ProgUsuC)
  SELECT 0,'ADMINFULL',V.Sistema,V.Modulo,V.Programa,'MIGRACION' FROM @Programas V
  WHERE NOT EXISTS(SELECT 1 FROM dbo.ASIGPROG A WHERE A.GECODEMP=0 AND RTRIM(A.UsuLogin)='ADMINFULL' AND A.SistCod=V.Sistema AND A.Modcod=V.Modulo AND A.ProgCod=V.Programa);

  INSERT dbo.ASIG(GECODEMP,AsigUsu,SistCod,AsigMod,AsigAsig)
  SELECT DISTINCT 0,'ADMINFULL',V.Sistema,V.Modulo,'MIGRACION' FROM @Programas V
  WHERE NOT EXISTS(SELECT 1 FROM dbo.ASIG A WHERE A.GECODEMP=0 AND RTRIM(A.AsigUsu)='ADMINFULL' AND A.SistCod=V.Sistema AND A.AsigMod=V.Modulo);

  INSERT dbo.ASIGSIST(GECODEMP,AsgSisLogin,SistCod)
  SELECT DISTINCT 0,'ADMINFULL',V.Sistema FROM @Programas V
  WHERE NOT EXISTS(SELECT 1 FROM dbo.ASIGSIST A WHERE A.GECODEMP=0 AND RTRIM(A.AsgSisLogin)='ADMINFULL' AND A.SistCod=V.Sistema);
  COMMIT TRANSACTION;
END TRY
BEGIN CATCH
  IF XACT_STATE()<>0 ROLLBACK TRANSACTION;
  THROW;
END CATCH;

SELECT P.SistCod,P.Modcod,P.ProgCod,RTRIM(P.ProgDes) Programa,RTRIM(P.ProgNomGX) Ruta
FROM dbo.PROGRAM P JOIN dbo.ASIGPROG A ON A.SistCod=P.SistCod AND A.Modcod=P.Modcod AND A.ProgCod=P.ProgCod
WHERE A.GECODEMP=0 AND RTRIM(A.UsuLogin)='ADMINFULL' AND P.SistCod IN(1,2)
ORDER BY P.SistCod,P.Modcod,P.ProgCod;
