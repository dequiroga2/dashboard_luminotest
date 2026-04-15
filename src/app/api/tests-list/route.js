import pool from '@/lib/db';
import { NextResponse } from 'next/server';
import { requireDashboardApiAuth } from '@/lib/dashboard-auth-api';

// Devuelve solo id, code y name — para usar en selects del formulario
export async function GET() {
  const auth = await requireDashboardApiAuth('products');
  if (!auth.ok) return auth.response;

  try {
    const [rows] = await pool.query(
      'SELECT id, code, name FROM tests_catalog ORDER BY code ASC'
    );
    return NextResponse.json({ success: true, data: rows });
  } catch (error) {
    return NextResponse.json({ success: false, error: 'Error interno del servidor' }, { status: 500 });
  }
}
