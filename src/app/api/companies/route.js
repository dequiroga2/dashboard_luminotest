import { NextResponse } from 'next/server';
import crypto from 'crypto';
import pool from '@/lib/db';
import { requireDashboardApiAuth } from '@/lib/dashboard-auth-api';

export async function POST(request) {
  const auth = await requireDashboardApiAuth('clientUsers');
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json();
    const companyName = (body.company_name || '').trim();
    const legalName = (body.legal_name || '').trim();
    const nit = (body.nit || '').trim();
    const address = (body.address || '').trim() || null;
    const phone = (body.phone || '').trim() || null;
    const city = (body.city || '').trim() || null;

    if (!companyName) {
      return NextResponse.json(
        { success: false, error: 'Nombre de empresa es obligatorio' },
        { status: 400 }
      );
    }

    const id = crypto.randomUUID();

    await pool.query(
      `INSERT INTO clients (id, name, company_name, legal_name, nit, address, phone, city, is_active)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)`,
      [id, companyName, companyName, legalName || null, nit || null, address, phone, city]
    );

    const [rows] = await pool.query(
      `SELECT
         id,
         COALESCE(NULLIF(TRIM(company_name), ''), name) AS company_name,
         legal_name,
         nit,
         address,
         phone,
         city,
         is_active,
         created_at
       FROM clients
       WHERE id = ?`,
      [id]
    );

    return NextResponse.json({ success: true, data: rows[0] });
  } catch (error) {
    console.error('Error in POST /api/companies:', error);
    return NextResponse.json({ success: false, error: 'Error interno del servidor' }, { status: 500 });
  }
}

export async function PATCH(request) {
  const auth = await requireDashboardApiAuth('clientUsers');
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json();
    const id = body.id;
    const companyName = (body.company_name || '').trim();
    const legalName = (body.legal_name || '').trim() || null;
    const nit = (body.nit || '').trim() || null;
    const address = (body.address || '').trim() || null;
    const phone = (body.phone || '').trim() || null;
    const city = (body.city || '').trim() || null;

    if (!id) {
      return NextResponse.json({ success: false, error: 'El ID es obligatorio' }, { status: 400 });
    }

    if (!companyName) {
      return NextResponse.json(
        { success: false, error: 'Nombre de empresa es obligatorio' },
        { status: 400 }
      );
    }

    const [result] = await pool.query(
      `UPDATE clients
       SET name = ?,
           company_name = ?,
           legal_name = ?,
           nit = ?,
           address = ?,
           phone = ?,
           city = ?
       WHERE id = ?`,
      [companyName, companyName, legalName, nit, address, phone, city, id]
    );

    if (result.affectedRows === 0) {
      return NextResponse.json({ success: false, error: 'Empresa no encontrada' }, { status: 404 });
    }

    const [rows] = await pool.query(
      `SELECT
         id,
         COALESCE(NULLIF(TRIM(company_name), ''), name) AS company_name,
         legal_name,
         nit,
         address,
         phone,
         city,
         is_active,
         created_at
       FROM clients
       WHERE id = ?`,
      [id]
    );

    return NextResponse.json({ success: true, data: rows[0] });
  } catch (error) {
    console.error('Error in PATCH /api/companies:', error);
    return NextResponse.json({ success: false, error: 'Error interno del servidor' }, { status: 500 });
  }
}
