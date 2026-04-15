import { NextResponse } from 'next/server';
import crypto from 'crypto';
import pool from '@/lib/db';
import { requireDashboardApiAuth } from '@/lib/dashboard-auth-api';

async function getDiscountIdFromDeleteRequest(request) {
  const { searchParams } = new URL(request.url);
  const queryId = (searchParams.get('id') || '').trim();
  if (queryId) return queryId;

  try {
    const body = await request.json();
    return (body?.id || '').trim();
  } catch {
    return '';
  }
}

// ---------------------------------------------------------------------------
// GET /api/discounts
// Returns all company discounts with company info.
// ---------------------------------------------------------------------------
export async function GET() {
  const auth = await requireDashboardApiAuth('discounts');
  if (!auth.ok) return auth.response;

  try {
    const [rows] = await pool.query(`
      SELECT
        cd.id,
        cd.client_id,
        COALESCE(NULLIF(TRIM(cl.company_name), ''), cl.name) AS company_name,
        cl.nit,
        cd.discount_pct,
        cd.label,
        cd.valid_from,
        cd.valid_until,
        cd.created_at
      FROM client_discounts cd
      JOIN clients cl ON cl.id = cd.client_id
      ORDER BY cl.company_name ASC, cd.created_at DESC
    `);
    return NextResponse.json({ success: true, data: rows });
  } catch (error) {
    console.error('Error in GET /api/discounts:', error);
    return NextResponse.json({ success: false, error: 'Error interno del servidor' }, { status: 500 });
  }
}

// ---------------------------------------------------------------------------
// POST /api/discounts
// Creates a new company discount.
// Body: { client_id, discount_pct, label?, valid_from?, valid_until? }
// ---------------------------------------------------------------------------
export async function POST(request) {
  const auth = await requireDashboardApiAuth('discounts');
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json();
    const clientId   = (body.client_id   || '').trim();
    const discountPct = parseFloat(body.discount_pct);
    const label      = (body.label       || '').trim() || null;
    const validFrom  = body.valid_from   || null;
    const validUntil = body.valid_until  || null;

    if (!clientId) {
      return NextResponse.json({ success: false, error: 'Empresa es obligatoria' }, { status: 400 });
    }
    if (isNaN(discountPct) || discountPct < 0 || discountPct > 100) {
      return NextResponse.json({ success: false, error: 'Descuento debe ser entre 0 y 100' }, { status: 400 });
    }

    // Verify client exists
    const [[client]] = await pool.query(
      'SELECT id FROM clients WHERE id = ?',
      [clientId]
    );
    if (!client) {
      return NextResponse.json({ success: false, error: 'Empresa no encontrada' }, { status: 404 });
    }

    const id = crypto.randomUUID();
    await pool.query(
      `INSERT INTO client_discounts (id, client_id, discount_pct, label, valid_from, valid_until)
       VALUES (?, ?, ?, ?, COALESCE(?, NOW()), ?)`,
      [id, clientId, discountPct, label, validFrom, validUntil]
    );

    const [[row]] = await pool.query(
      `SELECT cd.id, cd.client_id,
              COALESCE(NULLIF(TRIM(cl.company_name), ''), cl.name) AS company_name,
              cl.nit, cd.discount_pct, cd.label, cd.valid_from, cd.valid_until, cd.created_at
       FROM client_discounts cd
       JOIN clients cl ON cl.id = cd.client_id
       WHERE cd.id = ?`,
      [id]
    );

    return NextResponse.json({ success: true, data: row });
  } catch (error) {
    console.error('Error in POST /api/discounts:', error);
    return NextResponse.json({ success: false, error: 'Error interno del servidor' }, { status: 500 });
  }
}

// ---------------------------------------------------------------------------
// PATCH /api/discounts
// Updates an existing discount.
// Body: { id, discount_pct?, label?, valid_from?, valid_until? }
// ---------------------------------------------------------------------------
export async function PATCH(request) {
  const auth = await requireDashboardApiAuth('discounts');
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json();
    const { id } = body;

    if (!id) {
      return NextResponse.json({ success: false, error: 'ID es obligatorio' }, { status: 400 });
    }

    const fields = [];
    const params = [];

    if (body.discount_pct !== undefined) {
      const pct = parseFloat(body.discount_pct);
      if (isNaN(pct) || pct < 0 || pct > 100) {
        return NextResponse.json({ success: false, error: 'Descuento debe ser entre 0 y 100' }, { status: 400 });
      }
      fields.push('discount_pct = ?'); params.push(pct);
    }
    if (body.label !== undefined) {
      fields.push('label = ?'); params.push((body.label || '').trim() || null);
    }
    if (body.valid_from !== undefined) {
      fields.push('valid_from = ?'); params.push(body.valid_from || null);
    }
    if (body.valid_until !== undefined) {
      fields.push('valid_until = ?'); params.push(body.valid_until || null);
    }

    if (!fields.length) {
      return NextResponse.json({ success: false, error: 'Nada que actualizar' }, { status: 400 });
    }

    params.push(id);
    const [result] = await pool.query(
      `UPDATE client_discounts SET ${fields.join(', ')} WHERE id = ?`,
      params
    );

    if (result.affectedRows === 0) {
      return NextResponse.json({ success: false, error: 'Descuento no encontrado' }, { status: 404 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error in PATCH /api/discounts:', error);
    return NextResponse.json({ success: false, error: 'Error interno del servidor' }, { status: 500 });
  }
}

// ---------------------------------------------------------------------------
// DELETE /api/discounts
// Deletes a discount.
// Accepts: ?id=... or body { id }
// ---------------------------------------------------------------------------
export async function DELETE(request) {
  const auth = await requireDashboardApiAuth('discounts');
  if (!auth.ok) return auth.response;

  try {
    const id = await getDiscountIdFromDeleteRequest(request);

    if (!id) {
      return NextResponse.json({ success: false, error: 'ID es obligatorio' }, { status: 400 });
    }

    const [result] = await pool.query(
      'DELETE FROM client_discounts WHERE id = ?',
      [id]
    );

    if (result.affectedRows === 0) {
      return NextResponse.json({ success: false, error: 'Descuento no encontrado' }, { status: 404 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error in DELETE /api/discounts:', error);
    return NextResponse.json({ success: false, error: 'Error interno del servidor' }, { status: 500 });
  }
}
