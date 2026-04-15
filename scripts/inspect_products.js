const dotenv = require('dotenv');
dotenv.config();
const mysql = require('mysql2/promise');

async function main() {
    const connection = await mysql.createConnection({
        host: (process.env.DB_HOST || '').trim(),
        port: (process.env.DB_PORT || '').trim(),
        user: (process.env.DB_USER || '').trim(),
        password: (process.env.DB_PASSWORD || '').trim(),
        database: (process.env.DB_NAME || '').trim(),
        ssl: { rejectUnauthorized: false }
    });

    console.log('\n=== PRODUCTOS CATALOG ===');
    const [products] = await connection.execute('DESCRIBE products_catalog');
    console.log(products);
    
    const [productData] = await connection.execute('SELECT COUNT(*) as count FROM products_catalog');
    console.log(`Total de productos: ${productData[0].count}`);
    
    console.log('\nPrimeros 5 productos:');
    const [sampleProducts] = await connection.execute('SELECT * FROM products_catalog LIMIT 5');
    console.table(sampleProducts);

    console.log('\n=== PRODUCT_TESTS ===');
    const [ptest] = await connection.execute('DESCRIBE product_tests');
    console.log(ptest);
    
    const [ptData] = await connection.execute('SELECT COUNT(*) as count FROM product_tests');
    console.log(`Total de relaciones: ${ptData[0].count}`);
    
    console.log('\nPrimeras 10 relaciones:');
    const [samplePT] = await connection.execute(`
        SELECT pt.product_id, pt.test_id, p.name as product_name, tc.code as test_code, tc.name as test_name
        FROM product_tests pt
        JOIN products_catalog p ON pt.product_id = p.id
        JOIN tests_catalog tc ON pt.test_id = tc.id
        LIMIT 10
    `);
    console.table(samplePT);

    console.log('\n=== RESUMEN POR PRODUCTO ===');
    const [summary] = await connection.execute(`
        SELECT p.id, p.name, COUNT(pt.test_id) as test_count
        FROM products_catalog p
        LEFT JOIN product_tests pt ON p.id = pt.product_id
        GROUP BY p.id, p.name
        ORDER BY p.id
    `);
    console.table(summary);

    await connection.end();
}

main().catch(console.error);
