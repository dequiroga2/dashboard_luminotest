import { NextResponse } from 'next/server';
import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import pool from '@/lib/db';
import { requireDashboardApiAuth } from '@/lib/dashboard-auth-api';

export async function GET() {
  const auth = await requireDashboardApiAuth('clientUsers');
  if (!auth.ok) return auth.response;

  try {
    const [users] = await pool.query(`
      SELECT
        cc.id,
        cc.client_id,
        COALESCE(NULLIF(TRIM(c.company_name), ''), c.name) AS company_name,
        cc.name,
        cc.email,
        cc.role,
        cc.is_primary,
        cc.is_active,
        cc.created_at
      FROM client_contacts cc
      JOIN clients c ON c.id = cc.client_id
      ORDER BY c.name ASC, cc.is_primary DESC, cc.created_at DESC
    `);

    const [clients] = await pool.query(`
      SELECT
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
      ORDER BY company_name ASC, name ASC
    `);

    return NextResponse.json({ success: true, data: { users, clients } });
  } catch (error) {
    console.error('Error in GET /api/client-users:', error);
    return NextResponse.json({ success: false, error: 'Error interno del servidor' }, { status: 500 });
  }
}

export async function POST(request) {
  const auth = await requireDashboardApiAuth('clientUsers');
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json();
    const clientId = body.client_id || body.company_id;
    const name = (body.name || '').trim();
    const email = (body.email || '').trim().toLowerCase();
    const password = body.password || '';

    if (!clientId || !name || !email || !password) {
      return NextResponse.json(
        { success: false, error: 'Empresa, nombre, email y contraseña son obligatorios' },
        { status: 400 }
      );
    }

    if (password.length < 6) {
      return NextResponse.json(
        { success: false, error: 'La contraseña debe tener al menos 6 caracteres' },
        { status: 400 }
      );
    }

    const [[existingEmail]] = await pool.query('SELECT id FROM client_contacts WHERE email = ?', [email]);
    if (existingEmail) {
      return NextResponse.json(
        { success: false, error: 'Ya existe un usuario de cliente con ese correo' },
        { status: 400 }
      );
    }

    const [[existingClient]] = await pool.query('SELECT id FROM clients WHERE id = ?', [clientId]);
    if (!existingClient) {
      return NextResponse.json({ success: false, error: 'La empresa seleccionada no existe' }, { status: 400 });
    }

    const isPrimary = Boolean(body.is_primary);

    const id = crypto.randomUUID();
    const passwordHash = await bcrypt.hash(password, 10);

    // If flagged as primary, unset any existing primary for this company first
    if (isPrimary) {
      await pool.query(
        'UPDATE client_contacts SET is_primary = 0 WHERE client_id = ?',
        [clientId]
      );
    }

    await pool.query(
      `INSERT INTO client_contacts
        (id, client_id, name, email, password_hash, role, is_primary, is_active)
       VALUES (?, ?, ?, ?, ?, 'viewer', ?, 1)`,
      [id, clientId, name, email, passwordHash, isPrimary ? 1 : 0]
    );

    return NextResponse.json({
      success: true,
      data: { id, company_id: clientId, name, email, is_primary: isPrimary, message: 'Usuario cliente creado correctamente' }
    });
  } catch (error) {
    console.error('Error in POST /api/client-users:', error);
    return NextResponse.json({ success: false, error: 'Error interno del servidor' }, { status: 500 });
  }
}

export async function DELETE(request) {
  const auth = await requireDashboardApiAuth('clientUsers');
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json();
    const id = body.id;

    if (!id) {
      return NextResponse.json({ success: false, error: 'El ID es obligatorio' }, { status: 400 });
    }

    const [result] = await pool.query('DELETE FROM client_contacts WHERE id = ?', [id]);

    if (result.affectedRows === 0) {
      return NextResponse.json({ success: false, error: 'Usuario cliente no encontrado' }, { status: 404 });
    }

    return NextResponse.json({ success: true, data: { message: 'Usuario cliente eliminado correctamente' } });
  } catch (error) {
    console.error('Error in DELETE /api/client-users:', error);
    return NextResponse.json({ success: false, error: 'Error interno del servidor' }, { status: 500 });
  }
}

export async function PATCH(request) {
  const auth = await requireDashboardApiAuth('clientUsers');
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json();
    const id = body.id;

    if (!id) {
      return NextResponse.json({ success: false, error: 'El ID es obligatorio' }, { status: 400 });
    }

    // ── Action: update basic user data ───────────────────────────────────────
    if (body.action === 'update_user') {
      const clientId = body.client_id || body.company_id;
      const name = (body.name || '').trim();
      const email = (body.email || '').trim().toLowerCase();
      const isPrimary = Boolean(body.is_primary);

      if (!clientId || !name || !email) {
        return NextResponse.json(
          { success: false, error: 'Empresa, nombre y email son obligatorios' },
          { status: 400 }
        );
      }

      const [[existingUser]] = await pool.query('SELECT id FROM client_contacts WHERE id = ?', [id]);
      if (!existingUser) {
        return NextResponse.json({ success: false, error: 'Usuario cliente no encontrado' }, { status: 404 });
      }

      const [[existingClient]] = await pool.query('SELECT id FROM clients WHERE id = ?', [clientId]);
      if (!existingClient) {
        return NextResponse.json({ success: false, error: 'La empresa seleccionada no existe' }, { status: 400 });
      }

      const [[duplicateEmail]] = await pool.query(
        'SELECT id FROM client_contacts WHERE email = ? AND id <> ?',
        [email, id]
      );
      if (duplicateEmail) {
        return NextResponse.json(
          { success: false, error: 'Ya existe otro usuario de cliente con ese correo' },
          { status: 400 }
        );
      }

      if (isPrimary) {
        await pool.query('UPDATE client_contacts SET is_primary = 0 WHERE client_id = ?', [clientId]);
      }

      const [result] = await pool.query(
        `UPDATE client_contacts
         SET client_id = ?,
             name = ?,
             email = ?,
             is_primary = ?
         WHERE id = ?`,
        [clientId, name, email, isPrimary ? 1 : 0, id]
      );

      if (result.affectedRows === 0) {
        return NextResponse.json({ success: false, error: 'Usuario cliente no encontrado' }, { status: 404 });
      }

      return NextResponse.json({ success: true, data: { message: 'Usuario cliente actualizado correctamente' } });
    }

    // ── Action: set as primary contact for its company ───────────────────────
    if (body.set_primary === true) {
      // Find the client_id for this contact
      const [[contact]] = await pool.query(
        'SELECT client_id FROM client_contacts WHERE id = ?',
        [id]
      );
      if (!contact) {
        return NextResponse.json({ success: false, error: 'Usuario cliente no encontrado' }, { status: 404 });
      }
      // Unset all primaries for the company, then set this one
      await pool.query('UPDATE client_contacts SET is_primary = 0 WHERE client_id = ?', [contact.client_id]);
      await pool.query('UPDATE client_contacts SET is_primary = 1 WHERE id = ?', [id]);
      return NextResponse.json({ success: true, data: { message: 'Contacto principal actualizado' } });
    }

    // ── Action: reset password ───────────────────────────────────────────────
    const password = body.password || '';

    if (!password) {
      return NextResponse.json(
        { success: false, error: 'El ID y la nueva contraseña son obligatorios' },
        { status: 400 }
      );
    }

    if (password.length < 6) {
      return NextResponse.json(
        { success: false, error: 'La contraseña debe tener al menos 6 caracteres' },
        { status: 400 }
      );
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const [result] = await pool.query('UPDATE client_contacts SET password_hash = ? WHERE id = ?', [passwordHash, id]);

    if (result.affectedRows === 0) {
      return NextResponse.json({ success: false, error: 'Usuario cliente no encontrado' }, { status: 404 });
    }

    return NextResponse.json({ success: true, data: { message: 'Contraseña de usuario cliente restablecida correctamente' } });
  } catch (error) {
    console.error('Error in PATCH /api/client-users:', error);
    return NextResponse.json({ success: false, error: 'Error interno del servidor' }, { status: 500 });
  }
}
