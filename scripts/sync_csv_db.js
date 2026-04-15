const fs = require('fs');
const dotenv = require('C:\\Users\\david\\Documents\\Cotizaciones LUMINOTEST\\App\\luminotest_backend\\node_modules\\dotenv');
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
            // si encontramos comillas y la siguiente también es comilla, es una comilla escapada
            if (char === '"' && pos + 1 < line.length && line[pos + 1] === '"') {
                field += '"';
                pos++; // saltamos una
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
    console.log("Conectando a la base de datos DigitalOcean...");
    const connection = await mysql.createConnection({
        host: (process.env.DB_HOST || '').trim(),
        port: (process.env.DB_PORT || '').trim(),
        user: (process.env.DB_USER || '').trim(),
        password: (process.env.DB_PASSWORD || '').trim(),
        database: (process.env.DB_NAME || '').trim(),
        ssl: { rejectUnauthorized: false }
    });

    console.log("Traer todos los ensayos actuales...");
    const [dbRows] = await connection.execute('SELECT id, code, name FROM tests_catalog');
    console.log(`Se encontraron ${dbRows.length} ensayos en la DB.`);

    const csvPath = 'C:\\Users\\david\\Documents\\Cotizaciones LUMINOTEST\\Bases de datos\\LISTA DE PRECIOS 2026 (1).csv';
    const csvContent = fs.readFileSync(csvPath, 'utf8');
    const csvLines = csvContent.split('\n').map(l => l.trim()).filter(l => l.length > 0);
    
    // Asumimos que la fila 1 (index 0) tiene los headers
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

    const updates = [];

    console.log("Analizando coincidencias...");
    let matches = 0;
    for (const dbRow of dbRows) {
        const dbCode = cleanStr(dbRow.code);
        const dbName = cleanStr(dbRow.name);
        
        let match = null;
        for (const row of csvData) {
            const csvCode = cleanStr(row['CÓDIGO DE ENSAYO']);
            const csvName = cleanStr(row['ENSAYO']);
            if (dbCode === csvCode && dbName === csvName) {
                match = row;
                break;
            }
        }

        if (match) {
            matches++;
            
            const safeInt = (v) => {
                const s = v.trim();
                return isNaN(parseInt(s)) ? null : parseInt(s);
            };
            const safeDec = (v) => {
                const s = v.replace('$', '').replace(/,/g, '').trim();
                return isNaN(parseFloat(s)) ? null : parseFloat(s);
            };

            const item_val = safeInt(match['ITEM'] || '');
            const linea_val = (match['LINEA'] || '').trim();
            const grupo_val = (match['GRUPO'] || '').trim();
            const codigo_base = (match['CODIGO'] || '').trim();
            const cod_sector_general = (match['CODIGO SECTOR GENERAL'] || '').trim();
            const cod_sector_especifico = (match['CODIGO SECTOR ESPECIFICO'] || '').trim();
            const tecnica_metodo = (match['TÉCNICA / MÉTODO'] || '').trim();
            const desc_sector_general = (match['CODIGOS SECTOR GENERAL'] || '').trim();
            const desc_sector_especifico = (match['CODIGOS SECTOR ESPECÍFICO'] || '').trim();
            const precio_2025 = safeDec(match['2025'] || '');
            const especiales = (match['ESPECIALES'] || '').trim();

            updates.push([
                item_val, linea_val, grupo_val, codigo_base,
                cod_sector_general, cod_sector_especifico, tecnica_metodo,
                desc_sector_general, desc_sector_especifico, precio_2025, especiales,
                dbRow.id
            ]);
        }
    }

    console.log(`Se preparan updates para ${updates.length} de ${dbRows.length} ensayos.`);

    if (updates.length > 0) {
        console.log("Actualizando la base de datos...");
        let success = 0;
        for (const update of updates) {
            try {
                await connection.execute(`
                    UPDATE tests_catalog 
                    SET item_number=?, line=?, group_name=?, base_code=?, general_sector_code=?, 
                        specific_sector_code=?, technique_method=?, general_sector_desc=?, 
                        specific_sector_desc=?, price_2025=?, special_notes=?
                    WHERE id=?
                `, update);
                success++;
            } catch (e) {
                console.error("Error actualizando fila:", e);
            }
        }
        console.log(`¡Éxito! ${success} filas actualizadas correctamente.`);
    }

    // Comprobamos
    const [finalCheck] = await connection.execute('SELECT name, general_sector_desc, item_number FROM tests_catalog WHERE item_number IS NOT NULL LIMIT 5');
    console.log("\\n--- MUESTRA DE COLUMNAS ACTUALIZADAS ---");
    console.log(JSON.stringify(finalCheck, null, 2));

    await connection.end();
}

main();
