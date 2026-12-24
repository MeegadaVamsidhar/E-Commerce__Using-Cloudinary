const fs = require('fs');
const path = require('path');
const dotenv = require('dotenv');
const { closeSqlPool, getSqlPool } = require('../config/sqlServer');

dotenv.config({ path: path.resolve(__dirname, '../.env') });
dotenv.config({ path: path.resolve(__dirname, '../.env.local') });
dotenv.config({ path: path.resolve(__dirname, '../../.env') });
dotenv.config({ path: path.resolve(__dirname, '../../.env.local') });

async function migrateSqlSchema() {
  const pool = await getSqlPool();
  const migrationFiles = [
    '001_initial_schema.sql',
    '002_data_migration_history.sql',
  ];

  for (const file of migrationFiles) {
    const migrationPath = path.resolve(__dirname, '../migrations', file);
    const migrationSql = fs.readFileSync(migrationPath, 'utf8');
    await pool.request().batch(migrationSql);
  }

  console.log(
    `Applied ${migrationFiles.length} ShopNova SQL Server schema migrations.`,
  );
}

migrateSqlSchema()
  .catch((error) => {
    console.error(`SQL Server schema migration failed: ${error.message}`);
    process.exitCode = 1;
  })
  .finally(closeSqlPool);
