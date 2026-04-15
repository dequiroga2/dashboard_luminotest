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

    // Validar columnas de product_tests
    const [desc] = await connection.execute("DESCRIBE product_tests");
    console.log("Columnas de product_tests:");
    console.log(desc);

    // Contar cuántos product_tests hay actualmente
    const [counts] = await connection.execute("SELECT COUNT(*) as c FROM product_tests");
    console.log("Total filas actuales en product_tests:", counts[0].c);

    // Proyección de la relación existente en retilap_tests
    const [proyeccion] = await connection.execute(`
        SELECT COUNT(DISTINCT product_id, internal_test_id) as c 
        FROM retilap_tests 
        WHERE internal_test_id IS NOT NULL AND product_id IS NOT NULL
    `);
    console.log("Total pares únicos (producto -> ensayo) extraíbles desde retilap_tests:", proyeccion[0].c);

    await connection.end();
}

main();
