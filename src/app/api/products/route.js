import pool from '@/lib/db';
import { NextResponse } from 'next/server';
import { requireDashboardApiAuth } from '@/lib/dashboard-auth-api';

export async function GET() {
  const auth = await requireDashboardApiAuth('catalog');
  if (!auth.ok) return auth.response;

  try {
    // 1. Obtener todos los productos
    const [products] = await pool.query('SELECT id, name FROM products_catalog ORDER BY name ASC');
    
    // 2. Obtener el mapeo de product_tests
    const [mappings] = await pool.query('SELECT product_id, test_id FROM product_tests');
    
    // 3. Agrupar los test_ids por cada producto
    const productsWithTests = products.map(product => {
      const testsForProduct = mappings
        .filter(m => m.product_id === product.id)
        .map(m => m.test_id);
      
      return {
        id: product.id,
        name: product.name,
        testIds: testsForProduct
      };
    });

    return NextResponse.json({ success: true, data: productsWithTests });
  } catch (error) {
    console.error('Error in GET /api/products:', error);
    return NextResponse.json({ success: false, error: 'Error interno del servidor' }, { status: 500 });
  }
}
