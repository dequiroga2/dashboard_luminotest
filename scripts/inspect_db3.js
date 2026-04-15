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

    const [fks] = await connection.execute(`
        SELECT TABLE_NAME, COLUMN_NAME, CONSTRAINT_NAME, REFERENCED_TABLE_NAME, REFERENCED_COLUMN_NAME
        FROM INFORMATION_SCHEMA.KEY_COLUMN_USAGE
        WHERE REFERENCED_TABLE_NAME = 'tests_catalog' AND REFERENCED_TABLE_SCHEMA = 'luminotest_app_1';
    `);
    
    console.log("Tablas que dependen de tests_catalog:");
    console.log(fks);

    for (const fk of fks) {
        const [counts] = await connection.execute(`
            SELECT ${fk.COLUMN_NAME}, COUNT(*) as usos 
            FROM ${fk.TABLE_NAME} 
            WHERE ${fk.COLUMN_NAME} >= 239 AND ${fk.COLUMN_NAME} <= 255
            GROUP BY ${fk.COLUMN_NAME}
        `);
        console.log(`Usos en ${fk.TABLE_NAME}:`, counts);
    }
    
    // Y vamos a intentar borrar el 239 explícitamente y ver qué dice el motor
    try {
        await connection.execute('DELETE FROM tests_catalog WHERE id = 239');
        console.log("¡Borrado de 239 fue un éxito!");
    } catch (e) {
        console.log("El motor de MySQL arrojó el siguiente error exacto al intentar hacer DELETE:");
        console.log(e.message);
    }

    await connection.end();
}

main();
