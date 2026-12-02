-- Convierte la identidad global antigua en (GECODEMP, UsuLogin).
-- Una cuenta presente en varias empresas recibe una fila y una copia del hash
-- vigente en cada empresa; la clave se independiza desde esta migración.
SET NOCOUNT ON;
SET XACT_ABORT ON;

IF OBJECT_ID('dbo.USUARIOS','U') IS NULL OR OBJECT_ID('dbo.SEGUSUEMP','U') IS NULL
  OR OBJECT_ID('dbo.SEGUSUCRED','U') IS NULL
  THROW 51010, 'Faltan tablas de identidad de Seguridad.', 1;

IF COL_LENGTH('dbo.USUARIOS','GECODEMP') IS NOT NULL
  AND COL_LENGTH('dbo.SEGUSUCRED','GECODEMP') IS NOT NULL
  AND COLUMNPROPERTY(OBJECT_ID('dbo.USUARIOS'),'GECODEMP','AllowsNull')=0
  AND COLUMNPROPERTY(OBJECT_ID('dbo.SEGUSUCRED'),'GECODEMP','AllowsNull')=0
  AND EXISTS (SELECT 1 FROM sys.key_constraints K WHERE K.parent_object_id=OBJECT_ID('dbo.USUARIOS')
    AND K.type='PK' AND INDEX_COL('dbo.USUARIOS',K.unique_index_id,1)='GECODEMP'
    AND INDEX_COL('dbo.USUARIOS',K.unique_index_id,2)='UsuLogin'
    AND INDEX_COL('dbo.USUARIOS',K.unique_index_id,3) IS NULL)
  AND EXISTS (SELECT 1 FROM sys.key_constraints K WHERE K.parent_object_id=OBJECT_ID('dbo.SEGUSUCRED')
    AND K.type='PK' AND INDEX_COL('dbo.SEGUSUCRED',K.unique_index_id,1)='GECODEMP'
    AND INDEX_COL('dbo.SEGUSUCRED',K.unique_index_id,2)='UsuLogin'
    AND INDEX_COL('dbo.SEGUSUCRED',K.unique_index_id,3) IS NULL)
BEGIN
  SELECT 'La identidad ya está separada por empresa.' AS Estado;
  RETURN;
END;

BEGIN TRY
  BEGIN TRANSACTION;

  IF EXISTS (SELECT 1 FROM dbo.USUARIOS U WHERE NOT EXISTS
    (SELECT 1 FROM dbo.SEGUSUEMP UE WHERE UE.UsuLogin=U.UsuLogin))
    THROW 51011, 'Hay usuarios sin empresa; se requiere resolverlos antes de migrar.', 1;
  IF EXISTS (SELECT 1 FROM dbo.SEGUSUEMP UE WHERE NOT EXISTS
    (SELECT 1 FROM dbo.USUARIOS U WHERE U.UsuLogin=UE.UsuLogin))
    THROW 51012, 'Hay membresías sin usuario; se requiere resolverlas antes de migrar.', 1;
  IF EXISTS (SELECT 1 FROM dbo.SEGUSUCRED C WHERE NOT EXISTS
    (SELECT 1 FROM dbo.USUARIOS U WHERE U.UsuLogin=C.UsuLogin))
    THROW 51013, 'Hay credenciales sin usuario; se requiere resolverlas antes de migrar.', 1;

  IF COL_LENGTH('dbo.USUARIOS','GECODEMP') IS NULL
    ALTER TABLE dbo.USUARIOS ADD GECODEMP decimal(10,0) NULL;
  IF COL_LENGTH('dbo.SEGUSUCRED','GECODEMP') IS NULL
    ALTER TABLE dbo.SEGUSUCRED ADD GECODEMP decimal(10,0) NULL;

  EXEC sp_executesql N'
    UPDATE U SET GECODEMP=(
      SELECT TOP (1) UE.GECODEMP FROM dbo.SEGUSUEMP UE
      WHERE UE.UsuLogin=U.UsuLogin
      ORDER BY UE.EsPrincipal DESC, UE.GECODEMP
    )
    FROM dbo.USUARIOS U WHERE U.GECODEMP IS NULL;

    UPDATE C SET GECODEMP=U.GECODEMP
    FROM dbo.SEGUSUCRED C INNER JOIN dbo.USUARIOS U ON U.UsuLogin=C.UsuLogin
    WHERE C.GECODEMP IS NULL;

    IF EXISTS (SELECT 1 FROM dbo.USUARIOS WHERE GECODEMP IS NULL)
      THROW 51014, ''No se pudo determinar la empresa de todos los usuarios.'', 1;
    IF EXISTS (SELECT 1 FROM dbo.SEGUSUCRED WHERE GECODEMP IS NULL)
      THROW 51015, ''No se pudo determinar la empresa de todas las credenciales.'', 1;
  ';

  IF EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name='FK_SEGUSUEMP_USUARIOS')
    ALTER TABLE dbo.SEGUSUEMP DROP CONSTRAINT FK_SEGUSUEMP_USUARIOS;
  IF EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name='FK_SEGUSUCRED_USUARIOS')
    ALTER TABLE dbo.SEGUSUCRED DROP CONSTRAINT FK_SEGUSUCRED_USUARIOS;
  IF EXISTS (SELECT 1 FROM sys.key_constraints WHERE name='PK_USUARIOS')
    ALTER TABLE dbo.USUARIOS DROP CONSTRAINT PK_USUARIOS;
  IF EXISTS (SELECT 1 FROM sys.key_constraints WHERE name='PK_SEGUSUCRED')
    ALTER TABLE dbo.SEGUSUCRED DROP CONSTRAINT PK_SEGUSUCRED;

  EXEC sp_executesql N'
    INSERT dbo.USUARIOS
      (GECODEMP,UsuLogin,UsuClave,UsuRut,UsuDV,Usunom,UsuCargo,UsuExpira,
       usucrea,UsuNseg,UsuCorreo,UsuEstado,UsuPerfil,UsuTipo)
    SELECT UE.GECODEMP,U.UsuLogin,U.UsuClave,U.UsuRut,U.UsuDV,U.Usunom,
           U.UsuCargo,U.UsuExpira,U.usucrea,U.UsuNseg,U.UsuCorreo,
           U.UsuEstado,U.UsuPerfil,U.UsuTipo
    FROM dbo.SEGUSUEMP UE
    INNER JOIN dbo.USUARIOS U ON U.UsuLogin=UE.UsuLogin
    WHERE U.GECODEMP<>UE.GECODEMP
      AND U.GECODEMP=(SELECT TOP (1) P.GECODEMP FROM dbo.SEGUSUEMP P
        WHERE P.UsuLogin=U.UsuLogin ORDER BY P.EsPrincipal DESC,P.GECODEMP);

    INSERT dbo.SEGUSUCRED
      (GECODEMP,UsuLogin,PasswordSalt,PasswordHash,MigradoDesdeGX,FechaCambio)
    SELECT UE.GECODEMP,C.UsuLogin,C.PasswordSalt,C.PasswordHash,
           C.MigradoDesdeGX,C.FechaCambio
    FROM dbo.SEGUSUEMP UE
    INNER JOIN dbo.SEGUSUCRED C ON C.UsuLogin=UE.UsuLogin
    WHERE C.GECODEMP<>UE.GECODEMP
      AND C.GECODEMP=(SELECT TOP (1) P.GECODEMP FROM dbo.SEGUSUEMP P
        WHERE P.UsuLogin=C.UsuLogin ORDER BY P.EsPrincipal DESC,P.GECODEMP);

    IF EXISTS (SELECT 1 FROM dbo.SEGUSUEMP UE WHERE NOT EXISTS
      (SELECT 1 FROM dbo.USUARIOS U WHERE U.GECODEMP=UE.GECODEMP AND U.UsuLogin=UE.UsuLogin))
      THROW 51016, ''Falta una fila de usuario para una empresa.'', 1;
    IF EXISTS (SELECT 1 FROM dbo.SEGUSUCRED C WHERE NOT EXISTS
      (SELECT 1 FROM dbo.USUARIOS U WHERE U.GECODEMP=C.GECODEMP AND U.UsuLogin=C.UsuLogin))
      THROW 51017, ''Falta el usuario de una credencial.'', 1;
  ';

  ALTER TABLE dbo.USUARIOS ALTER COLUMN GECODEMP decimal(10,0) NOT NULL;
  ALTER TABLE dbo.SEGUSUCRED ALTER COLUMN GECODEMP decimal(10,0) NOT NULL;
  ALTER TABLE dbo.USUARIOS ADD CONSTRAINT PK_USUARIOS PRIMARY KEY (GECODEMP,UsuLogin);
  ALTER TABLE dbo.SEGUSUCRED ADD CONSTRAINT PK_SEGUSUCRED PRIMARY KEY (GECODEMP,UsuLogin);
  ALTER TABLE dbo.SEGUSUEMP ADD CONSTRAINT FK_SEGUSUEMP_USUARIOS
    FOREIGN KEY (GECODEMP,UsuLogin) REFERENCES dbo.USUARIOS (GECODEMP,UsuLogin);
  ALTER TABLE dbo.SEGUSUCRED ADD CONSTRAINT FK_SEGUSUCRED_USUARIOS
    FOREIGN KEY (GECODEMP,UsuLogin) REFERENCES dbo.USUARIOS (GECODEMP,UsuLogin);

  IF OBJECT_ID('dbo.SSP06VWSolicitanteHistorico','V') IS NOT NULL
    EXEC sp_executesql N'CREATE OR ALTER VIEW dbo.SSP06VWSolicitanteHistorico AS
      SELECT S.GECODEMP,S.SOLRut PerRut,U.UsuDV PerDV,
        CONVERT(varchar(130),LTRIM(RTRIM(CONCAT(S.SOLNombres,'' '',S.SOLApellidoPaterno,'' '',S.SOLApellidoMaterno)))) PernombreCom,
        CONVERT(varchar(50),S.SOLEmail) PerEmail,S.DivId,S.SdiId,S.CecId,CASE WHEN S.SOLActivo=1 THEN 1 ELSE 2 END PerEstadoLab
      FROM dbo.SSP06MASolicitante S
      INNER JOIN dbo.USUARIOS U ON U.GECODEMP=S.GECODEMP AND RTRIM(U.UsuLogin)=RTRIM(S.SOLLogin)
      UNION ALL
      SELECT P.GECODEMP,P.PerRut,P.PerDV,CONVERT(varchar(130),RTRIM(P.PernombreCom)),CONVERT(varchar(50),RTRIM(P.PerEmail)),P.DivId,P.SdiId,P.CecId,P.PerEstadoLab
      FROM dbo.FPPersonas P
      WHERE NOT EXISTS (SELECT 1 FROM dbo.SSP06MASolicitante S WHERE S.GECODEMP=P.GECODEMP AND S.SOLRut=P.PerRut);';

  COMMIT TRANSACTION;
END TRY
BEGIN CATCH
  IF XACT_STATE()<>0 ROLLBACK TRANSACTION;
  THROW;
END CATCH;

SELECT (SELECT COUNT(*) FROM dbo.USUARIOS) AS Usuarios,
       (SELECT COUNT(*) FROM dbo.SEGUSUEMP) AS Membresias,
       (SELECT COUNT(*) FROM dbo.SEGUSUCRED) AS Credenciales;
