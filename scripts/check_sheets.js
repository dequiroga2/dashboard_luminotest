const xlsx = require('xlsx');

const inputPath = 'C:\\Users\\david\\Documents\\Cotizaciones LUMINOTEST\\App\\luminotest_dashboard\\ASSETS\\LISTA DE PRECIOS FINAL TATIANA.xlsm';
const workbook = xlsx.readFile(inputPath);
console.log(JSON.stringify(workbook.SheetNames, null, 2));
