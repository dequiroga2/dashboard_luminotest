const dotenv = require('dotenv');
dotenv.config();
const mysql = require('mysql2/promise');

async function columnExists(connection, tableName, columnName, schemaName) {
  const [rows] = await connection.query(
    `SELECT 1
     FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ? AND COLUMN_NAME = ?
     LIMIT 1`,
    [schemaName, tableName, columnName]
  );
  return rows.length > 0;
}

async function addColumnIfMissing(connection, schemaName, tableName, columnName, definition) {
  const exists = await columnExists(connection, tableName, columnName, schemaName);
  if (exists) {
    console.log(`- ${tableName}.${columnName} ya existe`);
    return;
  }

  await connection.query(`ALTER TABLE ${tableName} ADD COLUMN ${columnName} ${definition}`);
  console.log(`- Columna agregada: ${tableName}.${columnName}`);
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

  console.log('Iniciando migracion segura clients => companies model...');

  await addColumnIfMissing(connection, schemaName, 'clients', 'company_name', 'VARCHAR(200) NULL AFTER name');
  await addColumnIfMissing(connection, schemaName, 'clients', 'legal_name', 'VARCHAR(200) NULL AFTER company_name');
  await addColumnIfMissing(connection, schemaName, 'clients', 'nit', 'VARCHAR(50) NULL AFTER legal_name');
  await addColumnIfMissing(connection, schemaName, 'clients', 'is_active', 'TINYINT(1) NOT NULL DEFAULT 1 AFTER nit');

  const [result] = await connection.query(`
    UPDATE clients
    SET company_name = name
    WHERE company_name IS NULL OR TRIM(company_name) = ''
  `);

  console.log(`- company_name rellenado desde name en ${result.affectedRows} registros`);

  const [samples] = await connection.query(`
    SELECT id, name, company_name, legal_name, nit, is_active, email
    FROM clients
    ORDER BY created_at DESC
    LIMIT 10
  `);

  console.log('Muestra de clients despues de migracion:');
  console.table(samples);

  await connection.end();
  console.log('Migracion completada.');
}

main().catch((error) => {
  console.error('Error en migracion:', error);
  process.exit(1);
});
