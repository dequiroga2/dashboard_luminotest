import pool from '@/lib/db';
import { NextResponse } from 'next/server';
import crypto from 'crypto';
import { requireDashboardApiAuth } from '@/lib/dashboard-auth-api';

export async function GET() {
  const auth = await requireDashboardApiAuth('catalog');
  if (!auth.ok) return auth.response;

  try {
    const [rows] = await pool.query(`
      SELECT 
        id, 
        item_number, 
        line, 
        group_name, 
        base_code, 
        code, 
        general_sector_code, 
        specific_sector_code, 
        technique_method, 
        name, 
        product_description, 
        measurement_range, 
        normative_document, 
        general_sector_desc, 
        specific_sector_desc, 
        is_accredited, 
        base_price, 
        duration, 
        is_destructive, 
        special_notes, 
        observations
      FROM tests_catalog
      ORDER BY created_at DESC
    `);
    return NextResponse.json({ success: true, data: rows });
  } catch (error) {
    console.error('Error in GET /api/tests:', error);
    return NextResponse.json({ success: false, error: 'Error interno del servidor' }, { status: 500 });
  }
}

export async function POST(request) {
  const auth = await requireDashboardApiAuth('catalog');
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json();
    const {
      item_number, line, group_name, base_code, code, general_sector_code, specific_sector_code,
      technique_method, name, product_description, measurement_range, normative_document,
      general_sector_desc, specific_sector_desc, is_accredited, base_price,
      duration, is_destructive, special_notes, observations
    } = body;
    
    // Update if ID exists, else Create
    const id = body.id || crypto.randomUUID();
    
    // Validation
    if (!name || !code) {
      return NextResponse.json({ success: false, error: 'ENSAYO (name) and CÓDIGO DE ENSAYO (code) are required' }, { status: 400 });
    }

    if (body.id) {
       // UPDATE
       await pool.query(`
         UPDATE tests_catalog SET
            item_number=?, line=?, group_name=?, base_code=?, code=?, general_sector_code=?, 
            specific_sector_code=?, technique_method=?, name=?, product_description=?, 
            measurement_range=?, normative_document=?, general_sector_desc=?, specific_sector_desc=?, 
            is_accredited=?, base_price=?, duration=?, is_destructive=?, special_notes=?, observations=?
         WHERE id=?
       `, [
          item_number || null, line || null, group_name || null, base_code || null, code, general_sector_code || null,
          specific_sector_code || null, technique_method || null, name, product_description || '',
          measurement_range || '', normative_document || '', general_sector_desc || null, specific_sector_desc || null,
          is_accredited ? 1 : 0, base_price || null, duration || '', is_destructive ? 1 : 0, special_notes || null, observations || '',
          id
       ]);
       return NextResponse.json({ success: true, data: { id, message: 'Ensayo actualizado' } });
    } else {
       // INSERT
       await pool.query(`
         INSERT INTO tests_catalog (
            id, item_number, line, group_name, base_code, code, general_sector_code, 
            specific_sector_code, technique_method, name, product_description, 
            measurement_range, normative_document, general_sector_desc, specific_sector_desc, 
            is_accredited, base_price, duration, is_destructive, special_notes, observations
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       `, [
          id, item_number || null, line || null, group_name || null, base_code || null, code, general_sector_code || null,
          specific_sector_code || null, technique_method || null, name, product_description || '',
          measurement_range || '', normative_document || '', general_sector_desc || null, specific_sector_desc || null,
          is_accredited ? 1 : 0, base_price || null, duration || '', is_destructive ? 1 : 0, special_notes || null, observations || ''
       ]);
       return NextResponse.json({ success: true, data: { id, message: 'Ensayo creado correctamente' } });
    }
  } catch (error) {
    console.error('Error in POST /api/tests:', error);
    return NextResponse.json({ success: false, error: 'Error interno del servidor' }, { status: 500 });
  }
}
