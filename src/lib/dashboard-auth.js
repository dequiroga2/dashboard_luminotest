import bcrypt from 'bcryptjs';
import { createDashboardAuthToken, verifyDashboardAuthToken } from '@/lib/dashboard-token';
import { DASHBOARD_AUTH_COOKIE } from '@/lib/dashboard-auth-constants';

export async function hashPassword(password) {
  return bcrypt.hash(password, 10);
}

export async function verifyPassword(password, passwordHash) {
  if (!passwordHash) return false;
  return bcrypt.compare(password, passwordHash);
}

export { createDashboardAuthToken, verifyDashboardAuthToken };
