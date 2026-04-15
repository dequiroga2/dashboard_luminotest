import { NextResponse } from 'next/server';
import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import pool from '@/lib/db';
import { requireDashboardApiAuth } from '@/lib/dashboard-auth-api';

export async function GET() {
  const auth = await requireDashboardApiAuth('users');
  if (!auth.ok) return auth.response;

  try {
    const [rows] = await pool.query(`
      SELECT id, name, email, created_at
      FROM users
      ORDER BY created_at DESC
    `);

    return NextResponse.json({ success: true, data: rows });
  } catch (error) {
    console.error('Error in GET /api/users:', error);
    return NextResponse.json({ success: false, error: 'Error interno del servidor' }, { status: 500 });
  }
}

export async function POST(request) {
  const auth = await requireDashboardApiAuth('users');
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json();
    const name = (body.name || '').trim();
    const email = (body.email || '').trim().toLowerCase();
    const password = body.password || '';

    if (!name || !email || !password) {
      return NextResponse.json(
        { success: false, error: 'Nombre, email y contraseña son obligatorios' },
        { status: 400 }
      );
    }

    if (password.length < 6) {
      return NextResponse.json(
        { success: false, error: 'La contraseña debe tener al menos 6 caracteres' },
        { status: 400 }
      );
    }

    const [[existingUser]] = await pool.query('SELECT id FROM users WHERE email = ?', [email]);
    if (existingUser) {
      return NextResponse.json(
        { success: false, error: 'Ya existe un usuario con ese correo' },
        { status: 400 }
      );
    }

    const id = crypto.randomUUID();
    const passwordHash = await bcrypt.hash(password, 10);

    await pool.query(
      'INSERT INTO users (id, name, email, password_hash) VALUES (?, ?, ?, ?)',
      [id, name, email, passwordHash]
    );

    return NextResponse.json({
      success: true,
      data: { id, name, email, message: 'Usuario creado correctamente' }
    });
  } catch (error) {
    console.error('Error in POST /api/users:', error);
    return NextResponse.json({ success: false, error: 'Error interno del servidor' }, { status: 500 });
  }
}

export async function DELETE(request) {
  const auth = await requireDashboardApiAuth('users');
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json();
    const id = body.id;

    if (!id) {
      return NextResponse.json({ success: false, error: 'El ID es obligatorio' }, { status: 400 });
    }

    const [result] = await pool.query('DELETE FROM users WHERE id = ?', [id]);

    if (result.affectedRows === 0) {
      return NextResponse.json({ success: false, error: 'Usuario no encontrado' }, { status: 404 });
    }

    return NextResponse.json({ success: true, data: { message: 'Usuario eliminado correctamente' } });
  } catch (error) {
    console.error('Error in DELETE /api/users:', error);
    return NextResponse.json({ success: false, error: 'Error interno del servidor' }, { status: 500 });
  }
}

export async function PATCH(request) {
  const auth = await requireDashboardApiAuth('users');
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json();
    const id = body.id;
    const password = body.password || '';

    if (!id || !password) {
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
    const [result] = await pool.query('UPDATE users SET password_hash = ? WHERE id = ?', [passwordHash, id]);

    if (result.affectedRows === 0) {
      return NextResponse.json({ success: false, error: 'Usuario no encontrado' }, { status: 404 });
    }

    return NextResponse.json({ success: true, data: { message: 'Contraseña restablecida correctamente' } });
  } catch (error) {
    console.error('Error in PATCH /api/users:', error);
    return NextResponse.json({ success: false, error: 'Error interno del servidor' }, { status: 500 });
  }
}
