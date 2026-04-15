import { NextResponse } from 'next/server';
import { DASHBOARD_AUTH_COOKIE } from '@/lib/dashboard-auth-constants';

export async function POST() {
  const response = NextResponse.json({ success: true, data: { message: 'Sesion cerrada' } });
  response.cookies.set(DASHBOARD_AUTH_COOKIE, '', {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: 0
  });
  return response;
}
