import { SignJWT, jwtVerify } from 'jose';
import { sanitizePermissions } from '@/lib/dashboard-permissions';

function jwtSecret() {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error('JWT_SECRET no esta configurado en variables de entorno.');
  }
  return new TextEncoder().encode(secret);
}

export async function createDashboardAuthToken(user) {
  const role = user.role || 'viewer';
  const permissions = sanitizePermissions(user.permissions, role);

  return new SignJWT({
    sub: user.id,
    email: user.email,
    name: user.name,
    role,
    permissions,
    isActive: Boolean(user.is_active ?? true)
  })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('12h')
    .sign(jwtSecret());
}

export async function verifyDashboardAuthToken(token) {
  const { payload } = await jwtVerify(token, jwtSecret());
  return {
    id: payload.sub,
    email: payload.email,
    name: payload.name,
    role: payload.role,
    permissions: sanitizePermissions(payload.permissions, payload.role),
    isActive: Boolean(payload.isActive ?? true)
  };
}
