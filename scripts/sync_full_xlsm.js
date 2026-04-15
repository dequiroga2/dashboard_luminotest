const fs = require('fs');
const dotenv = require('C:\\Users\\david\\Documents\\Cotizaciones LUMINOTEST\\App\\luminotest_dashboard\\node_modules\\dotenv');
dotenv.config({ path: 'C:\\Users\\david\\Documents\\Cotizaciones LUMINOTEST\\App\\luminotest_dashboard\\.env' });
const mysql = require('C:\\Users\\david\\Documents\\Cotizaciones LUMINOTEST\\App\\luminotest_backend\\node_modules\\mysql2\\promise');

// Convierte una línea de CSV en un array respetando las comillas
function parseCSVLine(line) {
    const fields = [];
    let field = '';
    let inQuotes = false;
    for (let pos = 0; pos < line.length; pos++) {
        const char = line[pos];
        if (inQuotes) {
            if (char === '"' && pos + 1 < line.length && line[pos + 1] === '"') {
                field += '"';
                pos++;
            } else if (char === '"') {
                inQuotes = false;
            } else {
                field += char;
            }
        } else {
            if (char === '"') {
                inQuotes = true;
            } else if (char === ',') {
                fields.push(field);
                field = '';
            } else {
                field += char;
            }
        }
    }
    fields.push(field);
    return fields;
}

function cleanStr(s) {
    if (!s) return "";
    return s.replace(/\s+/g, ' ').trim().toLowerCase();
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

    console.log("Descargando ensayos actuales...");
    const [dbRows] = await connection.execute('SELECT id, code, name FROM tests_catalog');
    console.log(`Se encontraron ${dbRows.length} ensayos en la DB.`);

    const csvPath = 'C:\\Users\\david\\Documents\\Cotizaciones LUMINOTEST\\App\\luminotest_dashboard\\ASSETS\\2026.csv';
    const csvContent = fs.readFileSync(csvPath, 'utf8');
    const csvLines = csvContent.split('\n').map(l => l.trim()).filter(l => l.length > 0);
    
    // Asumimos que la fila 1 tiene los headers
    const headers = parseCSVLine(csvLines[0]);
    const csvData = [];
    for (let i = 1; i < csvLines.length; i++) {
        const vals = parseCSVLine(csvLines[i]);
        const row = {};
        for(let h=0; h<headers.length; h++) {
            row[headers[h]] = vals[h] || "";
        }
        csvData.push(row);
    }

    console.log(`Se detectaron ${csvData.length} ensayos válidos en la hoja "2026" de tu Excel.`);

    let updatedCount = 0;
    let insertedCount = 0;
    let nextId = Math.max(...dbRows.map(r => parseInt(r.id) || 0), 0) + 1;

    for (const row of csvData) {
        const csvCode = (row['CÓDIGO DE ENSAYO'] || '').trim();
        const csvName = (row['ENSAYO'] || '').trim();

        if (!csvName) continue; // Si no hay nombre, ignorar pre-celdas

        const safeInt = (v) => {
            const s = v.trim();
            return isNaN(parseInt(s)) ? null : parseInt(s);
        };
        const safeDec = (v) => {
            const s = v.replace('$', '').replace(/\./g, '').replace(/,/g, '').trim();
            // A veces el excel trae $ 201.000,00 que puede molestar el parsefloat
            const raw = v.replace(/[^0-9-.]/g, ''); 
            return isNaN(parseFloat(raw)) ? 0 : parseFloat(raw);
        };

        const item_val = safeInt(row['ITEM'] || '');
        const linea_val = (row['LINEA'] || '').trim();
        const grupo_val = (row['GRUPO'] || '').trim();
        const codigo_base = (row['CODIGO'] || '').trim();
        const cod_sector_general = (row['CODIGO SECTOR GENERAL'] || '').trim();
        const cod_sector_especifico = (row['CODIGO SECTOR ESPECIFICO'] || '').trim();
        const tecnica_metodo = (row['TÉCNICA / MÉTODO'] || '').trim();
        const desc_sector_general = (row['CODIGOS SECTOR GENERAL'] || '').trim();
        const desc_sector_especifico = (row['CODIGOS SECTOR ESPECÍFICO'] || '').trim();
        const especial_val = (row['ESPECIALES'] || '').trim();
        
        const price_2025 = safeDec(row['2025'] || '');
        const base_price = safeDec(row['PRECIOS ANTES DE IVA'] || '');
        const is_accred = ((row['ENSAYO ACREDITADO'] || '').toLowerCase().includes('si')) ? 1 : 0;
        const is_destr = ((row['destructivo'] || '').toLowerCase().includes('si')) ? 1 : 0;
        const duration = (row['DURACION'] || '').trim();
        const obs = (row['OBSERVACION'] || '').trim();
        const product_desc = (row[' SUSTANCIA, MATERIAL, ELEMENTO O PRODUCTO A ENSAYAR'] || '').trim();
        const measurement = (row['INTERVALO DE MEDICIÓN '] || '').trim();
        const normative = (row['DOCUMENTO NORMATIVO'] || '').trim();

        // Buscar si ya existe comparando string limpio
        const dbMatch = dbRows.find(db => cleanStr(db.code) === cleanStr(csvCode) && cleanStr(db.name) === cleanStr(csvName));

        if (dbMatch) {
            // UPDATE
            try {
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
            // INSERT MISSSING
            try {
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

    console.log(`¡Sincronización Completada!`);
    console.log(`- Ensayos actualizados (corrigiendo caracteres e info): ${updatedCount}`);
    console.log(`- Nuevos ensayos inyectados (que faltaban en la DB): ${insertedCount}`);

    await connection.end();
}

main();
