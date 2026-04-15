import csv
import os
import mysql.connector

def main():
    # 1. Leer manualmente el .env para no requerir pip install python-dotenv
    env_path = r"C:\Users\david\Documents\Cotizaciones LUMINOTEST\App\luminotest_dashboard\.env"
    env_vars = {}
    if os.path.exists(env_path):
        with open(env_path, "r", encoding="utf-8") as f:
            for line in f:
                line = line.strip()
                if line and not line.startswith("#") and "=" in line:
                    k, v = line.split("=", 1)
                    env_vars[k.strip()] = v.strip()
    else:
        print(f"No se encontró el .env en: {env_path}")
        return

    # 2. Conectar a la DB
    print("Conectando a la base de datos DigitalOcean...")
    db = mysql.connector.connect(
        host=env_vars.get("DB_HOST", ""),
        port=int(env_vars.get("DB_PORT", 25060)),
        user=env_vars.get("DB_USER", ""),
        password=env_vars.get("DB_PASSWORD", ""),
        database=env_vars.get("DB_NAME", "")
    )
    cursor = db.cursor(dictionary=True)

    # 3. Traer todos los ensayos actuales
    cursor.execute("SELECT * FROM tests_catalog")
    db_rows = cursor.fetchall()
    print(f"Se encontraron {len(db_rows)} ensayos en la base de datos.")

    # 4. Leer el CSV
    csv_path = r"C:\Users\david\Documents\Cotizaciones LUMINOTEST\Bases de datos\LISTA DE PRECIOS 2026 (1).csv"
    csv_rows = []
    with open(csv_path, mode="r", encoding="utf-8-sig") as file:
        reader = csv.DictReader(file)
        csv_rows = list(reader)

    # Nombres de las keys en el CSV (basado en el análisis)
    # 1: ITEM
    # 2: LINEA
    # 3: GRUPO
    # 4: CODIGO (base_code)
    # 5: CÓDIGO DE ENSAYO
    # 6: CODIGO SECTOR GENERAL
    # 7: CODIGO SECTOR ESPECIFICO
    # 8: TÉCNICA / MÉTODO
    # 9: ENSAYO
    # 10:  SUSTANCIA, MATERIAL, ELEMENTO O PRODUCTO A ENSAYAR
    # 11: CODIGOS SECTOR GENERAL
    # 12: CODIGOS SECTOR ESPECÍFICO
    # 13: 2025
    # 14: ESPECIALES

    def clean_str(s):
        if s is None:
            return ""
        return " ".join(str(s).split()).strip().lower()

    updates = []
    
    print("Analizando coincidencias y empatando columnas...")
    for db_row in db_rows:
        db_id = db_row['id']
        db_code = clean_str(db_row['code'])
        db_name = clean_str(db_row['name'])
        
        match = None
        for row in csv_rows:
            csv_code = clean_str(row.get('CÓDIGO DE ENSAYO', ''))
            csv_name = clean_str(row.get('ENSAYO', ''))
            
            # Buscar por similitud en Código y Nombre
            if db_code == csv_code and db_name == csv_name:
                match = row
                break
        
        if match:
            # Extraer valores y lidiar con strings vacíos o precios con signo '$'
            def safe_int(val):
                v = str(val).strip()
                return int(v) if v.isdigit() else None
            
            def safe_dec(val):
                v = str(val).strip().replace("$", "").replace(",", "").strip()
                try:
                    return float(v)
                except ValueError:
                    return None
            
            item_val = safe_int(match.get('ITEM', ''))
            linea_val = match.get('LINEA', '').strip()
            grupo_val = match.get('GRUPO', '').strip()
            codigo_base = match.get('CODIGO', '').strip()
            cod_sector_general = match.get('CODIGO SECTOR GENERAL', '').strip()
            cod_sector_especifico = match.get('CODIGO SECTOR ESPECIFICO', '').strip()
            tecnica_metodo = match.get('TÉCNICA / MÉTODO', '').strip()
            
            # Nota: el CSV tiene un espacio antes de SUSTANCIA, pero no lo usamos para empatar sino
            # CODIGOS SECTOR GENERAL
            desc_sector_general = match.get('CODIGOS SECTOR GENERAL', '').strip()
            desc_sector_especifico = match.get('CODIGOS SECTOR ESPECÍFICO', '').strip()
            
            precio_2025 = safe_dec(match.get('2025', ''))
            especiales = match.get('ESPECIALES', '').strip()
            
            updates.append((
                item_val, linea_val, grupo_val, codigo_base,
                cod_sector_general, cod_sector_especifico, tecnica_metodo,
                desc_sector_general, desc_sector_especifico, precio_2025, especiales,
                db_id
            ))

    print(f"Se encontraron coincidencias para {len(updates)} ensayos. ¡Actualizando base de datos!")

    update_query = """
        UPDATE tests_catalog
        SET item_number = %s,
            line = %s,
            group_name = %s,
            base_code = %s,
            general_sector_code = %s,
            specific_sector_code = %s,
            technique_method = %s,
            general_sector_desc = %s,
            specific_sector_desc = %s,
            price_2025 = %s,
            special_notes = %s
        WHERE id = %s
    """
    
    cursor.executemany(update_query, updates)
    db.commit()

    print(f"¡Éxito! Se sincronizaron las columnas faltantes correctamente.")

    cursor.close()
    db.close()

if __name__ == "__main__":
    main()
