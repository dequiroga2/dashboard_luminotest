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

    const [desc] = await c.execute('DESCRIBE retilap_tests');
    console.log('Columnas de retilap_tests:');
    console.table(desc);

    const [rows] = await c.execute('SELECT * FROM retilap_tests LIMIT 3');
    console.log('\nMuestra de datos:');
    console.table(rows);

    await c.end();
}
main().catch(console.error);
