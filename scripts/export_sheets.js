const xlsx = require('xlsx');
const fs = require('fs');

const inputPath = 'C:\\Users\\david\\Documents\\Cotizaciones LUMINOTEST\\App\\luminotest_dashboard\\ASSETS\\LISTA DE PRECIOS FINAL TATIANA.xlsm';
const workbook = xlsx.readFile(inputPath);

function exportSheet(sheetName, filename) {
  if (workbook.Sheets[sheetName]) {
    console.log(`Convirtiendo ${sheetName}...`);
    const csvFormat = xlsx.utils.sheet_to_csv(workbook.Sheets[sheetName], { blankrows: false });
    fs.writeFileSync(filename, '\ufeff' + csvFormat, 'utf8');
    const jsonFormat = xlsx.utils.sheet_to_json(workbook.Sheets[sheetName], { raw: false, defval: "" });
    console.log(`-> ${jsonFormat.length} filas exportadas a ${filename}`);
  }
}

exportSheet("2026", "C:\\Users\\david\\Documents\\Cotizaciones LUMINOTEST\\App\\luminotest_dashboard\\ASSETS\\2026.csv");
exportSheet("LISTA FINAL", "C:\\Users\\david\\Documents\\Cotizaciones LUMINOTEST\\App\\luminotest_dashboard\\ASSETS\\LISTA_FINAL.csv");
