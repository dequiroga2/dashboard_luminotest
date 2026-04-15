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

    console.log("Iniciando reparación de enlaces en retilap_tests...");
    
    try {
        const [result] = await connection.execute(`
            UPDATE retilap_tests rt
            JOIN tests_catalog tc ON 
                REPLACE(rt.codigo_lumi, ' ', '') COLLATE utf8mb4_unicode_ci = REPLACE(tc.code, ' ', '') COLLATE utf8mb4_unicode_ci
            SET rt.internal_test_id = tc.id
            WHERE rt.codigo_lumi IS NOT NULL AND rt.codigo_lumi != ''
        `);

        console.log(`¡Éxito! Se actualizaron ${result.affectedRows} filas en retilap_tests enlazándolas con los nuevos IDs puros.`);
    } catch(e) {
        console.error("Error al actualizar enlaces:", e);
    }
    
    // Veamos cuantos quedaron huérfanos (por si el codigo_lumi de retilap_tests estaba mal escrito respecto al excel)
    const [huerfanos] = await connection.execute(`
        SELECT COUNT(*) as count FROM retilap_tests WHERE internal_test_id IS NULL OR internal_test_id NOT IN (SELECT id FROM tests_catalog)
    `);
    console.log(`Ensayos RETILAP huérfanos (código lumi no coincidió con el catálogo oficial): ${huerfanos[0].count}`);

    await connection.end();
}

main();
