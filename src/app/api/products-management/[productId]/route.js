import pool from '@/lib/db';
import { NextResponse } from 'next/server';
import { requireDashboardApiAuth } from '@/lib/dashboard-auth-api';

export async function GET(request, { params }) {
  const auth = await requireDashboardApiAuth('products');
  if (!auth.ok) return auth.response;

  try {
    const { productId } = params;

    // Obtener los tests asociados al producto
    const [tests] = await pool.query(`
      SELECT tc.id, tc.code, tc.name, tc.base_price, tc.general_sector_desc
      FROM product_tests pt
      JOIN tests_catalog tc ON pt.test_id = tc.id
      WHERE pt.product_id = ?
      ORDER BY tc.code ASC
    `, [productId]);

    return NextResponse.json({ success: true, data: tests });
  } catch (error) {
    console.error('Error in GET /api/products-management/:productId:', error);
    return NextResponse.json({ success: false, error: 'Error interno del servidor' }, { status: 500 });
  }
}
