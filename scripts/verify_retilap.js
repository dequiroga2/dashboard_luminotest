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

    const [desc] = await connection.execute("DESCRIBE retilap_tests");
    console.log("Estructura de retilap_tests:");
    console.log(desc);

    const [rows] = await connection.execute("SELECT * FROM retilap_tests LIMIT 5");
    console.log("Muestras de retilap_tests:");
    console.log(rows);
    
    // Y probaremos la consulta de UPDATE de una vez para ver si haría efecto:
    const [preview] = await connection.execute(`
        SELECT rt.codigo_lumi, rt.internal_test_id as viejo_id, tc.id as nuevo_id, tc.code
        FROM retilap_tests rt
        JOIN tests_catalog tc ON REPLACE(rt.codigo_lumi, ' ', '') = REPLACE(tc.code, ' ', '')
        WHERE rt.internal_test_id != tc.id OR rt.internal_test_id IS NULL
        LIMIT 10
    `);
    console.log("Vista previa de ensayos desincronizados que se arreglarían:");
    console.log(preview);

    await connection.end();
}

main();
