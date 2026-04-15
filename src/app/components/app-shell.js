'use client';

import Image from 'next/image';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import styles from '../layout.module.css';
import { NotificationProvider } from './notification-center';
import { AuthProvider, useAuth } from './auth-provider';
import { ThemeProvider, useTheme } from './theme-provider';

const MENU_ITEMS = [
  { section: 'GESTION', links: [
    { href: '/insights', label: 'Dashboard Insights', permission: 'insights' },
    { href: '/', label: 'Catalogo LUMINOTEST', permission: 'catalog' },
    { href: '/retilap', label: 'Catalogo RETILAP', permission: 'retilap' },
    { href: '/products', label: 'Productos', permission: 'products' },
    { href: '/quotations', label: 'Cotizaciones', permission: 'quotations' },
    { href: '/samples', label: 'Muestras', permission: 'samples' },
    { href: '/receptions', label: 'Recepciones', permission: 'receptions' }
  ]},
  { section: 'ADMINISTRACION', links: [
    { href: '/users', label: 'Usuarios App Interna', permission: 'users' },
    { href: '/client-users', label: 'Usuarios App Clientes', permission: 'clientUsers' },
    { href: '/discounts', label: 'Descuentos clientes', permission: 'discounts' },
    { href: '/permissions', label: 'Permisos Dashboard', permission: 'permissions' }
  ]}
];

function ShellBody({ children }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, loading, logout, hasPermission } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const [collapsedGroups, setCollapsedGroups] = useState({});

  const isLoginPage = pathname.startsWith('/login');

  useEffect(() => {
    if (!isLoginPage && !loading && !user) {
      const nextPath = pathname || '/';
      router.replace(`/login?next=${encodeURIComponent(nextPath)}`);
    }
  }, [isLoginPage, loading, pathname, router, user]);

  const handleLogout = async () => {
    await logout();
    router.replace('/login');
  };

  const visibleGroups = useMemo(() => {
    return MENU_ITEMS
      .map((group) => ({
        ...group,
        visibleLinks: group.links.filter((item) => hasPermission(item.permission))
      }))
      .filter((group) => group.visibleLinks.length > 0);
  }, [hasPermission]);

  const toggleGroup = (groupSection) => {
    setCollapsedGroups((prev) => ({
      ...prev,
      [groupSection]: !prev[groupSection]
    }));
  };

  if (isLoginPage) {
    return <>{children}</>;
  }

  if (loading) {
    return (
      <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', color: '#334155', fontWeight: 600 }}>
        Cargando sesion...
      </div>
    );
  }

  if (!user) {
    return (
      <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', color: 'var(--text-muted)', fontWeight: 600 }}>
        Redirigiendo al inicio de sesion...
      </div>
    );
  }

  const darkModeActive = isDark;

  return (
    <div className={styles.layoutWrapper}>
      <aside className={styles.sidebar}>
        <div className={styles.logoArea}>
          <div className={styles.brandHeader}>
            <div className={styles.brandLogoStack}>
              <Image
                src="/logo_luminotest_negro.svg"
                alt="LUMINOTEST"
                width={168}
                height={40}
                className={`${styles.brandLogo} ${darkModeActive ? styles.brandLogoHidden : styles.brandLogoVisible}`}
                priority
              />
              <Image
                src="/logo_luminotest.svg"
                alt="LUMINOTEST"
                width={168}
                height={40}
                className={`${styles.brandLogo} ${darkModeActive ? styles.brandLogoVisible : styles.brandLogoHidden}`}
                priority
              />
            </div>
            <button
              type="button"
              className={styles.themeToggle}
              onClick={toggleTheme}
              aria-label={darkModeActive ? 'Activar tema claro' : 'Activar tema oscuro'}
              title={darkModeActive ? 'Cambiar a tema claro' : 'Cambiar a tema oscuro'}
            >
              {darkModeActive ? '☀' : '☾'}
            </button>
          </div>
        </div>

        <div className={styles.userSummary}>
          <div className={styles.userSummaryName}>{user?.name || 'Usuario'}</div>
          <div className={styles.userSummaryRole}>{user?.role || 'sin rol'}</div>
        </div>

        <nav className={styles.nav}>
          {visibleGroups.map((group) => {
            const isCollapsed = Boolean(collapsedGroups[group.section]);

            return (
              <div key={group.section} className={styles.navGroup}>
                <button
                  type="button"
                  className={styles.navSectionButton}
                  onClick={() => toggleGroup(group.section)}
                  aria-expanded={!isCollapsed}
                >
                  <span className={styles.navSection}>{group.section}</span>
                  <span className={`${styles.navSectionChevron}${isCollapsed ? ` ${styles.navSectionChevronCollapsed}` : ''}`}>
                    ▾
                  </span>
                </button>

                <div className={`${styles.navGroupItems}${isCollapsed ? ` ${styles.navGroupItemsCollapsed}` : ''}`} aria-hidden={isCollapsed}>
                  {group.visibleLinks.map((item) => {
                    const active = pathname === item.href || (item.href !== '/' && pathname.startsWith(`${item.href}/`));
                    const className = `${styles.navItem}${active ? ` ${styles.activeNavItem}` : ''}`;
                    return (
                      <Link key={item.href} href={item.href} className={className} tabIndex={isCollapsed ? -1 : 0}>
                        <span className={styles.navItemDot}></span>
                        <span>{item.label}</span>
                      </Link>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </nav>

        <div className={styles.sidebarFooter}>
          <button
            type="button"
            onClick={handleLogout}
            className={styles.logoutButton}
          >
            Cerrar sesion
          </button>
        </div>
      </aside>

      <main className={styles.mainContent}>{children}</main>
    </div>
  );
}

export function AppShell({ children }) {
  return (
    <NotificationProvider>
      <ThemeProvider>
        <AuthProvider>
          <ShellBody>{children}</ShellBody>
        </AuthProvider>
      </ThemeProvider>
    </NotificationProvider>
  );
}
