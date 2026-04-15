const dotenv = require('dotenv');
dotenv.config();
const mysql = require('mysql2/promise');

async function columnExists(connection, schemaName, tableName, columnName) {
  const [rows] = await connection.query(
    `SELECT 1
     FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ? AND COLUMN_NAME = ?
     LIMIT 1`,
    [schemaName, tableName, columnName]
  );
  return rows.length > 0;
}

async function main() {
  const connection = await mysql.createConnection({
    host: (process.env.DB_HOST || '').trim(),
    port: (process.env.DB_PORT || '').trim(),
    user: (process.env.DB_USER || '').trim(),
    password: (process.env.DB_PASSWORD || '').trim(),
    database: (process.env.DB_NAME || '').trim(),
    ssl: { rejectUnauthorized: false }
  });

  const schemaName = (process.env.DB_NAME || '').trim();

  console.log('Iniciando eliminación definitiva de clients.email...');

  const exists = await columnExists(connection, schemaName, 'clients', 'email');
  if (!exists) {
    console.log('- La columna clients.email ya no existe');
  } else {
    await connection.query('ALTER TABLE clients DROP COLUMN email');
    console.log('- Columna clients.email eliminada');
  }

  const [desc] = await connection.query('DESCRIBE clients');
  console.table(desc);

  await connection.end();
  console.log('Migración completada.');
}

main().catch((error) => {
  console.error('Error en migración:', error);
  process.exit(1);
});
