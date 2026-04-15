const dotenv = require('C:\\Users\\david\\Documents\\Cotizaciones LUMINOTEST\\App\\luminotest_dashboard\\node_modules\\dotenv');
dotenv.config({ path: 'C:\\Users\\david\\Documents\\Cotizaciones LUMINOTEST\\App\\luminotest_dashboard\\.env' });
const mysql = require('C:\\Users\\david\\Documents\\Cotizaciones LUMINOTEST\\App\\luminotest_backend\\node_modules\\mysql2\\promise');

async function main() {
  const connection = await mysql.createConnection({
    host: (process.env.DB_HOST || '').trim(),
    port: (process.env.DB_PORT || '').trim(),
    user: (process.env.DB_USER || '').trim(),
    password: (process.env.DB_PASSWORD || '').trim(),
    database: (process.env.DB_NAME || '').trim(),
    ssl: { rejectUnauthorized: false }
  });

  console.log('Conectado. Verificando columna id de products_catalog...');

  const [rows] = await connection.query('SHOW CREATE TABLE products_catalog');
  const ddl = rows[0]['Create Table'];
  console.log('\n--- DDL actual ---');
  console.log(ddl);

  if (ddl.includes('AUTO_INCREMENT')) {
    console.log('\n✓ El campo id ya tiene AUTO_INCREMENT. No se requiere ningún cambio.');
  } else {
    console.log('\n⚠ El campo id NO tiene AUTO_INCREMENT. Aplicando fix...');

    // Disable FK checks, alter, re-enable
    await connection.query('SET FOREIGN_KEY_CHECKS = 0');
    await connection.query(
      'ALTER TABLE products_catalog MODIFY COLUMN id INT NOT NULL AUTO_INCREMENT'
    );
    await connection.query('SET FOREIGN_KEY_CHECKS = 1');
    console.log('✓ ALTER TABLE ejecutado correctamente. El campo id ahora es AUTO_INCREMENT.');
  }

  await connection.end();
}

main().catch(err => {
  console.error('Error:', err);
  process.exit(1);
});
