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

    console.log("Limpiando TODOS los internal_test_id corruptos dejados por la reconstrucción pasada...");
    await connection.execute(`UPDATE retilap_tests SET internal_test_id = NULL`);

    console.log("Creando enlaces verdaderos únicamente donde exista coincidencia estricta de código...");
    const [result] = await connection.execute(`
        UPDATE retilap_tests rt
        JOIN tests_catalog tc ON 
            REPLACE(rt.codigo_lumi, ' ', '') COLLATE utf8mb4_unicode_ci = REPLACE(tc.code, ' ', '') COLLATE utf8mb4_unicode_ci
        SET rt.internal_test_id = tc.id
        WHERE rt.codigo_lumi IS NOT NULL AND rt.codigo_lumi != ''
    `);

    console.log(`¡Se reconstruyeron exitosamente ${result.affectedRows} enlaces reales y verificados!`);

    const [huerfanos] = await connection.execute(`SELECT COUNT(*) as c FROM retilap_tests WHERE internal_test_id IS NULL`);
    const [total] = await connection.execute(`SELECT COUNT(*) as t FROM retilap_tests`);
    
    console.log(`Ensayos RETILAP que quedaron huérfanos/desconectados en NULL: ${huerfanos[0].c}`);
    console.log(`Total de ensayos en la tabla RETILAP: ${total[0].t}`);

    // Mostrar un reporte de los huérfanos para el usuario
    if (huerfanos[0].c > 0) {
        const [orphans] = await connection.execute(`
            SELECT id, codigo_lumi, ensayo_retilap 
            FROM retilap_tests 
            WHERE internal_test_id IS NULL AND codigo_lumi IS NOT NULL AND codigo_lumi != ''
            LIMIT 10
        `);
        console.log("\nEjemplo de códigos Lumi en Retilap que no coinciden con ningún código del nuevo Excel (ahora seteados correctamente en NULL):");
        console.table(orphans);
    }

    await connection.end();
}

main();
