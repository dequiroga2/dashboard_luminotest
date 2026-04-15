import pool from '@/lib/db';
import { NextResponse } from 'next/server';
import { requireDashboardApiAuth } from '@/lib/dashboard-auth-api';

export async function GET() {
  const auth = await requireDashboardApiAuth('retilap');
  if (!auth.ok) return auth.response;

  try {
    const [rows] = await pool.query(`
      SELECT 
        rt.id,
        rt.product_id,
        rt.product_name,
        rt.numeral,
        rt.ensayo_retilap,
        rt.norma_tecnica,
        rt.observaciones,
        rt.codigo_lumi,
        rt.nombre_lumi,
        rt.internal_test_id,
        tc.base_price AS precio_catalogo
      FROM retilap_tests rt
      LEFT JOIN tests_catalog tc ON rt.internal_test_id = tc.id
      ORDER BY rt.product_id ASC, rt.id ASC
    `);
    return NextResponse.json({ success: true, data: rows });
  } catch (error) {
    console.error('Error in GET /api/retilap:', error);
    return NextResponse.json({ success: false, error: 'Error interno del servidor' }, { status: 500 });
  }
}

export async function POST(request) {
  const auth = await requireDashboardApiAuth('retilap');
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json();
    const { id, product_id, numeral, ensayo_retilap, norma_tecnica, observaciones, internal_test_id } = body;

    if (!ensayo_retilap) {
      return NextResponse.json({ success: false, error: 'El nombre del ensayo RETILAP es obligatorio' }, { status: 400 });
    }

    // Resolver nombre del producto automáticamente
    let product_name = null;
    if (product_id) {
      const [[prod]] = await pool.query('SELECT name FROM products_catalog WHERE id = ?', [product_id]);
      if (prod) product_name = prod.name;
    }

    // Resolver código y nombre LUMI automáticamente
    let codigo_lumi = null;
    let nombre_lumi = null;
    if (internal_test_id) {
      const [[tc]] = await pool.query('SELECT code, name FROM tests_catalog WHERE id = ?', [internal_test_id]);
      if (tc) { codigo_lumi = tc.code; nombre_lumi = tc.name; }
    }

    if (id) {
      await pool.query(`
        UPDATE retilap_tests SET
          product_id=?, product_name=?, numeral=?, ensayo_retilap=?,
          norma_tecnica=?, observaciones=?, codigo_lumi=?, nombre_lumi=?,
          internal_test_id=?
        WHERE id=?
      `, [product_id || null, product_name, numeral || null, ensayo_retilap,
          norma_tecnica || null, observaciones || null, codigo_lumi, nombre_lumi,
          internal_test_id || null, id]);
      return NextResponse.json({ success: true, data: { id, message: 'Ensayo RETILAP actualizado' } });
    } else {
      const [result] = await pool.query(`
        INSERT INTO retilap_tests
          (product_id, product_name, numeral, ensayo_retilap, norma_tecnica, observaciones, codigo_lumi, nombre_lumi, internal_test_id)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `, [product_id || null, product_name, numeral || null, ensayo_retilap,
          norma_tecnica || null, observaciones || null, codigo_lumi, nombre_lumi,
          internal_test_id || null]);
      return NextResponse.json({ success: true, data: { id: result.insertId, message: 'Ensayo RETILAP creado' } });
    }
  } catch (error) {
    console.error('Error in POST /api/retilap:', error);
    return NextResponse.json({ success: false, error: 'Error interno del servidor' }, { status: 500 });
  }
}
