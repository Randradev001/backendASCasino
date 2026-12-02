/* Asignación inicial de las tarjetas laterales según los accesos operativos vigentes. */
SET XACT_ABORT ON;
BEGIN TRY
  BEGIN TRANSACTION;

  IF DB_NAME() <> 'BDADP_CASINO'
    THROW 51020, 'Este script solo se ejecuta en BDADP_CASINO.', 1;

  IF (SELECT COUNT(*) FROM dbo.PROGRAM
      WHERE SistCod=2 AND Modcod=2 AND ProgTipo=1
        AND ((ProgCod=1 AND RTRIM(ProgNomGX)='/casino/solicitudes')
          OR (ProgCod=2 AND RTRIM(ProgNomGX)='/casino/pedidos/nuevo')
          OR (ProgCod=3 AND RTRIM(ProgNomGX)='/casino/pedidos/historial'))) <> 3
    THROW 51021, 'Los programas 2/2 no coinciden con las rutas de Casino esperadas.', 1;

  ;WITH AccesosActuales AS (
    SELECT GECODEMP,UsuLogin,1 AS ProgCod FROM dbo.ASIGPROG
    WHERE SistCod=55 AND Modcod=1 AND ProgCod=10
    UNION
    SELECT GECODEMP,UsuLogin,2 FROM dbo.ASIGPROG
    WHERE SistCod=55 AND Modcod=1 AND ProgCod=1
    UNION
    SELECT GECODEMP,UsuLogin,3 FROM dbo.ASIGPROG
    WHERE SistCod=55 AND Modcod=5 AND ProgCod=6
  )
  INSERT INTO dbo.ASIGPROG (GECODEMP,UsuLogin,SistCod,Modcod,ProgCod,ProgUsuC)
  SELECT A.GECODEMP,A.UsuLogin,2,2,A.ProgCod,'MIGRACION'
  FROM AccesosActuales A
  WHERE NOT EXISTS (
    SELECT 1 FROM dbo.ASIGPROG P
    WHERE P.GECODEMP=A.GECODEMP AND RTRIM(P.UsuLogin)=RTRIM(A.UsuLogin)
      AND P.SistCod=2 AND P.Modcod=2 AND P.ProgCod=A.ProgCod
  );

  INSERT INTO dbo.ASIG (GECODEMP,AsigUsu,SistCod,AsigMod,AsigAsig)
  SELECT DISTINCT P.GECODEMP,P.UsuLogin,2,2,'MIGRACION'
  FROM dbo.ASIGPROG P
  WHERE P.SistCod=2 AND P.Modcod=2
    AND NOT EXISTS (
      SELECT 1 FROM dbo.ASIG M
      WHERE M.GECODEMP=P.GECODEMP AND RTRIM(M.AsigUsu)=RTRIM(P.UsuLogin)
        AND M.SistCod=2 AND M.AsigMod=2
    );

  INSERT INTO dbo.ASIGSIST (GECODEMP,AsgSisLogin,SistCod)
  SELECT DISTINCT P.GECODEMP,P.UsuLogin,2
  FROM dbo.ASIGPROG P
  WHERE P.GECODEMP>0 AND P.SistCod=2 AND P.Modcod=2
    AND NOT EXISTS (
      SELECT 1 FROM dbo.ASIGSIST S
      WHERE S.GECODEMP=P.GECODEMP AND RTRIM(S.AsgSisLogin)=RTRIM(P.UsuLogin)
        AND S.SistCod=2
    );

  COMMIT TRANSACTION;
END TRY
BEGIN CATCH
  IF XACT_STATE() <> 0 ROLLBACK TRANSACTION;
  THROW;
END CATCH;

SELECT P.SistCod,P.Modcod,P.ProgCod,RTRIM(P.ProgDes) Programa,
  RTRIM(P.ProgNomGX) Ruta,
  (SELECT COUNT(*) FROM dbo.ASIGPROG A
   WHERE A.SistCod=P.SistCod AND A.Modcod=P.Modcod AND A.ProgCod=P.ProgCod) Asignaciones
FROM dbo.PROGRAM P
WHERE P.SistCod=2 AND P.Modcod=2 AND P.ProgCod IN (1,2,3)
ORDER BY P.ProgCod;
