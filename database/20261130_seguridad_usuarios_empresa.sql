-- APERP 1/1/7: mismo CRUD de usuarios con empresa destino explícita.
-- Revisar la consulta final antes de publicar el menú en cada ambiente.
SET XACT_ABORT ON;
IF COL_LENGTH('dbo.USUARIOS','GECODEMP') IS NULL
  OR COL_LENGTH('dbo.SEGUSUCRED','GECODEMP') IS NULL
  OR COLUMNPROPERTY(OBJECT_ID('dbo.USUARIOS'),'GECODEMP','AllowsNull')=1
  OR COLUMNPROPERTY(OBJECT_ID('dbo.SEGUSUCRED'),'GECODEMP','AllowsNull')=1
  OR NOT EXISTS (SELECT 1 FROM sys.key_constraints K WHERE K.parent_object_id=OBJECT_ID('dbo.USUARIOS')
    AND K.type='PK' AND INDEX_COL('dbo.USUARIOS',K.unique_index_id,1)='GECODEMP'
    AND INDEX_COL('dbo.USUARIOS',K.unique_index_id,2)='UsuLogin')
  THROW 51000, 'Primero se requiere la migración multiempresa de USUARIOS y SEGUSUCRED.', 1;
BEGIN TRANSACTION;

IF EXISTS (SELECT 1 FROM dbo.SISTEMAS WHERE SistCod=1 AND RTRIM(ISNULL(SistNombre,'')) <> 'Seguridad')
  THROW 51001, 'El sistema 1 pertenece a otro catálogo; revisar antes de migrar.', 1;

IF NOT EXISTS (SELECT 1 FROM dbo.SISTEMAS WHERE SistCod=1)
  INSERT dbo.SISTEMAS (SistCod,SistNombre,SistFecCrea,SistVersion)
  VALUES (1,'Seguridad',GETDATE(),1);

IF NOT EXISTS (SELECT 1 FROM dbo.MODULOS WHERE SistCod=1 AND Modcod=1)
  INSERT dbo.MODULOS (SistCod,Modcod,ModTipo,ModDes,ModFcrea,ModVersion)
  VALUES (1,1,1,'Administración',GETDATE(),1);

IF EXISTS (
  SELECT 1 FROM dbo.PROGRAM
  WHERE SistCod=1 AND Modcod=1 AND ProgCod=7
    AND RTRIM(ISNULL(ProgNomGX, '')) <> '/seguridad/usuarios-copia'
)
  THROW 51002, 'El programa 1/1/7 ya tiene otro destino; revisar antes de migrar.', 1;

IF NOT EXISTS (SELECT 1 FROM dbo.PROGRAM WHERE SistCod=1 AND Modcod=1 AND ProgCod=7)
  INSERT dbo.PROGRAM (SistCod,Modcod,ProgCod,ProgDes,ProgFcrea,ProgTipo,ProgNomGX,ProgIDmenu,ProgTarget)
  VALUES (1,1,7,'Usuarios por empresa',GETDATE(),1,'/seguridad/usuarios-copia','ID010107','');

IF EXISTS (SELECT 1 FROM dbo.UROLES WHERE RTRIM(ROLCod)='ADMINFULL')
BEGIN
  IF NOT EXISTS (SELECT 1 FROM dbo.ASIGSIST WHERE GECODEMP=0 AND RTRIM(AsgSisLogin)='ADMINFULL' AND SistCod=1)
    INSERT dbo.ASIGSIST (GECODEMP,AsgSisLogin,SistCod) VALUES (0,'ADMINFULL',1);
  IF NOT EXISTS (SELECT 1 FROM dbo.ASIG WHERE GECODEMP=0 AND RTRIM(AsigUsu)='ADMINFULL' AND SistCod=1 AND AsigMod=1)
    INSERT dbo.ASIG (GECODEMP,AsigUsu,SistCod,AsigMod,AsigAsig) VALUES (0,'ADMINFULL',1,1,'MIGRACION');
  IF NOT EXISTS (
    SELECT 1 FROM dbo.ASIGPROG
    WHERE GECODEMP=0 AND RTRIM(UsuLogin)='ADMINFULL' AND SistCod=1 AND Modcod=1 AND ProgCod=7
  )
    INSERT dbo.ASIGPROG (GECODEMP,UsuLogin,SistCod,Modcod,ProgCod,ProgUsuC)
    VALUES (0,'ADMINFULL',1,1,7,'MIGRACION');
END;

COMMIT TRANSACTION;

SELECT P.SistCod,P.Modcod,P.ProgCod,RTRIM(P.ProgDes) AS ProgDes,
       RTRIM(P.ProgNomGX) AS ProgNomGX,A.GECODEMP,RTRIM(A.UsuLogin) AS UsuLogin
FROM dbo.PROGRAM P
LEFT JOIN dbo.ASIGPROG A ON A.SistCod=P.SistCod AND A.Modcod=P.Modcod AND A.ProgCod=P.ProgCod
WHERE P.SistCod=1 AND P.Modcod=1 AND P.ProgCod=7;
