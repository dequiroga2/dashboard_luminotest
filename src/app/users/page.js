'use client';

import { useEffect, useMemo, useState } from 'react';
import styles from '../dashboard.module.css';
import { useNotifier } from '../components/notification-center';

const EMPTY_FORM = {
  name: '',
  email: '',
  password: ''
};

const EMPTY_RESET_FORM = {
  id: '',
  name: '',
  password: ''
};

function formatDate(dateValue) {
  if (!dateValue) return 'Sin fecha';
  const date = new Date(dateValue);
  if (Number.isNaN(date.getTime())) return 'Sin fecha';
  return new Intl.DateTimeFormat('es-CO', {
    dateStyle: 'medium',
    timeStyle: 'short'
  }).format(date);
}

export default function UsersPage() {
  const { notify, confirmAction } = useNotifier();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isResetModalOpen, setIsResetModalOpen] = useState(false);
  const [formData, setFormData] = useState(EMPTY_FORM);
  const [resetForm, setResetForm] = useState(EMPTY_RESET_FORM);
  const [saving, setSaving] = useState(false);

  const fetchUsers = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/users');
      const json = await res.json();
      if (json.success) setUsers(json.data);
    } catch (err) {
      console.error('Error fetching users:', err);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  const filteredUsers = useMemo(() => {
    if (!searchTerm) return users;
    const lower = searchTerm.toLowerCase();
    return users.filter((user) =>
      (user.name || '').toLowerCase().includes(lower) ||
      (user.email || '').toLowerCase().includes(lower)
    );
  }, [users, searchTerm]);

  const handleOpenModal = () => {
    setFormData(EMPTY_FORM);
    setIsModalOpen(true);
  };

  const handleCloseModal = () => {
    if (saving) return;
    setIsModalOpen(false);
    setFormData(EMPTY_FORM);
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleCreateUser = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch('/api/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData)
      });
      const json = await res.json();

      if (!json.success) {
        notify(`Error: ${json.error}`, 'error');
        return;
      }

      setIsModalOpen(false);
      setFormData(EMPTY_FORM);
      fetchUsers();
    } catch (err) {
      notify(`Error creando usuario: ${err.message}`, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteUser = async (user) => {
    const shouldDelete = await confirmAction({
      title: 'Eliminar usuario',
      message: `¿Eliminar al usuario ${user.name} (${user.email})?`,
      confirmText: 'Eliminar',
      cancelText: 'Cancelar',
      type: 'danger'
    });
    if (!shouldDelete) return;

    try {
      const res = await fetch('/api/users', {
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
    } catch (err) {
      notify(`Error eliminando usuario: ${err.message}`, 'error');
    }
  };

  const handleOpenResetModal = (user) => {
    setResetForm({ id: user.id, name: user.name, password: '' });
    setIsResetModalOpen(true);
  };

  const handleCloseResetModal = () => {
    if (saving) return;
    setIsResetModalOpen(false);
    setResetForm(EMPTY_RESET_FORM);
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch('/api/users', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: resetForm.id, password: resetForm.password })
      });
      const json = await res.json();

      if (!json.success) {
        notify(`Error: ${json.error}`, 'error');
        return;
      }

      setIsResetModalOpen(false);
      setResetForm(EMPTY_RESET_FORM);
      notify('Contraseña restablecida correctamente', 'success');
    } catch (err) {
      notify(`Error restableciendo contraseña: ${err.message}`, 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className={styles.container}>
      <div className={styles.topBar}>
        <div className={styles.topRow}>
          <div className={styles.titles}>
            <h1>Usuarios App Interna</h1>
            <p>Crea y elimina usuarios de acceso interno. Las contraseñas se almacenan cifradas.</p>
          </div>
          <button className={styles.addButton} onClick={handleOpenModal}>
            <svg width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24"><path d="M12 5v14"></path><path d="M5 12h14"></path></svg>
            <span>Nuevo Usuario</span>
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
              placeholder="Buscar por nombre o correo..."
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
          <div className={styles.emptyState}>
            {searchTerm ? 'No se encontraron usuarios para esa búsqueda.' : 'No hay usuarios registrados.'}
          </div>
        ) : (
          filteredUsers.map((user) => (
            <div key={user.id} className={styles.testCard}>
              <div className={styles.cardLeft}>
                <h3 className={styles.testName}>{user.name}</h3>
                <div className={styles.testMeta}>
                  <span className={styles.badge}>
                    <svg width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24"><path d="M4 4h16v16H4z"></path><path d="m22 6-10 7L2 6"></path></svg>
                    {user.email}
                  </span>
                  <span className={styles.badge}>
                    <svg width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 16 14"></polyline></svg>
                    Creado: {formatDate(user.created_at)}
                  </span>
                </div>
              </div>

              <div className={styles.cardRight}>
                <button
                  className={styles.editBtn}
                  onClick={() => handleOpenResetModal(user)}
                >
                  <svg width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24"><rect x="3" y="11" width="18" height="11" rx="2"></rect><path d="M7 11V7a5 5 0 0 1 10 0v4"></path></svg>
                  <span>Restablecer</span>
                </button>
                <button
                  className={styles.editBtn}
                  onClick={() => handleDeleteUser(user)}
                  style={{ background: '#ef4444', color: '#fff', borderColor: '#ef4444', marginLeft: '0.5rem' }}
                >
                  <svg width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6l-1 14H6L5 6"></path><path d="M10 11v6"></path><path d="M14 11v6"></path><path d="M9 6V4h6v2"></path></svg>
                  <span>Eliminar</span>
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {isModalOpen && (
        <div className={styles.modalOverlay}>
          <div className={styles.modalContent}>
            <div className={styles.modalHeader}>
              <h2>Crear Usuario Interno</h2>
              <button type="button" className={styles.closeButton} onClick={handleCloseModal}>✕</button>
            </div>

            <form onSubmit={handleCreateUser} style={{ display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden' }}>
              <div className={styles.modalBody}>
                <div className={styles.formSection}>
                  <h3 className={styles.sectionTitle}>
                    <svg width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path><circle cx="12" cy="7" r="4"></circle></svg>
                    Datos del Usuario
                  </h3>
                  <div className={styles.formGrid}>
                    <div className={styles.formGroup}>
                      <label>Nombre *</label>
                      <input
                        type="text"
                        name="name"
                        value={formData.name}
                        onChange={handleChange}
                        required
                        placeholder="Ej: Juan Pérez"
                      />
                    </div>
                    <div className={styles.formGroup}>
                      <label>Correo *</label>
                      <input
                        type="email"
                        name="email"
                        value={formData.email}
                        onChange={handleChange}
                        required
                        placeholder="Ej: usuario@luminotest.com"
                      />
                    </div>
                    <div className={`${styles.formGroup} ${styles.fullWidth}`}>
                      <label>Contraseña *</label>
                      <input
                        type="password"
                        name="password"
                        value={formData.password}
                        onChange={handleChange}
                        required
                        minLength={6}
                        placeholder="Mínimo 6 caracteres"
                      />
                    </div>
                  </div>
                </div>
              </div>

              <div className={styles.formActions}>
                <button type="button" className={styles.cancelButton} onClick={handleCloseModal} disabled={saving}>Cancelar</button>
                <button type="submit" className={styles.saveButton} disabled={saving}>
                  {saving ? 'Creando...' : 'Crear Usuario'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {isResetModalOpen && (
        <div className={styles.modalOverlay}>
          <div className={styles.modalContent}>
            <div className={styles.modalHeader}>
              <h2>Restablecer Contraseña</h2>
              <button type="button" className={styles.closeButton} onClick={handleCloseResetModal}>✕</button>
            </div>

            <form onSubmit={handleResetPassword} style={{ display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden' }}>
              <div className={styles.modalBody}>
                <div className={styles.formSection}>
                  <h3 className={styles.sectionTitle}>
                    <svg width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24"><rect x="3" y="11" width="18" height="11" rx="2"></rect><path d="M7 11V7a5 5 0 0 1 10 0v4"></path></svg>
                    Usuario: {resetForm.name}
                  </h3>
                  <div className={styles.formGrid}>
                    <div className={`${styles.formGroup} ${styles.fullWidth}`}>
                      <label>Nueva contraseña *</label>
                      <input
                        type="password"
                        value={resetForm.password}
                        onChange={(e) => setResetForm((prev) => ({ ...prev, password: e.target.value }))}
                        minLength={6}
                        required
                        placeholder="Mínimo 6 caracteres"
                      />
                    </div>
                  </div>
                </div>
              </div>

              <div className={styles.formActions}>
                <button type="button" className={styles.cancelButton} onClick={handleCloseResetModal} disabled={saving}>Cancelar</button>
                <button type="submit" className={styles.saveButton} disabled={saving}>
                  {saving ? 'Guardando...' : 'Guardar Nueva Contraseña'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
