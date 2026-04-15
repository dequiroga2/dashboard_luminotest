export const DASHBOARD_ROLES = ['admin', 'developer', 'operator', 'viewer'];

export const DASHBOARD_PERMISSION_KEYS = [
  'insights',
  'catalog',
  'retilap',
  'products',
  'quotations',
  'samples',
  'receptions',
  'users',
  'clientUsers',
  'discounts',
  'permissions'
];

const FULL_ACCESS = DASHBOARD_PERMISSION_KEYS.reduce((acc, key) => {
  acc[key] = true;
  return acc;
}, {});

const OPERATOR_ACCESS = {
  insights: true,
  catalog: true,
  retilap: true,
  products: true,
  quotations: true,
  samples: true,
  receptions: true,
  users: false,
  clientUsers: false,
  discounts: false,
  permissions: false
};

const VIEWER_ACCESS = {
  insights: true,
  catalog: true,
  retilap: true,
  products: false,
  quotations: true,
  samples: true,
  receptions: true,
  users: false,
  clientUsers: false,
  discounts: false,
  permissions: false
};

export function defaultPermissionsForRole(role) {
  if (role === 'admin' || role === 'developer') return { ...FULL_ACCESS };
  if (role === 'operator') return { ...OPERATOR_ACCESS };
  return { ...VIEWER_ACCESS };
}

export function sanitizePermissions(rawPermissions, role) {
  const base = defaultPermissionsForRole(role);
  if (!rawPermissions || typeof rawPermissions !== 'object') {
    return base;
  }

  const normalized = { ...base };
  for (const key of DASHBOARD_PERMISSION_KEYS) {
    if (key in rawPermissions) {
      normalized[key] = Boolean(rawPermissions[key]);
    }
  }

  if (role === 'admin' || role === 'developer') {
    return { ...FULL_ACCESS };
  }

  return normalized;
}

export function hasPermission(permissions, permissionKey) {
  if (!permissionKey) return true;
  return Boolean(permissions?.[permissionKey]);
}

export const SECTION_DEFINITIONS = [
  { key: 'insights', label: 'Dashboard Insights', pagePath: '/insights' },
  { key: 'catalog', label: 'Catalogo LUMINOTEST', pagePath: '/' },
  { key: 'retilap', label: 'Catalogo RETILAP', pagePath: '/retilap' },
  { key: 'products', label: 'Productos', pagePath: '/products' },
  { key: 'quotations', label: 'Cotizaciones', pagePath: '/quotations' },
  { key: 'samples', label: 'Muestras', pagePath: '/samples' },
  { key: 'receptions', label: 'Recepciones', pagePath: '/receptions' },
  { key: 'users', label: 'Usuarios App Interna', pagePath: '/users' },
  { key: 'clientUsers', label: 'Usuarios App Clientes', pagePath: '/client-users' },
  { key: 'discounts', label: 'Descuentos clientes', pagePath: '/discounts' },
  { key: 'permissions', label: 'Permisos Dashboard', pagePath: '/permissions' }
];
