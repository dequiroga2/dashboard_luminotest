const dotenv = require('dotenv');
dotenv.config();
const mysql = require('mysql2/promise');

async function indexExists(connection, schemaName, tableName, indexName) {
  const [rows] = await connection.query(
    `SELECT 1
     FROM information_schema.STATISTICS
     WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ? AND INDEX_NAME = ?
     LIMIT 1`,
    [schemaName, tableName, indexName]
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

  console.log('Iniciando migracion: clients.email opcional...');

  const emailUniqueExists = await indexExists(connection, schemaName, 'clients', 'email');
  if (emailUniqueExists) {
    await connection.query('ALTER TABLE clients DROP INDEX email');
    console.log('- Indice unico email eliminado');
  } else {
    console.log('- Indice email no existe o ya fue eliminado');
  }

  await connection.query('ALTER TABLE clients MODIFY COLUMN email VARCHAR(150) NULL');
  console.log('- Columna clients.email ahora permite NULL');

  const [desc] = await connection.query('DESCRIBE clients');
  console.table(desc);

  const [idx] = await connection.query('SHOW INDEX FROM clients');
  console.log('Indices actuales de clients:');
  console.table(idx.map((r) => ({
    Key_name: r.Key_name,
    Column_name: r.Column_name,
    Non_unique: r.Non_unique
  })));

  await connection.end();
  console.log('Migracion completada.');
}

main().catch((error) => {
  console.error('Error en migracion:', error);
  process.exit(1);
});
