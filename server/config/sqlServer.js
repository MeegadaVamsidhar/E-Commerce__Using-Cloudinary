const sql = require('mssql/msnodesqlv8');

let poolPromise;

function getSqlPool() {
  const connectionString = process.env.SQL_CONNECTION_STRING;
  if (!connectionString) {
    throw new Error('SQL_CONNECTION_STRING is not configured.');
  }

  if (!poolPromise) {
    poolPromise = new sql.ConnectionPool({ connectionString })
      .connect()
      .catch((error) => {
        poolPromise = undefined;
        throw error;
      });
  }

  return poolPromise;
}

async function closeSqlPool() {
  if (!poolPromise) return;

  const pool = await poolPromise;
  poolPromise = undefined;
  await pool.close();
}

module.exports = { sql, getSqlPool, closeSqlPool };
