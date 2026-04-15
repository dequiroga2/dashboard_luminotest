import { NextResponse } from 'next/server';
import crypto from 'crypto';
import pool from '@/lib/db';
import { hashPassword } from '@/lib/dashboard-auth';
import { requireDashboardApiAuth } from '@/lib/dashboard-auth-api';
import { DASHBOARD_ROLES, sanitizePermissions, defaultPermissionsForRole } from '@/lib/dashboard-permissions';

function parsePermissions(value, role) {
  if (!value) return defaultPermissionsForRole(role);
  if (typeof value === 'object') return sanitizePermissions(value, role);
  try {
    return sanitizePermissions(JSON.parse(value), role);
  } catch {
    return defaultPermissionsForRole(role);
  }
}

function normalizeRole(value) {
  const role = (value || 'viewer').trim().toLowerCase();
  return DASHBOARD_ROLES.includes(role) ? role : 'viewer';
}

async function getPrivilegedUserCount() {
  const [[row]] = await pool.query(
    "SELECT COUNT(*) AS total FROM dashboard_users WHERE role IN ('admin','developer') AND is_active = 1"
  );
  return Number(row?.total || 0);
}

export async function GET() {
  const auth = await requireDashboardApiAuth('permissions');
  if (!auth.ok) return auth.response;

  try {
    const [rows] = await pool.query(
      `SELECT id, name, email, role, permissions, is_active, created_at, updated_at, last_login_at
       FROM dashboard_users
       ORDER BY created_at DESC`
    );

    const users = rows.map((row) => ({
      ...row,
      is_active: Boolean(row.is_active),
      permissions: parsePermissions(row.permissions, row.role)
    }));

    return NextResponse.json({ success: true, data: users });
  } catch (error) {
    console.error('Error in GET /api/dashboard-users:', error);
    return NextResponse.json({ success: false, error: 'Error interno del servidor' }, { status: 500 });
  }
}

export async function POST(request) {
  const auth = await requireDashboardApiAuth('permissions');
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json();
    const name = (body.name || '').trim();
    const email = (body.email || '').trim().toLowerCase();
    const password = body.password || '';
    const role = normalizeRole(body.role);
    const isActive = body.is_active !== false;

    if (!name || !email || !password) {
      return NextResponse.json(
        { success: false, error: 'Nombre, email y contrasena son obligatorios' },
        { status: 400 }
      );
    }

    if (password.length < 8) {
      return NextResponse.json(
        { success: false, error: 'La contrasena debe tener minimo 8 caracteres' },
        { status: 400 }
      );
    }

    const [[existing]] = await pool.query('SELECT id FROM dashboard_users WHERE email = ?', [email]);
    if (existing) {
      return NextResponse.json(
        { success: false, error: 'Ya existe un usuario con ese correo' },
        { status: 400 }
      );
    }

    const permissions = sanitizePermissions(body.permissions, role);
    const passwordHash = await hashPassword(password);
    const id = crypto.randomUUID();

    await pool.query(
      `INSERT INTO dashboard_users
       (id, name, email, password_hash, role, permissions, is_active)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [id, name, email, passwordHash, role, JSON.stringify(permissions), isActive ? 1 : 0]
    );

    return NextResponse.json({
      success: true,
      data: { id, name, email, role, is_active: isActive, permissions }
    });
  } catch (error) {
    console.error('Error in POST /api/dashboard-users:', error);
    return NextResponse.json({ success: false, error: 'Error interno del servidor' }, { status: 500 });
  }
}

export async function PATCH(request) {
  const auth = await requireDashboardApiAuth('permissions');
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json();
    const id = body.id;
    const action = body.action || 'update_profile';

    if (!id) {
      return NextResponse.json({ success: false, error: 'El ID es obligatorio' }, { status: 400 });
    }

    const [[target]] = await pool.query(
      'SELECT id, role, is_active FROM dashboard_users WHERE id = ?',
      [id]
    );

    if (!target) {
      return NextResponse.json({ success: false, error: 'Usuario no encontrado' }, { status: 404 });
    }

    if (action === 'reset_password') {
      const password = body.password || '';
      if (password.length < 8) {
        return NextResponse.json(
          { success: false, error: 'La contrasena debe tener minimo 8 caracteres' },
          { status: 400 }
        );
      }
      const passwordHash = await hashPassword(password);
      await pool.query(
        'UPDATE dashboard_users SET password_hash = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
        [passwordHash, id]
      );
      return NextResponse.json({ success: true, data: { message: 'Contrasena actualizada' } });
    }

    const name = (body.name || '').trim();
    const email = (body.email || '').trim().toLowerCase();
    const role = normalizeRole(body.role || target.role);
    const isActive = body.is_active !== false;
    const permissions = sanitizePermissions(body.permissions, role);

    if (!name || !email) {
      return NextResponse.json(
        { success: false, error: 'Nombre y email son obligatorios' },
        { status: 400 }
      );
    }

    const [[duplicateEmail]] = await pool.query(
      'SELECT id FROM dashboard_users WHERE email = ? AND id <> ?',
      [email, id]
    );
    if (duplicateEmail) {
      return NextResponse.json(
        { success: false, error: 'Ya existe otro usuario con ese correo' },
        { status: 400 }
      );
    }

    const isDowngradingPrivilegedRole =
      (target.role === 'admin' || target.role === 'developer') &&
      !(role === 'admin' || role === 'developer');

    const isDisablingPrivilegedUser =
      (target.role === 'admin' || target.role === 'developer') &&
      target.is_active === 1 &&
      !isActive;

    if ((isDowngradingPrivilegedRole || isDisablingPrivilegedUser) && id !== auth.user.id) {
      const privilegedCount = await getPrivilegedUserCount();
      if (privilegedCount <= 1) {
        return NextResponse.json(
          { success: false, error: 'Debe existir al menos un usuario admin o developer activo' },
          { status: 400 }
        );
      }
    }

    if ((isDowngradingPrivilegedRole || isDisablingPrivilegedUser) && id === auth.user.id) {
      return NextResponse.json(
        { success: false, error: 'No puedes quitar tu propio acceso privilegiado desde esta sesion' },
        { status: 400 }
      );
    }

    await pool.query(
      `UPDATE dashboard_users
       SET name = ?,
           email = ?,
           role = ?,
           permissions = ?,
           is_active = ?,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = ?`,
      [name, email, role, JSON.stringify(permissions), isActive ? 1 : 0, id]
    );

    return NextResponse.json({ success: true, data: { message: 'Usuario actualizado' } });
  } catch (error) {
    console.error('Error in PATCH /api/dashboard-users:', error);
    return NextResponse.json({ success: false, error: 'Error interno del servidor' }, { status: 500 });
  }
}

export async function DELETE(request) {
  const auth = await requireDashboardApiAuth('permissions');
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json();
    const id = body.id;

    if (!id) {
      return NextResponse.json({ success: false, error: 'El ID es obligatorio' }, { status: 400 });
    }

    if (id === auth.user.id) {
      return NextResponse.json(
        { success: false, error: 'No puedes eliminar tu propio usuario' },
        { status: 400 }
      );
    }

    const [[target]] = await pool.query(
      'SELECT id, role, is_active FROM dashboard_users WHERE id = ?',
      [id]
    );

    if (!target) {
      return NextResponse.json({ success: false, error: 'Usuario no encontrado' }, { status: 404 });
    }

    if ((target.role === 'admin' || target.role === 'developer') && target.is_active === 1) {
      const privilegedCount = await getPrivilegedUserCount();
      if (privilegedCount <= 1) {
        return NextResponse.json(
          { success: false, error: 'Debe existir al menos un usuario admin o developer activo' },
          { status: 400 }
        );
      }
    }

    await pool.query('DELETE FROM dashboard_users WHERE id = ?', [id]);

    return NextResponse.json({ success: true, data: { message: 'Usuario eliminado' } });
  } catch (error) {
    console.error('Error in DELETE /api/dashboard-users:', error);
    return NextResponse.json({ success: false, error: 'Error interno del servidor' }, { status: 500 });
  }
}
