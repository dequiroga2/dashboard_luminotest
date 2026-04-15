import { NextResponse } from 'next/server';
import { getCurrentDashboardUserFromCookies } from '@/lib/dashboard-auth-api';

export async function GET() {
  try {
    const user = await getCurrentDashboardUserFromCookies();
    if (!user) {
      return NextResponse.json({ success: false, error: 'No autenticado' }, { status: 401 });
    }

    return NextResponse.json({ success: true, data: { user } });
  } catch (error) {
    console.error('Error in GET /api/auth/me:', error);
    return NextResponse.json({ success: false, error: 'Error interno del servidor' }, { status: 500 });
  }
}
