'use client';

import { useEffect, useMemo, useState } from 'react';
import styles from '../dashboard.module.css';
import { useNotifier } from '../components/notification-center';

const EMPTY_CREATE_FORM = {
  company_id: '',
  name: '',
  email: '',
  password: '',
  is_primary: false
};

const EMPTY_COMPANY_FORM = {
  company_name: '',
  legal_name: '',
  nit: '',
  address: '',
  phone: '',
  city: ''
};

const EMPTY_RESET_FORM = {
  id: '',
  name: '',
  password: ''
};

const EMPTY_EDIT_USER_FORM = {
  id: '',
  company_id: '',
  name: '',
  email: '',
  is_primary: false
};

const EMPTY_EDIT_COMPANY_FORM = {
  id: '',
  company_name: '',
  legal_name: '',
  nit: '',
  address: '',
  phone: '',
  city: ''
};

const COMPANY_COLORS = [
  '#0ea5e9', '#14b8a6', '#22c55e', '#84cc16', '#f59e0b', '#f97316',
  '#ef4444', '#ec4899', '#8b5cf6', '#6366f1', '#06b6d4', '#10b981'
];

function formatDate(dateValue) {
  if (!dateValue) return 'Sin fecha';
  const date = new Date(dateValue);
  if (Number.isNaN(date.getTime())) return 'Sin fecha';
  return new Intl.DateTimeFormat('es-CO', {
    dateStyle: 'medium',
    timeStyle: 'short'
  }).format(date);
}

function getCompanyColor(companyId) {
  const key = String(companyId || '');
  let hash = 0;
  for (let i = 0; i < key.length; i += 1) {
    hash = ((hash << 5) - hash) + key.charCodeAt(i);
    hash |= 0;
  }
  const idx = Math.abs(hash) % COMPANY_COLORS.length;
  return COMPANY_COLORS[idx];
}

function alphaColor(hexColor, alphaHex) {
  return `${hexColor}${alphaHex}`;
}

export default function ClientUsersPage() {
  const { notify, confirmAction } = useNotifier();
  const [users, setUsers] = useState([]);
  const [companies, setCompanies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCompanyId, setSelectedCompanyId] = useState('all');
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isResetModalOpen, setIsResetModalOpen] = useState(false);
  const [isEditUserModalOpen, setIsEditUserModalOpen] = useState(false);
  const [isEditCompanyModalOpen, setIsEditCompanyModalOpen] = useState(false);
  const [showCompanyForm, setShowCompanyForm] = useState(false);
  const [createForm, setCreateForm] = useState(EMPTY_CREATE_FORM);
  const [companyForm, setCompanyForm] = useState(EMPTY_COMPANY_FORM);
  const [resetForm, setResetForm] = useState(EMPTY_RESET_FORM);
  const [editUserForm, setEditUserForm] = useState(EMPTY_EDIT_USER_FORM);
  const [editCompanyForm, setEditCompanyForm] = useState(EMPTY_EDIT_COMPANY_FORM);
  const [saving, setSaving] = useState(false);
  const [savingCompany, setSavingCompany] = useState(false);
  const [savingEditUser, setSavingEditUser] = useState(false);
  const [savingEditCompany, setSavingEditCompany] = useState(false);

  const fetchData = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/client-users');
      const json = await res.json();
      if (json.success) {
        setUsers(json.data.users || []);
        setCompanies(json.data.clients || []);
      }
    } catch (err) {
      console.error('Error fetching client users data:', err);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchData();
  }, []);

  const filteredUsers = useMemo(() => {
    let result = users;

    if (selectedCompanyId !== 'all') {
      result = result.filter((u) => u.client_id === selectedCompanyId);
    }

    if (searchTerm) {
      const lower = searchTerm.toLowerCase();
      result = result.filter((u) =>
        (u.name || '').toLowerCase().includes(lower) ||
        (u.email || '').toLowerCase().includes(lower) ||
        (u.company_name || '').toLowerCase().includes(lower)
      );
    }

    return result;
  }, [users, selectedCompanyId, searchTerm]);

  const handleOpenCreateModal = () => {
    setCreateForm(EMPTY_CREATE_FORM);
    setCompanyForm(EMPTY_COMPANY_FORM);
    setShowCompanyForm(false);
    setIsCreateModalOpen(true);
  };

  const handleCloseCreateModal = () => {
    if (saving || savingCompany) return;
    setIsCreateModalOpen(false);
    setCreateForm(EMPTY_CREATE_FORM);
    setCompanyForm(EMPTY_COMPANY_FORM);
    setShowCompanyForm(false);
  };

  const handleOpenResetModal = (user) => {
    setResetForm({ id: user.id, name: user.name, password: '' });
    setIsResetModalOpen(true);
  };

  const handleOpenEditUserModal = (user) => {
    setEditUserForm({
      id: user.id,
      company_id: user.client_id,
      name: user.name || '',
      email: user.email || '',
      is_primary: Boolean(user.is_primary)
    });
    setIsEditUserModalOpen(true);
  };

  const handleCloseEditUserModal = () => {
    if (savingEditUser) return;
    setIsEditUserModalOpen(false);
    setEditUserForm(EMPTY_EDIT_USER_FORM);
  };

  const handleCloseResetModal = () => {
    if (saving) return;
    setIsResetModalOpen(false);
    setResetForm(EMPTY_RESET_FORM);
  };

  const handleOpenEditCompanyModal = (companyId) => {
    const targetCompanyId = companyId || selectedCompanyId;
    if (!targetCompanyId || targetCompanyId === 'all') {
      notify('No se pudo identificar la empresa para editar.', 'error');
      return;
    }

    const company = companies.find((c) => c.id === targetCompanyId);
    if (!company) {
      notify('No se encontró la empresa asociada.', 'error');
      return;
    }
    setEditCompanyForm({
      id: company.id,
      company_name: company.company_name || '',
      legal_name: company.legal_name || '',
      nit: company.nit || '',
      address: company.address || '',
      phone: company.phone || '',
      city: company.city || ''
    });
    setIsEditCompanyModalOpen(true);
  };

  const handleCloseEditCompanyModal = () => {
    if (savingEditCompany) return;
    setIsEditCompanyModalOpen(false);
    setEditCompanyForm(EMPTY_EDIT_COMPANY_FORM);
  };

  const handleCreateChange = (e) => {
    const { name, value, type, checked } = e.target;
    setCreateForm((prev) => ({ ...prev, [name]: type === 'checkbox' ? checked : value }));
  };

  const handleCompanyChange = (e) => {
    const { name, value } = e.target;
    setCompanyForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleEditUserChange = (e) => {
    const { name, value, type, checked } = e.target;
    setEditUserForm((prev) => ({ ...prev, [name]: type === 'checkbox' ? checked : value }));
  };

  const handleEditCompanyChange = (e) => {
    const { name, value } = e.target;
    setEditCompanyForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleCreateCompany = async (e) => {
    e.preventDefault();
    setSavingCompany(true);
    try {
      const res = await fetch('/api/companies', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(companyForm)
      });
      const json = await res.json();

      if (!json.success) {
        notify(`Error: ${json.error}`, 'error');
        return;
      }

      setCompanies((prev) => {
        const next = [...prev, json.data];
        next.sort((a, b) => (a.company_name || '').localeCompare(b.company_name || '', 'es'));
        return next;
      });
      setCreateForm((prev) => ({ ...prev, company_id: json.data.id }));
      setCompanyForm(EMPTY_COMPANY_FORM);
      setShowCompanyForm(false);
      notify('Empresa creada y seleccionada correctamente', 'success');
    } catch (err) {
      notify(`Error creando empresa: ${err.message}`, 'error');
    } finally {
      setSavingCompany(false);
    }
  };

  const handleCreateUser = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch('/api/client-users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          client_id: createForm.company_id,
          name: createForm.name,
          email: createForm.email,
          password: createForm.password,
          is_primary: createForm.is_primary
        })
      });
      const json = await res.json();

      if (!json.success) {
        notify(`Error: ${json.error}`, 'error');
        return;
      }

      setIsCreateModalOpen(false);
      setCreateForm(EMPTY_CREATE_FORM);
      fetchData();
    } catch (err) {
      notify(`Error creando usuario cliente: ${err.message}`, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleSetPrimary = async (user) => {
    try {
      const res = await fetch('/api/client-users', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: user.id, set_primary: true })
      });
      const json = await res.json();
      if (!json.success) { notify(`Error: ${json.error}`, 'error'); return; }
      fetchData();
    } catch (err) {
      notify(`Error: ${err.message}`, 'error');
    }
  };

  const handleDeleteUser = async (user) => {
    const shouldDelete = await confirmAction({
      title: 'Eliminar usuario cliente',
      message: `¿Eliminar al usuario ${user.name} (${user.email}) de ${user.company_name}?`,
      confirmText: 'Eliminar',
      cancelText: 'Cancelar',
      type: 'danger'
    });
    if (!shouldDelete) return;

    try {
      const res = await fetch('/api/client-users', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: user.id })
      });
      const json = await res.json();

      if (!json.success) {
        notify(`Error: ${json.error}`, 'error');
        return;
      }

      fetchData();
    } catch (err) {
      notify(`Error eliminando usuario cliente: ${err.message}`, 'error');
    }
  };

  const handleEditUser = async (e) => {
    e.preventDefault();
    setSavingEditUser(true);
    try {
      const res = await fetch('/api/client-users', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'update_user',
          id: editUserForm.id,
          client_id: editUserForm.company_id,
          name: editUserForm.name,
          email: editUserForm.email,
          is_primary: editUserForm.is_primary
        })
      });
      const json = await res.json();
      if (!json.success) {
        notify(`Error: ${json.error}`, 'error');
        return;
      }
      setIsEditUserModalOpen(false);
      setEditUserForm(EMPTY_EDIT_USER_FORM);
      fetchData();
    } catch (err) {
      notify(`Error editando usuario cliente: ${err.message}`, 'error');
    } finally {
      setSavingEditUser(false);
    }
  };

  const handleEditCompany = async (e) => {
    e.preventDefault();
    setSavingEditCompany(true);
    try {
      const res = await fetch('/api/companies', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(editCompanyForm)
      });
      const json = await res.json();
      if (!json.success) {
        notify(`Error: ${json.error}`, 'error');
        return;
      }
      setIsEditCompanyModalOpen(false);
      setEditCompanyForm(EMPTY_EDIT_COMPANY_FORM);
      fetchData();
      notify('Empresa actualizada correctamente', 'success');
    } catch (err) {
      notify(`Error editando empresa: ${err.message}`, 'error');
    } finally {
      setSavingEditCompany(false);
    }
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch('/api/client-users', {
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
            <h1>Usuarios App Clientes</h1>
            <p>Gestiona usuarios por empresa cliente. Puedes crear, eliminar y restablecer contraseñas cifradas.</p>
          </div>
          <button className={styles.addButton} onClick={handleOpenCreateModal}>
            <svg width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24"><path d="M12 5v14"></path><path d="M5 12h14"></path></svg>
            <span>Nuevo Usuario Cliente</span>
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
              placeholder="Buscar por usuario, correo o empresa..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>

          <select
            className={styles.dropdownFilter}
            value={selectedCompanyId}
            onChange={(e) => setSelectedCompanyId(e.target.value)}
          >
            <option value="all">Todas las empresas</option>
            {companies.map((company) => (
              <option key={company.id} value={company.id}>{company.company_name}</option>
            ))}
          </select>
        </div>
      </div>

      <div className={styles.listContainer}>
        {loading ? (
          <div className={styles.emptyState}>Cargando usuarios clientes...</div>
        ) : filteredUsers.length === 0 ? (
          <div className={styles.emptyState}>
            {searchTerm || selectedCompanyId !== 'all'
              ? 'No se encontraron usuarios con esos filtros.'
              : 'No hay usuarios de clientes registrados.'}
          </div>
        ) : (
          filteredUsers.map((user) => {
            const companyColor = getCompanyColor(user.client_id);

            return (
            <div key={user.id} className={styles.testCard} style={{ borderLeftColor: companyColor }}>
              <div className={styles.cardLeft}>
                <h3 className={styles.testName}>
                  {user.name}
                  {user.is_primary ? (
                    <span style={{ marginLeft: '0.5rem', fontSize: '11px', background: '#0ea5e9', color: '#fff', borderRadius: '99px', padding: '2px 8px', verticalAlign: 'middle', fontWeight: 600 }}>Principal</span>
                  ) : null}
                </h3>
                  <span className={styles.badge}>
                    <svg width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24"><path d="M4 4h16v16H4z"></path><path d="m22 6-10 7L2 6"></path></svg>
                    {user.email}
                  </span>
                  <span className={styles.badge} style={{ background: alphaColor(companyColor, '22'), color: companyColor, border: `1px solid ${alphaColor(companyColor, '66')}` }}>
                    <svg width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"></path><polyline points="3.29 7 12 12 20.71 7"></polyline><line x1="12" y1="22" x2="12" y2="12"></line></svg>
                    Empresa: {user.company_name}
                  </span>
                  <span className={styles.badge}>
                    <svg width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 16 14"></polyline></svg>
                    Creado: {formatDate(user.created_at)}
                  </span>
                </div>

              <div className={styles.cardRight}>
                <button
                  className={styles.editBtn}
                  onClick={() => handleOpenEditCompanyModal(user.client_id)}
                  title={`Editar datos de ${user.company_name}`}
                >
                  <svg width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24"><path d="M12 20h9"></path><path d="M16.5 3.5a2.12 2.12 0 1 1 3 3L7 19l-4 1 1-4Z"></path></svg>
                  <span>Editar Empresa</span>
                </button>
                {!user.is_primary && (
                  <button
                    className={styles.editBtn}
                    onClick={() => handleSetPrimary(user)}
                    title="Marcar como contacto principal de esta empresa"
                    style={{ marginRight: '0.5rem' }}
                  >
                    <svg width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon></svg>
                    <span>Principal</span>
                  </button>
                )}
                <button className={styles.editBtn} onClick={() => handleOpenEditUserModal(user)}>
                  <svg width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24"><path d="M12 20h9"></path><path d="M16.5 3.5a2.12 2.12 0 1 1 3 3L7 19l-4 1 1-4Z"></path></svg>
                  <span>Editar</span>
                </button>
                <button className={styles.editBtn} onClick={() => handleOpenResetModal(user)}>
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
          )})
        )}
      </div>

      {isEditCompanyModalOpen && (
        <div className={styles.modalOverlay}>
          <div className={styles.modalContent}>
            <div className={styles.modalHeader}>
              <h2>Editar Empresa</h2>
              <button type="button" className={styles.closeButton} onClick={handleCloseEditCompanyModal}>✕</button>
            </div>

            <form onSubmit={handleEditCompany} style={{ display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden' }}>
              <div className={styles.modalBody}>
                <div className={styles.formSection}>
                  <div className={styles.formGrid}>
                    <div className={`${styles.formGroup} ${styles.fullWidth}`}>
                      <label>Nombre de empresa *</label>
                      <input type="text" name="company_name" value={editCompanyForm.company_name} onChange={handleEditCompanyChange} required />
                    </div>
                    <div className={styles.formGroup}>
                      <label>Razón social</label>
                      <input type="text" name="legal_name" value={editCompanyForm.legal_name} onChange={handleEditCompanyChange} />
                    </div>
                    <div className={styles.formGroup}>
                      <label>NIT</label>
                      <input type="text" name="nit" value={editCompanyForm.nit} onChange={handleEditCompanyChange} />
                    </div>
                    <div className={styles.formGroup}>
                      <label>Dirección</label>
                      <input type="text" name="address" value={editCompanyForm.address} onChange={handleEditCompanyChange} />
                    </div>
                    <div className={styles.formGroup}>
                      <label>Teléfono</label>
                      <input type="text" name="phone" value={editCompanyForm.phone} onChange={handleEditCompanyChange} />
                    </div>
                    <div className={`${styles.formGroup} ${styles.fullWidth}`}>
                      <label>Ciudad</label>
                      <input type="text" name="city" value={editCompanyForm.city} onChange={handleEditCompanyChange} />
                    </div>
                  </div>
                </div>
              </div>

              <div className={styles.formActions}>
                <button type="button" className={styles.cancelButton} onClick={handleCloseEditCompanyModal} disabled={savingEditCompany}>Cancelar</button>
                <button type="submit" className={styles.saveButton} disabled={savingEditCompany}>
                  {savingEditCompany ? 'Guardando...' : 'Guardar Cambios'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {isCreateModalOpen && (
        <div className={styles.modalOverlay}>
          <div className={styles.modalContent}>
            <div className={styles.modalHeader}>
              <h2>Crear Usuario App Clientes</h2>
              <button type="button" className={styles.closeButton} onClick={handleCloseCreateModal}>✕</button>
            </div>

            <form onSubmit={handleCreateUser} style={{ display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden' }}>
              <div className={styles.modalBody}>
                <div className={styles.formSection}>
                  <h3 className={styles.sectionTitle}>
                    <svg width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path><circle cx="12" cy="7" r="4"></circle></svg>
                    Datos del Contacto
                  </h3>
                  <div className={styles.formGrid}>
                    <div className={`${styles.formGroup} ${styles.fullWidth}`}>
                      <label>Empresa cliente *</label>
                      <select
                        name="company_id"
                        value={createForm.company_id}
                        onChange={handleCreateChange}
                        className={styles.dropdownFilter}
                        style={{ width: '100%' }}
                        required
                      >
                        <option value="">Selecciona una empresa</option>
                        {companies.map((company) => (
                          <option key={company.id} value={company.id}>
                            {company.company_name}
                          </option>
                        ))}
                      </select>
                      <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '0.5rem' }}>
                        <button
                          type="button"
                          className={styles.editBtn}
                          onClick={() => setShowCompanyForm((prev) => !prev)}
                        >
                          <span>{showCompanyForm ? 'Cancelar Empresa Nueva' : 'Crear Empresa Nueva'}</span>
                        </button>
                      </div>
                    </div>

                    {showCompanyForm && (
                      <div className={`${styles.formGroup} ${styles.fullWidth}`} style={{ border: '1px dashed #d1d5db', borderRadius: '10px', padding: '1rem' }}>
                        <label style={{ marginBottom: '0.75rem', display: 'block' }}>Nueva Empresa</label>
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                          <input
                            type="text"
                            name="company_name"
                            value={companyForm.company_name}
                            onChange={handleCompanyChange}
                            placeholder="Nombre de empresa *"
                            required={showCompanyForm}
                          />
                          <input
                            type="text"
                            name="legal_name"
                            value={companyForm.legal_name}
                            onChange={handleCompanyChange}
                            placeholder="Razón social (opcional)"
                          />
                          <input
                            type="text"
                            name="nit"
                            value={companyForm.nit}
                            onChange={handleCompanyChange}
                            placeholder="NIT (opcional)"
                          />
                          <input
                            type="text"
                            name="address"
                            value={companyForm.address}
                            onChange={handleCompanyChange}
                            placeholder="Dirección (opcional)"
                          />
                          <input
                            type="text"
                            name="phone"
                            value={companyForm.phone}
                            onChange={handleCompanyChange}
                            placeholder="Teléfono (opcional)"
                          />
                          <input
                            type="text"
                            name="city"
                            value={companyForm.city}
                            onChange={handleCompanyChange}
                            placeholder="Ciudad (opcional)"
                          />
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '0.75rem' }}>
                          <button
                            type="button"
                            className={styles.saveButton}
                            onClick={handleCreateCompany}
                            disabled={savingCompany}
                            style={{ minWidth: '180px' }}
                          >
                            {savingCompany ? 'Creando empresa...' : 'Guardar Empresa'}
                          </button>
                        </div>
                      </div>
                    )}
                    <div className={styles.formGroup}>
                      <label>Nombre *</label>
                      <input
                        type="text"
                        name="name"
                        value={createForm.name}
                        onChange={handleCreateChange}
                        required
                        placeholder="Ej: Ana Gómez"
                      />
                    </div>
                    <div className={styles.formGroup}>
                      <label>Correo *</label>
                      <input
                        type="email"
                        name="email"
                        value={createForm.email}
                        onChange={handleCreateChange}
                        required
                        placeholder="Ej: contacto@cliente.com"
                      />
                    </div>
                    <div className={`${styles.formGroup} ${styles.fullWidth}`}>
                      <label>Contraseña *</label>
                      <input
                        type="password"
                        name="password"
                        value={createForm.password}
                        onChange={handleCreateChange}
                        minLength={6}
                        required
                        placeholder="Mínimo 6 caracteres"
                      />
                    </div>
                    <div className={`${styles.formGroup} ${styles.fullWidth}`}>
                      <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer', fontWeight: 500 }}>
                        <input
                          type="checkbox"
                          name="is_primary"
                          checked={createForm.is_primary}
                          onChange={handleCreateChange}
                          style={{ width: '16px', height: '16px', accentColor: '#0ea5e9' }}
                        />
                        Contacto principal de la empresa
                      </label>
                      <p style={{ margin: '4px 0 0', fontSize: '12px', color: '#64748b' }}>El contacto principal aparece en las cotizaciones en PDF.</p>
                    </div>
                  </div>
                </div>
              </div>

              <div className={styles.formActions}>
                <button type="button" className={styles.cancelButton} onClick={handleCloseCreateModal} disabled={saving}>Cancelar</button>
                <button type="submit" className={styles.saveButton} disabled={saving}>
                  {saving ? 'Creando...' : 'Crear Usuario Cliente'}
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
              <h2>Restablecer Contraseña Cliente</h2>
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

      {isEditUserModalOpen && (
        <div className={styles.modalOverlay}>
          <div className={styles.modalContent}>
            <div className={styles.modalHeader}>
              <h2>Editar Usuario Cliente</h2>
              <button type="button" className={styles.closeButton} onClick={handleCloseEditUserModal}>✕</button>
            </div>

            <form onSubmit={handleEditUser} style={{ display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden' }}>
              <div className={styles.modalBody}>
                <div className={styles.formSection}>
                  <div className={styles.formGrid}>
                    <div className={`${styles.formGroup} ${styles.fullWidth}`}>
                      <label>Empresa cliente *</label>
                      <select
                        name="company_id"
                        value={editUserForm.company_id}
                        onChange={handleEditUserChange}
                        className={styles.dropdownFilter}
                        style={{ width: '100%' }}
                        required
                      >
                        <option value="">Selecciona una empresa</option>
                        {companies.map((company) => (
                          <option key={company.id} value={company.id}>{company.company_name}</option>
                        ))}
                      </select>
                    </div>
                    <div className={styles.formGroup}>
                      <label>Nombre *</label>
                      <input type="text" name="name" value={editUserForm.name} onChange={handleEditUserChange} required />
                    </div>
                    <div className={styles.formGroup}>
                      <label>Correo *</label>
                      <input type="email" name="email" value={editUserForm.email} onChange={handleEditUserChange} required />
                    </div>
                    <div className={`${styles.formGroup} ${styles.fullWidth}`}>
                      <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer', fontWeight: 500 }}>
                        <input
                          type="checkbox"
                          name="is_primary"
                          checked={editUserForm.is_primary}
                          onChange={handleEditUserChange}
                          style={{ width: '16px', height: '16px', accentColor: '#0ea5e9' }}
                        />
                        Contacto principal de la empresa
                      </label>
                    </div>
                  </div>
                </div>
              </div>

              <div className={styles.formActions}>
                <button type="button" className={styles.cancelButton} onClick={handleCloseEditUserModal} disabled={savingEditUser}>Cancelar</button>
                <button type="submit" className={styles.saveButton} disabled={savingEditUser}>
                  {savingEditUser ? 'Guardando...' : 'Guardar Cambios'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
