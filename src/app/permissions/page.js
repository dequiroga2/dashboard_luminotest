'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import styles from '../dashboard.module.css';
import { useNotifier } from '../components/notification-center';
import { DASHBOARD_ROLES, SECTION_DEFINITIONS, defaultPermissionsForRole } from '@/lib/dashboard-permissions';

const EMPTY_CREATE_FORM = {
  name: '',
  email: '',
  password: '',
  role: 'viewer',
  is_active: true,
  permissions: defaultPermissionsForRole('viewer')
};

const EMPTY_EDIT_FORM = {
  id: '',
  name: '',
  email: '',
  role: 'viewer',
  is_active: true,
  permissions: defaultPermissionsForRole('viewer')
};

const EMPTY_RESET_FORM = {
  id: '',
  name: '',
  password: ''
};

function formatDate(value) {
  if (!value) return 'Sin fecha';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Sin fecha';
  return new Intl.DateTimeFormat('es-CO', { dateStyle: 'medium', timeStyle: 'short' }).format(date);
}

function normalizePermissions(role, permissions) {
  const base = defaultPermissionsForRole(role);
  return { ...base, ...(permissions || {}) };
}

function isPrivilegedRole(role) {
  return role === 'admin' || role === 'developer';
}

function PermissionChecklist({ role, permissions, onToggle, disabled }) {
  const effectivePermissions = normalizePermissions(role, permissions);

  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: '0.5rem 0.9rem' }}>
      {SECTION_DEFINITIONS.map((section) => {
        const checked = Boolean(effectivePermissions[section.key]);
        const blockByRole = isPrivilegedRole(role);
        return (
          <label
            key={section.key}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
              padding: '0.45rem 0.6rem',
              border: '1px solid #e2e8f0',
              borderRadius: 10,
              opacity: disabled ? 0.7 : 1,
              background: checked ? '#f0f9ff' : '#fff'
            }}
          >
            <input
              type="checkbox"
              checked={checked}
              disabled={disabled || blockByRole}
              onChange={(e) => onToggle(section.key, e.target.checked)}
            />
            <span style={{ fontSize: '0.9rem', color: '#334155', fontWeight: 600 }}>{section.label}</span>
          </label>
        );
      })}
    </div>
  );
}

export default function PermissionsPage() {
  const { notify, confirmAction } = useNotifier();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');

  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isResetModalOpen, setIsResetModalOpen] = useState(false);

  const [createForm, setCreateForm] = useState(EMPTY_CREATE_FORM);
  const [editForm, setEditForm] = useState(EMPTY_EDIT_FORM);
  const [resetForm, setResetForm] = useState(EMPTY_RESET_FORM);

  const [saving, setSaving] = useState(false);

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/dashboard-users');
      const json = await res.json();
      if (json.success) {
        setUsers(json.data || []);
      } else {
        notify(`Error: ${json.error}`, 'error');
      }
    } catch (error) {
      notify(`Error cargando usuarios: ${error.message}`, 'error');
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  const filteredUsers = useMemo(() => {
    if (!searchTerm) return users;
    const needle = searchTerm.toLowerCase();
    return users.filter((u) =>
      (u.name || '').toLowerCase().includes(needle) ||
      (u.email || '').toLowerCase().includes(needle) ||
      (u.role || '').toLowerCase().includes(needle)
    );
  }, [users, searchTerm]);

  const openCreateModal = () => {
    setCreateForm(EMPTY_CREATE_FORM);
    setIsCreateModalOpen(true);
  };

  const openEditModal = (user) => {
    setEditForm({
      id: user.id,
      name: user.name || '',
      email: user.email || '',
      role: user.role || 'viewer',
      is_active: Boolean(user.is_active),
      permissions: normalizePermissions(user.role, user.permissions)
    });
    setIsEditModalOpen(true);
  };

  const openResetModal = (user) => {
    setResetForm({ id: user.id, name: user.name || '', password: '' });
    setIsResetModalOpen(true);
  };

  const handleCreateRoleChange = (role) => {
    setCreateForm((prev) => ({ ...prev, role, permissions: defaultPermissionsForRole(role) }));
  };

  const handleEditRoleChange = (role) => {
    setEditForm((prev) => ({ ...prev, role, permissions: defaultPermissionsForRole(role) }));
  };

  const handleCreatePermissionToggle = (key, checked) => {
    setCreateForm((prev) => ({
      ...prev,
      permissions: { ...prev.permissions, [key]: checked }
    }));
  };

  const handleEditPermissionToggle = (key, checked) => {
    setEditForm((prev) => ({
      ...prev,
      permissions: { ...prev.permissions, [key]: checked }
    }));
  };

  const handleCreateUser = async (event) => {
    event.preventDefault();
    setSaving(true);
    try {
      const res = await fetch('/api/dashboard-users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(createForm)
      });
      const json = await res.json();
      if (!json.success) {
        notify(`Error: ${json.error}`, 'error');
        return;
      }
      setIsCreateModalOpen(false);
      setCreateForm(EMPTY_CREATE_FORM);
      fetchUsers();
      notify('Usuario creado correctamente', 'success');
    } catch (error) {
      notify(`Error creando usuario: ${error.message}`, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleEditUser = async (event) => {
    event.preventDefault();
    setSaving(true);
    try {
      const res = await fetch('/api/dashboard-users', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(editForm)
      });
      const json = await res.json();
      if (!json.success) {
        notify(`Error: ${json.error}`, 'error');
        return;
      }
      setIsEditModalOpen(false);
      setEditForm(EMPTY_EDIT_FORM);
      fetchUsers();
      notify('Usuario actualizado correctamente', 'success');
    } catch (error) {
      notify(`Error actualizando usuario: ${error.message}`, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleResetPassword = async (event) => {
    event.preventDefault();
    setSaving(true);
    try {
      const res = await fetch('/api/dashboard-users', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: resetForm.id,
          action: 'reset_password',
          password: resetForm.password
        })
      });
      const json = await res.json();
      if (!json.success) {
        notify(`Error: ${json.error}`, 'error');
        return;
      }
      setIsResetModalOpen(false);
      setResetForm(EMPTY_RESET_FORM);
      notify('Contrasena restablecida', 'success');
    } catch (error) {
      notify(`Error restableciendo contrasena: ${error.message}`, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteUser = async (user) => {
    const confirmed = await confirmAction({
      title: 'Eliminar usuario del dashboard',
      message: `Se eliminara ${user.name} (${user.email}). Deseas continuar?`,
      confirmText: 'Eliminar',
      cancelText: 'Cancelar',
      type: 'danger'
    });

    if (!confirmed) return;

    try {
      const res = await fetch('/api/dashboard-users', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: user.id })
      });
      const json = await res.json();
      if (!json.success) {
        notify(`Error: ${json.error}`, 'error');
        return;
      }
      fetchUsers();
      notify('Usuario eliminado', 'success');
    } catch (error) {
      notify(`Error eliminando usuario: ${error.message}`, 'error');
    }
  };

  return (
    <div className={styles.container}>
      <div className={styles.topBar}>
        <div className={styles.topRow}>
          <div className={styles.titles}>
            <h1>Permisos Dashboard</h1>
            <p>Gestiona usuarios del dashboard y define acceso por secciones. Solo admin/developer pueden entrar aqui.</p>
          </div>
          <button className={styles.addButton} onClick={openCreateModal}>
            <svg width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24"><path d="M12 5v14"></path><path d="M5 12h14"></path></svg>
            <span>Nuevo Usuario Dashboard</span>
          </button>
        </div>

        <div className={styles.bottomRow}>
          <div className={styles.searchBox}>
            <div className={styles.searchIcon}>
              <svg width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24"><circle cx="11" cy="11" r="8"></circle><path d="m21 21-4.3-4.3"></path></svg>
            </div>
            <input
              type="text"
              className={styles.searchInput}
              placeholder="Buscar por nombre, correo o rol..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
        </div>
      </div>

      <div className={styles.listContainer}>
        {loading ? (
          <div className={styles.emptyState}>Cargando usuarios...</div>
        ) : filteredUsers.length === 0 ? (
          <div className={styles.emptyState}>No hay usuarios para mostrar.</div>
        ) : (
          filteredUsers.map((user) => (
            <div key={user.id} className={styles.testCard}>
              <div className={styles.cardLeft}>
                <h3 className={styles.testName}>{user.name}</h3>
                <div className={styles.testMeta}>
                  <span className={styles.badge}>{user.email}</span>
                  <span className={styles.badge}>Rol: {user.role}</span>
                  <span className={styles.badge}>{user.is_active ? 'Activo' : 'Inactivo'}</span>
                  <span className={styles.badge}>Creado: {formatDate(user.created_at)}</span>
                  <span className={styles.badge}>Ultimo acceso: {formatDate(user.last_login_at)}</span>
                </div>
              </div>

              <div className={styles.cardRight}>
                <button className={styles.editBtn} onClick={() => openEditModal(user)}>
                  <span>Editar</span>
                </button>
                <button className={styles.editBtn} onClick={() => openResetModal(user)} style={{ marginLeft: '0.5rem' }}>
                  <span>Reset Password</span>
                </button>
                <button className={styles.editBtn} onClick={() => handleDeleteUser(user)} style={{ marginLeft: '0.5rem', background: '#ef4444', color: '#fff', borderColor: '#ef4444' }}>
                  <span>Eliminar</span>
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {isCreateModalOpen && (
        <div className={styles.modalOverlay}>
          <div className={styles.modalContent}>
            <div className={styles.modalHeader}>
              <h2>Crear Usuario Dashboard</h2>
              <button type="button" className={styles.closeButton} onClick={() => setIsCreateModalOpen(false)}>✕</button>
            </div>
            <form onSubmit={handleCreateUser} style={{ display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden' }}>
              <div className={styles.modalBody}>
                <div className={styles.formSection}>
                  <h3 className={styles.sectionTitle}>Datos basicos</h3>
                  <div className={styles.formGrid}>
                    <div className={styles.formGroup}>
                      <label>Nombre *</label>
                      <input value={createForm.name} onChange={(e) => setCreateForm((prev) => ({ ...prev, name: e.target.value }))} required />
                    </div>
                    <div className={styles.formGroup}>
                      <label>Email *</label>
                      <input type="email" value={createForm.email} onChange={(e) => setCreateForm((prev) => ({ ...prev, email: e.target.value }))} required />
                    </div>
                    <div className={styles.formGroup}>
                      <label>Contrasena *</label>
                      <input type="password" minLength={8} value={createForm.password} onChange={(e) => setCreateForm((prev) => ({ ...prev, password: e.target.value }))} required />
                    </div>
                    <div className={styles.formGroup}>
                      <label>Rol</label>
                      <select value={createForm.role} onChange={(e) => handleCreateRoleChange(e.target.value)}>
                        {DASHBOARD_ROLES.map((role) => (
                          <option key={role} value={role}>{role}</option>
                        ))}
                      </select>
                    </div>
                    <label className={styles.toggleGroup}>
                      <div className={styles.toggleText}>
                        <span className={styles.toggleTitle}>Usuario activo</span>
                        <span className={styles.toggleDesc}>{createForm.is_active ? 'Puede iniciar sesion' : 'Sin acceso al dashboard'}</span>
                      </div>
                      <div className={styles.switchWrapper}>
                        <input
                          className={styles.switchInput}
                          type="checkbox"
                          checked={createForm.is_active}
                          onChange={(e) => setCreateForm((prev) => ({ ...prev, is_active: e.target.checked }))}
                        />
                        <span className={styles.switchSlider}></span>
                      </div>
                    </label>
                  </div>
                </div>

                <div className={styles.formSection}>
                  <h3 className={styles.sectionTitle}>Permisos por seccion</h3>
                  {isPrivilegedRole(createForm.role) && (
                    <p style={{ marginTop: 0, color: '#64748b', fontSize: '0.9rem' }}>Admin y developer tienen acceso total por defecto.</p>
                  )}
                  <PermissionChecklist
                    role={createForm.role}
                    permissions={createForm.permissions}
                    onToggle={handleCreatePermissionToggle}
                    disabled={saving}
                  />
                </div>
              </div>

              <div className={styles.formActions}>
                <button type="button" className={styles.cancelButton} onClick={() => setIsCreateModalOpen(false)} disabled={saving}>Cancelar</button>
                <button type="submit" className={styles.saveButton} disabled={saving}>{saving ? 'Guardando...' : 'Crear usuario'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {isEditModalOpen && (
        <div className={styles.modalOverlay}>
          <div className={styles.modalContent}>
            <div className={styles.modalHeader}>
              <h2>Editar Usuario</h2>
              <button type="button" className={styles.closeButton} onClick={() => setIsEditModalOpen(false)}>✕</button>
            </div>
            <form onSubmit={handleEditUser} style={{ display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden' }}>
              <div className={styles.modalBody}>
                <div className={styles.formSection}>
                  <h3 className={styles.sectionTitle}>Datos basicos</h3>
                  <div className={styles.formGrid}>
                    <div className={styles.formGroup}>
                      <label>Nombre *</label>
                      <input value={editForm.name} onChange={(e) => setEditForm((prev) => ({ ...prev, name: e.target.value }))} required />
                    </div>
                    <div className={styles.formGroup}>
                      <label>Email *</label>
                      <input type="email" value={editForm.email} onChange={(e) => setEditForm((prev) => ({ ...prev, email: e.target.value }))} required />
                    </div>
                    <div className={styles.formGroup}>
                      <label>Rol</label>
                      <select value={editForm.role} onChange={(e) => handleEditRoleChange(e.target.value)}>
                        {DASHBOARD_ROLES.map((role) => (
                          <option key={role} value={role}>{role}</option>
                        ))}
                      </select>
                    </div>
                    <label className={styles.toggleGroup}>
                      <div className={styles.toggleText}>
                        <span className={styles.toggleTitle}>Usuario activo</span>
                        <span className={styles.toggleDesc}>{editForm.is_active ? 'Puede iniciar sesion' : 'Sin acceso al dashboard'}</span>
                      </div>
                      <div className={styles.switchWrapper}>
                        <input
                          className={styles.switchInput}
                          type="checkbox"
                          checked={editForm.is_active}
                          onChange={(e) => setEditForm((prev) => ({ ...prev, is_active: e.target.checked }))}
                        />
                        <span className={styles.switchSlider}></span>
                      </div>
                    </label>
                  </div>
                </div>

                <div className={styles.formSection}>
                  <h3 className={styles.sectionTitle}>Permisos por seccion</h3>
                  {isPrivilegedRole(editForm.role) && (
                    <p style={{ marginTop: 0, color: '#64748b', fontSize: '0.9rem' }}>Admin y developer tienen acceso total por defecto.</p>
                  )}
                  <PermissionChecklist
                    role={editForm.role}
                    permissions={editForm.permissions}
                    onToggle={handleEditPermissionToggle}
                    disabled={saving}
                  />
                </div>
              </div>

              <div className={styles.formActions}>
                <button type="button" className={styles.cancelButton} onClick={() => setIsEditModalOpen(false)} disabled={saving}>Cancelar</button>
                <button type="submit" className={styles.saveButton} disabled={saving}>{saving ? 'Guardando...' : 'Guardar cambios'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {isResetModalOpen && (
        <div className={styles.modalOverlay}>
          <div className={styles.modalContent}>
            <div className={styles.modalHeader}>
              <h2>Restablecer contrasena</h2>
              <button type="button" className={styles.closeButton} onClick={() => setIsResetModalOpen(false)}>✕</button>
            </div>
            <form onSubmit={handleResetPassword} style={{ display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden' }}>
              <div className={styles.modalBody}>
                <div className={styles.formSection}>
                  <h3 className={styles.sectionTitle}>Usuario: {resetForm.name}</h3>
                  <div className={styles.formGrid}>
                    <div className={`${styles.formGroup} ${styles.fullWidth}`}>
                      <label>Nueva contrasena *</label>
                      <input
                        type="password"
                        minLength={8}
                        value={resetForm.password}
                        onChange={(e) => setResetForm((prev) => ({ ...prev, password: e.target.value }))}
                        required
                      />
                    </div>
                  </div>
                </div>
              </div>

              <div className={styles.formActions}>
                <button type="button" className={styles.cancelButton} onClick={() => setIsResetModalOpen(false)} disabled={saving}>Cancelar</button>
                <button type="submit" className={styles.saveButton} disabled={saving}>{saving ? 'Guardando...' : 'Actualizar contrasena'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
