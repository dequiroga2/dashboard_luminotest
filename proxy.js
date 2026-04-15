import { NextResponse } from 'next/server';
import { verifyDashboardAuthToken } from '@/lib/dashboard-token';
import { DASHBOARD_AUTH_COOKIE } from '@/lib/dashboard-auth-constants';
import { hasPermission } from '@/lib/dashboard-permissions';

const PUBLIC_PATHS = ['/login'];
const PUBLIC_API_PATHS = ['/api/auth/login'];

const PAGE_PERMISSION_MAP = {
  '/': 'catalog',
  '/insights': 'insights',
  '/retilap': 'retilap',
  '/products': 'products',
  '/quotations': 'quotations',
  '/samples': 'samples',
  '/receptions': 'receptions',
  '/users': 'users',
  '/client-users': 'clientUsers',
  '/discounts': 'discounts',
  '/permissions': 'permissions'
};

const API_PERMISSION_MAP = [
  { prefix: '/api/auth/me', permission: null },
  { prefix: '/api/auth/logout', permission: null },
  { prefix: '/api/dashboard-users', permission: 'permissions' },
  { prefix: '/api/tests', permission: 'catalog' },
  { prefix: '/api/retilap', permission: 'retilap' },
  { prefix: '/api/products-management', permission: 'products' },
  { prefix: '/api/products', permission: 'catalog' },
  { prefix: '/api/tests-list', permission: 'products' },
  { prefix: '/api/quotations-admin', permission: 'quotations' },
  { prefix: '/api/samples', permission: 'samples' },
  { prefix: '/api/receptions', permission: 'receptions' },
  { prefix: '/api/insights', permission: 'insights' },
  { prefix: '/api/users', permission: 'users' },
  { prefix: '/api/client-users', permission: 'clientUsers' },
  { prefix: '/api/companies', permission: 'clientUsers' },
  { prefix: '/api/discounts', permission: 'discounts' }
];

function getPermissionForApi(pathname) {
  const match = API_PERMISSION_MAP.find((entry) => pathname.startsWith(entry.prefix));
  return match?.permission;
}

function getPermissionForPage(pathname) {
  if (pathname in PAGE_PERMISSION_MAP) {
    return PAGE_PERMISSION_MAP[pathname];
  }

  for (const [path, permission] of Object.entries(PAGE_PERMISSION_MAP)) {
    if (path !== '/' && pathname.startsWith(`${path}/`)) {
      return permission;
    }
  }

  return null;
}

function unauthorizedApiResponse(status = 401, message = 'No autenticado') {
  return NextResponse.json({ success: false, error: message }, { status });
}

export async function proxy(request) {
  const { pathname } = request.nextUrl;

  if (pathname.startsWith('/_next') || pathname.startsWith('/favicon') || pathname.startsWith('/public')) {
    return NextResponse.next();
  }

  if (PUBLIC_PATHS.includes(pathname)) {
    return NextResponse.next();
  }

  if (PUBLIC_API_PATHS.some((path) => pathname.startsWith(path))) {
    return NextResponse.next();
  }

  const token = request.cookies.get(DASHBOARD_AUTH_COOKIE)?.value;

  if (!token) {
    if (pathname.startsWith('/api/')) return unauthorizedApiResponse(401, 'No autenticado');
    const loginUrl = new URL('/login', request.url);
    loginUrl.searchParams.set('next', pathname);
    return NextResponse.redirect(loginUrl);
  }

  let user;
  try {
    user = await verifyDashboardAuthToken(token);
  } catch {
    if (pathname.startsWith('/api/')) return unauthorizedApiResponse(401, 'Sesion invalida');
    const response = NextResponse.redirect(new URL('/login', request.url));
    response.cookies.delete(DASHBOARD_AUTH_COOKIE);
    return response;
  }

  if (!user?.isActive) {
    if (pathname.startsWith('/api/')) return unauthorizedApiResponse(403, 'Usuario inactivo');
    return NextResponse.redirect(new URL('/login', request.url));
  }

  if (pathname.startsWith('/api/')) {
    const permission = getPermissionForApi(pathname);
    if (permission && !hasPermission(user.permissions, permission)) {
      return unauthorizedApiResponse(403, 'Sin permisos para esta accion');
    }
    return NextResponse.next();
  }

  const pagePermission = getPermissionForPage(pathname);
  if (pagePermission && !hasPermission(user.permissions, pagePermission)) {
    return NextResponse.redirect(new URL('/insights', request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)']
};
