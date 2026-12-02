SET XACT_ABORT ON;
BEGIN TRANSACTION;

/* Los tres programas existentes del sistema Dashboard controlan Navigation. */
IF NOT EXISTS (SELECT 1 FROM dbo.SISTEMAS WHERE SistCod=2)
  INSERT INTO dbo.SISTEMAS (SistCod,SistNombre,SistFecCrea,SistVersion,SistFAIcons)
  VALUES (2,'Dashboard',GETDATE(),0,NULL);

IF NOT EXISTS (SELECT 1 FROM dbo.MODULOS WHERE SistCod=2 AND Modcod=1)
  INSERT INTO dbo.MODULOS (SistCod,Modcod,ModTipo,Modprg,ModDes,ModFcrea,ModVersion,ModFAIcons)
  VALUES (2,1,1,'ID0201','Gestion',GETDATE(),0,NULL);

IF EXISTS (SELECT 1 FROM dbo.PROGRAM WHERE SistCod=2 AND Modcod=1 AND ProgCod=1)
  UPDATE dbo.PROGRAM SET ProgDes='Dashboard administrativo',ProgTipo=1,
    ProgNomGX='/dashboard/default',ProgIDmenu='ID020101',ProgTarget=''
  WHERE SistCod=2 AND Modcod=1 AND ProgCod=1;
ELSE
  INSERT INTO dbo.PROGRAM (SistCod,Modcod,ProgCod,ProgDes,ProgFcrea,ProgTipo,ProgNomGX,ProgIDmenu,ProgTarget)
  VALUES (2,1,1,'Dashboard administrativo',GETDATE(),1,'/dashboard/default','ID020101','');

IF EXISTS (SELECT 1 FROM dbo.PROGRAM WHERE SistCod=2 AND Modcod=1 AND ProgCod=2)
  UPDATE dbo.PROGRAM SET ProgDes='Dashboard de mis pedidos',ProgTipo=1,
    ProgNomGX='/dashboard/mis-pedidos',ProgIDmenu='ID020102',ProgTarget=''
  WHERE SistCod=2 AND Modcod=1 AND ProgCod=2;
ELSE
  INSERT INTO dbo.PROGRAM (SistCod,Modcod,ProgCod,ProgDes,ProgFcrea,ProgTipo,ProgNomGX,ProgIDmenu,ProgTarget)
  VALUES (2,1,2,'Dashboard de mis pedidos',GETDATE(),1,'/dashboard/mis-pedidos','ID020102','');

IF EXISTS (SELECT 1 FROM dbo.PROGRAM WHERE SistCod=2 AND Modcod=1 AND ProgCod=3)
  UPDATE dbo.PROGRAM SET ProgDes='Dashboard del casino',ProgTipo=1,
    ProgNomGX='/dashboard/casino',ProgIDmenu='ID020103',ProgTarget=''
  WHERE SistCod=2 AND Modcod=1 AND ProgCod=3;
ELSE
  INSERT INTO dbo.PROGRAM (SistCod,Modcod,ProgCod,ProgDes,ProgFcrea,ProgTipo,ProgNomGX,ProgIDmenu,ProgTarget)
  VALUES (2,1,3,'Dashboard del casino',GETDATE(),1,'/dashboard/casino','ID020103','');

/* Fotografía inicial de los permisos vigentes; las futuras asignaciones son independientes. */
;WITH Grants AS (
  SELECT CAST(0 AS decimal(18,0)) GECODEMP, CAST('ADMINFULL' AS char(10)) UsuLogin, 1 ProgCod
  WHERE EXISTS (SELECT 1 FROM dbo.URolesPorUser WHERE RTRIM(ROLCod)='ADMINFULL')
  UNION
  SELECT GECODEMP,UsuLogin,2 FROM dbo.ASIGPROG
  WHERE SistCod=55 AND Modcod=1 AND ProgCod=1
  UNION
  SELECT GECODEMP,UsuLogin,3 FROM dbo.ASIGPROG
  WHERE SistCod=55 AND Modcod=1 AND ProgCod=10
)
INSERT INTO dbo.ASIGPROG (GECODEMP,UsuLogin,SistCod,Modcod,ProgCod,ProgUsuC)
SELECT G.GECODEMP,G.UsuLogin,2,1,G.ProgCod,'MIGRACION'
FROM Grants G
WHERE NOT EXISTS (
  SELECT 1 FROM dbo.ASIGPROG A
  WHERE A.GECODEMP=G.GECODEMP AND RTRIM(A.UsuLogin)=RTRIM(G.UsuLogin)
    AND A.SistCod=2 AND A.Modcod=1 AND A.ProgCod=G.ProgCod
);

INSERT INTO dbo.ASIG (GECODEMP,AsigUsu,SistCod,AsigMod,AsigAsig)
SELECT DISTINCT A.GECODEMP,A.UsuLogin,2,1,'MIGRACION'
FROM dbo.ASIGPROG A
WHERE A.SistCod=2 AND A.Modcod=1
  AND NOT EXISTS (
    SELECT 1 FROM dbo.ASIG M WHERE M.GECODEMP=A.GECODEMP
      AND RTRIM(M.AsigUsu)=RTRIM(A.UsuLogin) AND M.SistCod=2 AND M.AsigMod=1
  );

INSERT INTO dbo.ASIGSIST (GECODEMP,AsgSisLogin,SistCod)
SELECT DISTINCT A.GECODEMP,A.UsuLogin,2
FROM dbo.ASIGPROG A
WHERE A.GECODEMP>0 AND A.SistCod=2 AND A.Modcod=1
  AND NOT EXISTS (
    SELECT 1 FROM dbo.ASIGSIST S WHERE S.GECODEMP=A.GECODEMP
      AND RTRIM(S.AsgSisLogin)=RTRIM(A.UsuLogin) AND S.SistCod=2
  );

COMMIT TRANSACTION;

SELECT P.SistCod,P.Modcod,P.ProgCod,RTRIM(P.ProgDes) Programa,
  RTRIM(P.ProgNomGX) Llamado,
  (SELECT COUNT(*) FROM dbo.ASIGPROG A
   WHERE A.SistCod=P.SistCod AND A.Modcod=P.Modcod AND A.ProgCod=P.ProgCod) Asignaciones
FROM dbo.PROGRAM P
WHERE P.SistCod=2 AND P.Modcod=1 AND P.ProgCod IN (1,2,3)
ORDER BY P.ProgCod;
