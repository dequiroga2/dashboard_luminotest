import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import pool from '@/lib/db';
import { verifyDashboardAuthToken } from '@/lib/dashboard-token';
import { DASHBOARD_AUTH_COOKIE } from '@/lib/dashboard-auth-constants';
import { hasPermission, sanitizePermissions, defaultPermissionsForRole } from '@/lib/dashboard-permissions';

function parsePermissions(value, role) {
  if (!value) return defaultPermissionsForRole(role);
  if (typeof value === 'object') return sanitizePermissions(value, role);
  try {
    return sanitizePermissions(JSON.parse(value), role);
  } catch {
    return defaultPermissionsForRole(role);
  }
}

export async function getCurrentDashboardUserFromCookies() {
  const cookieStore = await cookies();
  const token = cookieStore.get(DASHBOARD_AUTH_COOKIE)?.value;
  if (!token) return null;

  try {
    const tokenUser = await verifyDashboardAuthToken(token);
    if (!tokenUser?.id || !tokenUser?.isActive) return null;

    const [rows] = await pool.query(
      {
        sql: `SELECT id, name, email, role, permissions, is_active
              FROM dashboard_users
              WHERE id = ?
              LIMIT 1`,
        timeout: 5000,
      },
      [tokenUser.id]
    );

    const currentUser = rows[0];
    if (!currentUser || !currentUser.is_active) return null;

    return {
      id: currentUser.id,
      name: currentUser.name,
      email: currentUser.email,
      role: currentUser.role,
      permissions: parsePermissions(currentUser.permissions, currentUser.role),
      isActive: Boolean(currentUser.is_active)
    };
  } catch {
    return null;
  }
}

export async function requireDashboardApiAuth(permissionKey = null) {
  const user = await getCurrentDashboardUserFromCookies();

  if (!user) {
    return {
      ok: false,
      response: NextResponse.json(
        { success: false, error: 'No autenticado' },
        { status: 401 }
      )
    };
  }

  if (permissionKey && !hasPermission(user.permissions, permissionKey)) {
    return {
      ok: false,
      response: NextResponse.json(
        { success: false, error: 'Sin permisos para esta accion' },
        { status: 403 }
      )
    };
  }

  return { ok: true, user };
}
