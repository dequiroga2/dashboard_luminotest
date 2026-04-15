const dotenv = require('C:\\Users\\david\\Documents\\Cotizaciones LUMINOTEST\\App\\luminotest_dashboard\\node_modules\\dotenv');
dotenv.config({ path: 'C:\\Users\\david\\Documents\\Cotizaciones LUMINOTEST\\App\\luminotest_dashboard\\.env' });
const mysql = require('C:\\Users\\david\\Documents\\Cotizaciones LUMINOTEST\\App\\luminotest_backend\\node_modules\\mysql2\\promise');

async function main() {
    const c = await mysql.createConnection({
        host: (process.env.DB_HOST || '').trim(),
        port: (process.env.DB_PORT || '').trim(),
        user: (process.env.DB_USER || '').trim(),
        password: (process.env.DB_PASSWORD || '').trim(),
        database: (process.env.DB_NAME || '').trim(),
        ssl: { rejectUnauthorized: false }
    });

    console.log('1. Eliminando columna "valor" de retilap_tests...');
    await c.execute('ALTER TABLE retilap_tests DROP COLUMN valor');
    console.log('   ✓ Eliminada.');

    console.log('2. Eliminando columna "base_price" de tests_catalog...');
    await c.execute('ALTER TABLE tests_catalog DROP COLUMN base_price');
    console.log('   ✓ Eliminada.');

    // Verificación
    const [rt] = await c.execute('DESCRIBE retilap_tests');
    console.log('\nEsquema final de retilap_tests:');
    console.table(rt.map(r => ({ Field: r.Field, Type: r.Type })));

    const [tc] = await c.execute('SELECT GROUP_CONCAT(COLUMN_NAME) as cols FROM information_schema.COLUMNS WHERE TABLE_NAME = "tests_catalog" AND TABLE_SCHEMA = ?', [process.env.DB_NAME.trim()]);
    console.log('\nColumnas de tests_catalog:', tc[0].cols);

    await c.end();
}

main().catch(console.error);
