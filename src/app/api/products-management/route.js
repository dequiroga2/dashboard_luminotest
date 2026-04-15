import pool from '@/lib/db';
import { NextResponse } from 'next/server';
import { requireDashboardApiAuth } from '@/lib/dashboard-auth-api';

export async function GET(request) {
  const auth = await requireDashboardApiAuth('products');
  if (!auth.ok) return auth.response;

  try {
    const { searchParams } = new URL(request.url);
    const productId = searchParams.get('productId');

    // Si viene productId, retornar los tests de ese producto
    if (productId) {
      const [tests] = await pool.query(`
        SELECT tc.id, tc.code, tc.name, tc.base_price, tc.general_sector_desc
        FROM product_tests pt
        JOIN tests_catalog tc ON pt.test_id = tc.id
        WHERE pt.product_id = ?
        ORDER BY tc.code ASC
      `, [productId]);
      return NextResponse.json({ success: true, data: tests });
    }

    // Si no viene productId, retornar todos los productos
    const [products] = await pool.query(`
      SELECT 
        p.id, 
        p.name, 
        p.numeral, 
        p.titulo, 
        p.is_retilap, 
        p.is_retie, 
        p.is_active,
        COUNT(pt.test_id) as testCount
      FROM products_catalog p
      LEFT JOIN product_tests pt ON p.id = pt.product_id
      GROUP BY p.id, p.name, p.numeral, p.titulo, p.is_retilap, p.is_retie, p.is_active
      ORDER BY p.name ASC
    `);
    return NextResponse.json({ success: true, data: products });
  } catch (error) {
    console.error('Error in GET /api/products-management:', error);
    return NextResponse.json({ success: false, error: 'Error interno del servidor' }, { status: 500 });
  }
}

export async function POST(request) {
  const auth = await requireDashboardApiAuth('products');
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json();
    const { action } = body;

    if (action === 'create-product') {
      const { name, numeral, titulo, is_retilap, is_retie, is_active } = body;
      
      if (!name) {
        return NextResponse.json({ success: false, error: 'El nombre del producto es obligatorio' }, { status: 400 });
      }

      const [result] = await pool.query(
        'INSERT INTO products_catalog (name, numeral, titulo, is_retilap, is_retie, is_active) VALUES (?, ?, ?, ?, ?, ?)',
        [name, numeral || null, titulo || null, is_retilap ? 1 : 0, is_retie ? 1 : 0, is_active ? 1 : 0]
      );
      return NextResponse.json({ success: true, data: { id: result.insertId, message: 'Producto creado correctamente' } });
    }

    if (action === 'update-product') {
      const { id, name, numeral, titulo, is_retilap, is_retie, is_active } = body;
      
      if (!id || !name) {
        return NextResponse.json({ success: false, error: 'ID y nombre del producto son obligatorios' }, { status: 400 });
      }

      await pool.query(
        'UPDATE products_catalog SET name=?, numeral=?, titulo=?, is_retilap=?, is_retie=?, is_active=? WHERE id=?',
        [name, numeral || null, titulo || null, is_retilap ? 1 : 0, is_retie ? 1 : 0, is_active ? 1 : 0, id]
      );
      return NextResponse.json({ success: true, data: { id, message: 'Producto actualizado correctamente' } });
    }

    if (action === 'link-test') {
      const { product_id, test_id } = body;

      if (!product_id || !test_id) {
        return NextResponse.json({ success: false, error: 'Product ID y Test ID son obligatorios' }, { status: 400 });
      }

      // Verificar si ya existe el vínculo
      const [[existingLink]] = await pool.query(
        'SELECT id FROM product_tests WHERE product_id = ? AND test_id = ?',
        [product_id, test_id]
      );

      if (existingLink) {
        return NextResponse.json({ success: false, error: 'Este ensayo ya está asociado al producto' }, { status: 400 });
      }

      const [result] = await pool.query(
        'INSERT INTO product_tests (product_id, test_id) VALUES (?, ?)',
        [product_id, test_id]
      );
      return NextResponse.json({ success: true, data: { id: result.insertId, message: 'Ensayo asociado correctamente' } });
    }

    if (action === 'unlink-test') {
      const { product_id, test_id } = body;

      if (!product_id || !test_id) {
        return NextResponse.json({ success: false, error: 'Product ID y Test ID son obligatorios' }, { status: 400 });
      }

      await pool.query(
        'DELETE FROM product_tests WHERE product_id = ? AND test_id = ?',
        [product_id, test_id]
      );
      return NextResponse.json({ success: true, data: { message: 'Ensayo removido correctamente' } });
    }

    return NextResponse.json({ success: false, error: 'Acción no válida' }, { status: 400 });
  } catch (error) {
    console.error('Error in POST /api/products-management:', error);
    return NextResponse.json({ success: false, error: 'Error interno del servidor' }, { status: 500 });
  }
}
