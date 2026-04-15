'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { SECTION_DEFINITIONS } from '@/lib/dashboard-permissions';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const SESSION_FETCH_TIMEOUT_MS = 8000;

  const refreshSession = useCallback(async () => {
    setLoading(true);
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), SESSION_FETCH_TIMEOUT_MS);

    try {
      const res = await fetch('/api/auth/me', {
        cache: 'no-store',
        signal: controller.signal,
      });
      const json = await res.json();
      if (json.success) {
        setUser(json.data.user);
      } else {
        setUser(null);
      }
    } catch {
      setUser(null);
    } finally {
      clearTimeout(timeoutId);
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshSession();
  }, [refreshSession]);

  const login = useCallback(async (email, password) => {
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password })
    });
    const json = await res.json();
    if (!json.success) {
      throw new Error(json.error || 'No fue posible iniciar sesion');
    }
    setUser(json.data.user);
    return json.data.user;
  }, []);

  const logout = useCallback(async () => {
    await fetch('/api/auth/logout', { method: 'POST' });
    setUser(null);
  }, []);

  const hasPermission = useCallback((permissionKey) => {
    if (!permissionKey) return true;
    return Boolean(user?.permissions?.[permissionKey]);
  }, [user]);

  const allowedSections = useMemo(() => {
    if (!user?.permissions) return [];
    return SECTION_DEFINITIONS.filter((section) => Boolean(user.permissions[section.key]));
  }, [user]);

  const value = useMemo(() => ({
    user,
    loading,
    login,
    logout,
    refreshSession,
    hasPermission,
    allowedSections,
    canManagePermissions: user?.role === 'admin' || user?.role === 'developer'
  }), [allowedSections, hasPermission, loading, login, logout, refreshSession, user]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return ctx;
}
