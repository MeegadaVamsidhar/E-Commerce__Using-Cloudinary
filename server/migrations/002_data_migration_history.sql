SET XACT_ABORT ON;
BEGIN TRANSACTION;

DECLARE @lockResult int;
EXEC @lockResult = sys.sp_getapplock
  @Resource = N'ShopNovaSchemaMigrations',
  @LockMode = N'Exclusive',
  @LockOwner = N'Transaction',
  @LockTimeout = 30000;

IF @lockResult < 0
  THROW 50001, 'Could not acquire the ShopNova schema migration lock.', 1;

IF NOT EXISTS (SELECT 1 FROM dbo.SchemaMigrations WHERE Version = 2)
BEGIN
  IF OBJECT_ID(N'dbo.DataMigrationRuns', N'U') IS NULL
  BEGIN
    CREATE TABLE dbo.DataMigrationRuns (
      MigrationKey varchar(100) NOT NULL CONSTRAINT PK_DataMigrationRuns PRIMARY KEY,
      SourceDatabase nvarchar(300) NOT NULL,
      CompletedAt datetime2(3) NOT NULL CONSTRAINT DF_DataMigrationRuns_CompletedAt DEFAULT SYSUTCDATETIME(),
      CountsJson nvarchar(max) NOT NULL,
      CONSTRAINT CK_DataMigrationRuns_CountsJson CHECK (ISJSON(CountsJson) = 1)
    );
  END;

  INSERT INTO dbo.SchemaMigrations (Version) VALUES (2);
END;

COMMIT TRANSACTION;
