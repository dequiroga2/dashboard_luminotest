import { NextResponse } from 'next/server';
import pool from '@/lib/db';
import { DASHBOARD_AUTH_COOKIE } from '@/lib/dashboard-auth-constants';
import { createDashboardAuthToken, verifyPassword } from '@/lib/dashboard-auth';
import { sanitizePermissions } from '@/lib/dashboard-permissions';

const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000;
const RATE_LIMIT_MAX_ATTEMPTS = 10;

function getAttemptStore() {
  if (!globalThis.__luminotestLoginAttemptStore) {
    globalThis.__luminotestLoginAttemptStore = new Map();
  }
  return globalThis.__luminotestLoginAttemptStore;
}

function getClientIp(request) {
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) {
    return forwarded.split(',')[0].trim();
  }
  return request.headers.get('x-real-ip') || 'unknown';
}

function checkRateLimit(key) {
  const store = getAttemptStore();
  const now = Date.now();

  for (const [storedKey, value] of store.entries()) {
    if (now - value.firstAttemptAt > RATE_LIMIT_WINDOW_MS) {
      store.delete(storedKey);
    }
  }

  const entry = store.get(key);
  if (!entry) return false;

  return entry.count >= RATE_LIMIT_MAX_ATTEMPTS && now - entry.firstAttemptAt <= RATE_LIMIT_WINDOW_MS;
}

function registerFailedAttempt(key) {
  const store = getAttemptStore();
  const now = Date.now();
  const current = store.get(key);

  if (!current || now - current.firstAttemptAt > RATE_LIMIT_WINDOW_MS) {
    store.set(key, { count: 1, firstAttemptAt: now });
    return;
  }

  store.set(key, { count: current.count + 1, firstAttemptAt: current.firstAttemptAt });
}

function clearFailedAttempts(key) {
  getAttemptStore().delete(key);
}

function parsePermissions(value) {
  if (!value) return null;
  if (typeof value === 'object') return value;
  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
}

export async function POST(request) {
  try {
    const body = await request.json();
    const email = (body.email || '').trim().toLowerCase();
    const password = body.password || '';
    const clientIp = getClientIp(request);
    const rateLimitKey = `${clientIp}:${email || 'no-email'}`;

    if (!email || !password) {
      return NextResponse.json(
        { success: false, error: 'Email y contrasena son obligatorios' },
        { status: 400 }
      );
    }

    if (checkRateLimit(rateLimitKey)) {
      return NextResponse.json(
        { success: false, error: 'Demasiados intentos. Intenta nuevamente en unos minutos.' },
        { status: 429 }
      );
    }

    const [rows] = await pool.query(
      `SELECT id, name, email, password_hash, role, permissions, is_active
       FROM dashboard_users
       WHERE email = ?
       LIMIT 1`,
      [email]
    );

    const user = rows[0];
    if (!user) {
      registerFailedAttempt(rateLimitKey);
      return NextResponse.json({ success: false, error: 'Credenciales invalidas' }, { status: 401 });
    }

    if (!user.is_active) {
      registerFailedAttempt(rateLimitKey);
      return NextResponse.json({ success: false, error: 'Usuario inactivo' }, { status: 403 });
    }

    const validPassword = await verifyPassword(password, user.password_hash);
    if (!validPassword) {
      registerFailedAttempt(rateLimitKey);
      return NextResponse.json({ success: false, error: 'Credenciales invalidas' }, { status: 401 });
    }

    const normalizedUser = {
      ...user,
      permissions: sanitizePermissions(parsePermissions(user.permissions), user.role)
    };

    const token = await createDashboardAuthToken(normalizedUser);
    clearFailedAttempts(rateLimitKey);

    await pool.query('UPDATE dashboard_users SET last_login_at = CURRENT_TIMESTAMP WHERE id = ?', [user.id]);

    const response = NextResponse.json({
      success: true,
      data: {
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
          permissions: normalizedUser.permissions
        }
      }
    });

    response.cookies.set(DASHBOARD_AUTH_COOKIE, token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      path: '/',
      maxAge: 60 * 60 * 12
    });

    return response;
  } catch (error) {
    console.error('Error in POST /api/auth/login:', error);
    return NextResponse.json({ success: false, error: 'Error interno del servidor' }, { status: 500 });
  }
}
