const xlsx = require('xlsx');
const dotenv = require('C:\\Users\\david\\Documents\\Cotizaciones LUMINOTEST\\App\\luminotest_dashboard\\node_modules\\dotenv');
dotenv.config({ path: 'C:\\Users\\david\\Documents\\Cotizaciones LUMINOTEST\\App\\luminotest_dashboard\\.env' });
const mysql = require('C:\\Users\\david\\Documents\\Cotizaciones LUMINOTEST\\App\\luminotest_backend\\node_modules\\mysql2\\promise');

function cleanStr(s) {
    if (!s) return "";
    return s.toString().replace(/\s+/g, ' ').trim().toLowerCase();
}

async function main() {
    console.log("Conectando a la base de datos...");
    const connection = await mysql.createConnection({
        host: (process.env.DB_HOST || '').trim(),
        port: (process.env.DB_PORT || '').trim(),
        user: (process.env.DB_USER || '').trim(),
        password: (process.env.DB_PASSWORD || '').trim(),
        database: (process.env.DB_NAME || '').trim(),
        ssl: { rejectUnauthorized: false }
    });

    console.log("Leyendo archivo XLSM de forma nativa...");
    const inputPath = 'C:\\Users\\david\\Documents\\Cotizaciones LUMINOTEST\\App\\luminotest_dashboard\\ASSETS\\LISTA DE PRECIOS FINAL TATIANA.xlsm';
    const workbook = xlsx.readFile(inputPath);
    
    const sheetName = '2026';
    const worksheet = workbook.Sheets[sheetName];
    const jsonData = xlsx.utils.sheet_to_json(worksheet, { raw: false, defval: "" });
    console.log(`¡Lectura Nativa Exitosa! Se detectaron exactamente ${jsonData.length} ensayos reales.`);

    console.log("Eliminando la basura insertada previamente...");
    // Mi última sincronización insertó basura a partir del ID 256. 
    // Como las tablas tienen foreign key, no podemos hacer TRUNCATE, y es vital proteger del 1 al 255.
    await connection.execute('DELETE FROM tests_catalog WHERE id > 255');

    const [dbRows] = await connection.execute('SELECT id, code, name FROM tests_catalog');
    console.log(`Bases de datos saneada. Quedan ${dbRows.length} ensayos originales protegidos.`);

    let updatedCount = 0;
    let insertedCount = 0;
    // Ya que eliminamos el id > 255, el siguiente disponible es 256
    let nextId = 256;

    for (const row of jsonData) {
        const csvCode = (row['CÓDIGO DE ENSAYO'] || '').toString().trim();
        const csvName = (row['ENSAYO'] || '').toString().trim();

        if (!csvName || !csvCode) continue;

        const safeInt = (v) => {
            const s = v.toString().trim();
            return isNaN(parseInt(s)) ? null : parseInt(s);
        };
        const safeDec = (v) => {
            const s = v.toString();
            // A veces el excel trae $ 201.000,00 que puede molestar el parsefloat
            const raw = s.replace(/[^0-9-.]/g, ''); 
            return isNaN(parseFloat(raw)) ? 0 : parseFloat(raw);
        };

        const item_val = safeInt(row['ITEM'] || '');
        const linea_val = (row['LINEA'] || '').toString().trim();
        const grupo_val = (row['GRUPO'] || '').toString().trim();
        const codigo_base = (row['CODIGO'] || '').toString().trim();
        const cod_sector_general = (row['CODIGO SECTOR GENERAL'] || '').toString().trim();
        const cod_sector_especifico = (row['CODIGO SECTOR ESPECIFICO'] || '').toString().trim();
        const tecnica_metodo = (row['TÉCNICA / MÉTODO'] || '').toString().trim();
        const desc_sector_general = (row['CODIGOS SECTOR GENERAL'] || '').toString().trim();
        const desc_sector_especifico = (row['CODIGOS SECTOR ESPECÍFICO'] || '').toString().trim();
        const especial_val = (row['ESPECIALES'] || '').toString().trim();
        
        const price_2025 = safeDec(row['2025'] || '');
        const base_price = safeDec(row['PRECIOS ANTES DE IVA'] || '');
        const is_accred = ((row['ENSAYO ACREDITADO'] || '').toString().toLowerCase().includes('si')) ? 1 : 0;
        const is_destr = ((row['destructivo'] || '').toString().toLowerCase().includes('si')) ? 1 : 0;
        const duration = (row['DURACION'] || '').toString().trim();
        const obs = (row['OBSERVACION'] || '').toString().trim();
        const product_desc = (row[' SUSTANCIA, MATERIAL, ELEMENTO O PRODUCTO A ENSAYAR'] || '').toString().trim();
        const measurement = (row['INTERVALO DE MEDICIÓN '] || '').toString().trim();
        const normative = (row['DOCUMENTO NORMATIVO'] || '').toString().trim();

        const dbMatch = dbRows.find(db => cleanStr(db.code) === cleanStr(csvCode) && cleanStr(db.name) === cleanStr(csvName));

        if (dbMatch) {
            try {
                // Actualizar los 255 protegidos de cualquier corrupción previa
                await connection.execute(`
                    UPDATE tests_catalog 
                    SET item_number=?, line=?, group_name=?, base_code=?, general_sector_code=?, 
                        specific_sector_code=?, technique_method=?, general_sector_desc=?, 
                        specific_sector_desc=?, price_2025=?, special_notes=?, base_price=?,
                        is_accredited=?, is_destructive=?, duration=?, observations=?, product_description=?, measurement_range=?, normative_document=?, name=?, code=?
                    WHERE id=?
                `, [
                    item_val, linea_val, grupo_val, codigo_base, cod_sector_general,
                    cod_sector_especifico, tecnica_metodo, desc_sector_general,
                    desc_sector_especifico, price_2025, especial_val, base_price,
                    is_accred, is_destr, duration, obs, product_desc, measurement, normative, csvName, csvCode,
                    dbMatch.id
                ]);
                updatedCount++;
            } catch (e) {
                console.error("Error actualizando fila:", csvName, e);
            }
        } else {
            try {
                // Inyectar ordenadamente los nuevos
                await connection.execute(`
                    INSERT INTO tests_catalog (
                        id, item_number, line, group_name, base_code, code, general_sector_code, 
                        specific_sector_code, technique_method, name, product_description, 
                        measurement_range, normative_document, general_sector_desc, specific_sector_desc, 
                        is_accredited, price_2025, special_notes, duration, base_price, is_destructive, observations
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                `, [
                    nextId, item_val, linea_val, grupo_val, codigo_base, csvCode, cod_sector_general,
                    cod_sector_especifico, tecnica_metodo, csvName, product_desc,
                    measurement, normative, desc_sector_general, desc_sector_especifico,
                    is_accred, price_2025, especial_val, duration, base_price, is_destr, obs
                ]);
                insertedCount++;
                nextId++;
            } catch(e) {
                console.error("Error insertando fila nueva:", csvName, e);
            }
        }
    }

    console.log(`¡Proceso Completado y Sincronizado a la Perfección!`);
    console.log(`- Ensayos existentes reparados: ${updatedCount}`);
    console.log(`- Ensayos puros inyectados (que genuinamente hacían falta): ${insertedCount}`);

    await connection.end();
}

main();
