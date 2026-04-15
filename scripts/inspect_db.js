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

    console.log("Investigando dependencias y llaves foráneas...");

    // Obtenemos todos los ensayos de id > 238 que intentamos borrar pero fallaron (eran 17 ensayos).
    // Tomemos un id de ejemplo: 239 ("Resistencia de Aislamiento.")
    const [referencias] = await connection.execute(`
        SELECT pt.quotation_id, pt.test_id, tc.name, q.consecutive 
        FROM product_tests pt
        JOIN tests_catalog tc ON pt.test_id = tc.id
        JOIN quotations q ON pt.quotation_id = q.id
        WHERE tc.id >= 239 AND tc.id <= 255
        ORDER BY pt.quotation_id
    `);

    if (referencias.length > 0) {
        console.log(`\n¡BINGO! Encontré exactamente DÓNDE están amarrados esos ensayos. Aquí tienes las pruebas reales:`);
        referencias.forEach(r => {
            console.log(`- El Ensayo ID ${r.test_id} ("${r.name}") está guardado adentro de la Cotización Consecutivo #${r.consecutive} (ID BD: ${r.quotation_id})`);
        });
    } else {
        console.log("No se encontraron referencias... lo que sería extrañísimo si arrojó error de Foreign Key.");
    }

    // Investigar las reglas de la Forign Key
    const [fkRules] = await connection.execute(`
        SELECT CONSTRAINT_NAME, UPDATE_RULE, DELETE_RULE 
        FROM information_schema.REFERENTIAL_CONSTRAINTS 
        WHERE CONSTRAINT_SCHEMA = 'luminotest_app_1' AND TABLE_NAME = 'product_tests'
    `);
    
    console.log("\nReglas de comportamiento de la tabla en DigitalOcean:");
    console.log(fkRules);

    await connection.end();
}

main();
