/* Rutas React de los siete CRUD de Seguridad en la base local Casino. */
SET XACT_ABORT ON;
BEGIN TRY
  BEGIN TRANSACTION;

  IF DB_NAME() <> 'BDADP_CASINO'
    THROW 51010, 'Este script solo se ejecuta en BDADP_CASINO.', 1;

  IF (SELECT COUNT(*) FROM dbo.PROGRAM
      WHERE SistCod=1 AND Modcod=1 AND ProgCod BETWEEN 1 AND 7 AND ProgTipo=1) <> 7
    THROW 51011, 'Falta un programa CRUD 1/1/1-7 de Seguridad o su tipo no es 1.', 1;

  UPDATE P
  SET P.ProgNomGX=R.Ruta
  FROM dbo.PROGRAM P
  INNER JOIN (VALUES
    (1, '/seguridad/empresas'),
    (2, '/seguridad/sistemas'),
    (3, '/seguridad/modulos'),
    (4, '/seguridad/programas'),
    (5, '/seguridad/usuarios'),
    (6, '/seguridad/roles'),
    (7, '/seguridad/usuarios-copia')
  ) R(ProgCod,Ruta) ON R.ProgCod=P.ProgCod
  WHERE P.SistCod=1 AND P.Modcod=1 AND P.ProgCod BETWEEN 1 AND 7;

  COMMIT TRANSACTION;
END TRY
BEGIN CATCH
  IF XACT_STATE() <> 0 ROLLBACK TRANSACTION;
  THROW;
END CATCH;

SELECT SistCod,Modcod,ProgCod,RTRIM(ProgDes) AS Programa,
       RTRIM(ProgNomGX) AS RutaReact
FROM dbo.PROGRAM
WHERE SistCod=1 AND Modcod=1 AND ProgCod BETWEEN 1 AND 7
ORDER BY ProgCod;
