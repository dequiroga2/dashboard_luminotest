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

    const [desc] = await connection.execute("DESCRIBE product_tests");
    console.log("Estructura de product_tests:");
    console.log(desc);
    
    // Obtenemos un conteo crudo directamente
    const [counts] = await connection.execute(`
        SELECT test_id, COUNT(*) as usos 
        FROM product_tests 
        WHERE test_id >= 239 AND test_id <= 255
        GROUP BY test_id
    `);
    
    console.log("\\nConteos de uso en Base de Datos de los ensayos fantasmas:");
    console.log(counts);

    await connection.end();
}

main();
