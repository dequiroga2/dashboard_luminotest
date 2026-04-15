const xlsx = require('xlsx');
const fs = require('fs');

const inputPath = 'C:\\Users\\david\\Documents\\Cotizaciones LUMINOTEST\\App\\luminotest_dashboard\\ASSETS\\LISTA DE PRECIOS FINAL TATIANA.xlsm';
const outputPath = 'C:\\Users\\david\\Documents\\Cotizaciones LUMINOTEST\\App\\luminotest_dashboard\\ASSETS\\LISTA_DE_PRECIOS_FINAL_TATIANA.csv';

try {
  console.log("Leyendo archivo XLSM...");
  const workbook = xlsx.readFile(inputPath);
  
  // Asumimos que la primera hoja superior es la importante
  const sheetName = workbook.SheetNames[0];
  console.log(`Convirtiendo la hoja principal: ${sheetName}...`);
  
  const worksheet = workbook.Sheets[sheetName];
  
  // Convertir a JSON primero para ver cuántas filas válidas hay
  const jsonFormat = xlsx.utils.sheet_to_json(worksheet, { raw: false, defval: "" });
  console.log(`Se detectaron ${jsonFormat.length} filas en el Excel original.`);

  // Exportar a CSV incluyendo el BOM utf-8 al inicio para que no haya problemas de carácteres con acentos
  const csvFormat = xlsx.utils.sheet_to_csv(worksheet, { blankrows: false });
  fs.writeFileSync(outputPath, '\ufeff' + csvFormat, 'utf8'); 
  
  console.log("¡Archivo convertido a CSV exitosamente en ASSETS/LISTA_DE_PRECIOS_FINAL_TATIANA.csv !");
} catch (error) {
  console.error("Error convirtiendo el archivo:", error);
}
