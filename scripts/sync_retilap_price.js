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

    console.log("Sincronizando la columna 'valor' en retilap_tests desde 'price_2025' en tests_catalog...");

    const [result] = await connection.execute(`
        UPDATE retilap_tests rt
        JOIN tests_catalog tc ON rt.internal_test_id = tc.id
        SET rt.valor = tc.price_2025
        WHERE rt.internal_test_id IS NOT NULL;
    `);

    console.log(`¡Éxito! Se sincronizaron los valores financieros de ${result.affectedRows} registros en retilap_tests.`);

    const [preview] = await connection.execute(`
        SELECT rt.id, rt.codigo_lumi, tc.name, rt.valor
        FROM retilap_tests rt
        JOIN tests_catalog tc ON rt.internal_test_id = tc.id
        WHERE rt.valor IS NOT NULL
        LIMIT 5
    `);
    
    console.log("\\nVista previa de validación cruzada (Retilap -> Catálogo):");
    console.table(preview);

    await connection.end();
}

main().catch(console.error);
