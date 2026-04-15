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

    console.log("Purgando la tabla product_tests (que tiene IDs viejos y corruptos)...");
    
    // Al igual que antes, apagamos llaves foráneas por si otra tabla de cotizaciones dependiera de product_tests
    await connection.execute('SET FOREIGN_KEY_CHECKS = 0;');
    await connection.execute('TRUNCATE TABLE product_tests;');
    await connection.execute('SET FOREIGN_KEY_CHECKS = 1;');

    console.log("Tabla purgada. Construyendo nueva relación perfecta desde retilap_tests...");

    const [result] = await connection.execute(`
        INSERT INTO product_tests (product_id, test_id)
        SELECT DISTINCT product_id, internal_test_id
        FROM retilap_tests
        WHERE product_id IS NOT NULL 
          AND internal_test_id IS NOT NULL
    `);

    console.log(`¡Éxito rotundo! Se extrajeron e insertaron ${result.affectedRows} combinaciones maestras exactas.`);
    
    // Verificamos los nuevos datos como muestra
    const [preview] = await connection.execute(`
        SELECT pt.product_id, pt.test_id, tc.code 
        FROM product_tests pt
        JOIN tests_catalog tc ON pt.test_id = tc.id
        LIMIT 5
    `);
    console.log("\nVista previa de la relación restaurada (Producto -> ID Catálogo Nuevo -> Código Lumi):");
    console.table(preview);

    await connection.end();
}

main();
