'use client';

import { useEffect, useMemo, useState } from 'react';
import styles from '../dashboard.module.css';
import { useNotifier } from '../components/notification-center';

const EMPTY_FORM = {
  client_id: '',
  discount_pct: '',
  label: '',
  valid_from: '',
  valid_until: '',
};

function formatDate(dateValue) {
  if (!dateValue) return '—';
  const date = new Date(dateValue);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('es-CO', { dateStyle: 'medium' }).format(date);
}

function formatPct(val) {
  const n = parseFloat(val);
  if (isNaN(n)) return '0%';
  return `${n % 1 === 0 ? n.toFixed(0) : n.toFixed(2)}%`;
}

export default function DiscountsPage() {
  const { notify, confirmAction } = useNotifier();
  const [discounts, setDiscounts] = useState([]);
  const [companies, setCompanies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [formData, setFormData] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const fetchAll = async () => {
    setLoading(true);
    try {
      const [discountsRes, usersRes] = await Promise.all([
        fetch('/api/discounts'),
        fetch('/api/client-users'),
      ]);
      const discountsJson = await discountsRes.json();
      const usersJson = await usersRes.json();
      if (discountsJson.success) setDiscounts(discountsJson.data);
      if (usersJson.success) setCompanies(usersJson.data?.clients || []);
    } catch (err) {
      console.error('Error fetching discounts:', err);
    }
    setLoading(false);
  };

  useEffect(() => { fetchAll(); }, []);

  const filteredDiscounts = useMemo(() => {
    if (!searchTerm) return discounts;
    const lower = searchTerm.toLowerCase();
    return discounts.filter((d) =>
      (d.company_name || '').toLowerCase().includes(lower) ||
      (d.label || '').toLowerCase().includes(lower) ||
      (d.nit || '').toLowerCase().includes(lower)
    );
  }, [discounts, searchTerm]);

  const handleOpenCreate = () => {
    setEditingId(null);
    setFormData(EMPTY_FORM);
    setIsModalOpen(true);
  };

  const handleOpenEdit = (discount) => {
    setEditingId(discount.id);
    setFormData({
      client_id: discount.client_id,
      discount_pct: String(discount.discount_pct),
      label: discount.label || '',
      valid_from: discount.valid_from
        ? new Date(discount.valid_from).toISOString().slice(0, 10)
        : '',
      valid_until: discount.valid_until
        ? new Date(discount.valid_until).toISOString().slice(0, 10)
        : '',
    });
    setIsModalOpen(true);
  };

  const handleClose = () => {
    if (saving) return;
    setIsModalOpen(false);
    setFormData(EMPTY_FORM);
    setEditingId(null);
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const pct = parseFloat(formData.discount_pct);
      if (isNaN(pct) || pct < 0 || pct > 100) {
        notify('El descuento debe ser un número entre 0 y 100', 'error');
        setSaving(false);
        return;
      }

      const body = {
        discount_pct: pct,
        label: formData.label || null,
        valid_from: formData.valid_from || null,
        valid_until: formData.valid_until || null,
      };

      let res;
      if (editingId) {
        res = await fetch('/api/discounts', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id: editingId, ...body }),
        });
      } else {
        if (!formData.client_id) {
          notify('Selecciona una empresa', 'error');
          setSaving(false);
          return;
        }
        res = await fetch('/api/discounts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ client_id: formData.client_id, ...body }),
        });
      }

      const json = await res.json();
      if (!json.success) {
        notify(json.error || 'Error al guardar', 'error');
      } else {
        notify(editingId ? 'Descuento actualizado' : 'Descuento creado', 'success');
        handleClose();
        fetchAll();
      }
    } catch (err) {
      notify('Error de conexión', 'error');
    }
    setSaving(false);
  };

  const handleDelete = (discount) => {
    confirmAction(
      `¿Eliminar el descuento de ${formatPct(discount.discount_pct)} para "${discount.company_name}"?`,
      async () => {
        try {
          const res = await fetch(`/api/discounts?id=${encodeURIComponent(discount.id)}`, {
            method: 'DELETE',
          });
          const json = await res.json();
          if (json.success) {
            notify('Descuento eliminado', 'success');
            fetchAll();
          } else {
            notify(json.error || 'Error al eliminar', 'error');
          }
        } catch {
          notify('Error de conexión', 'error');
        }
      }
    );
  };

  const isActive = (d) => {
    const now = new Date();
    const from = new Date(d.valid_from);
    if (from > now) return false;
    if (d.valid_until && new Date(d.valid_until) < now) return false;
    return true;
  };

  return (
    <div className={styles.container}>
      {/* ── Header ───────────────────────────────────────────────── */}
      <div className={styles.topBar}>
        <div className={styles.topRow}>
          <div className={styles.titles}>
            <h1>Descuentos clientes</h1>
            <p>Asigna un descuento global por empresa. Se aplica automáticamente a todos los precios en la app del cliente.</p>
          </div>
          <button className={styles.addButton} onClick={handleOpenCreate}>
            + Nuevo descuento
          </button>
        </div>
        <div className={styles.bottomRow}>
          <div className={styles.searchBox}>
            <span className={styles.searchIcon}>🔍</span>
            <input
              className={styles.searchInput}
              placeholder="Buscar por empresa, NIT o etiqueta..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
          <span className={styles.badge}>
            {filteredDiscounts.length} descuento{filteredDiscounts.length !== 1 ? 's' : ''}
          </span>
        </div>
      </div>

      {/* ── Table ────────────────────────────────────────────────── */}
      {loading ? (
        <div style={{ textAlign: 'center', padding: '5rem 2rem', color: '#64748b', fontSize: '1rem' }}>Cargando descuentos...</div>
      ) : filteredDiscounts.length === 0 ? (
        <div className={styles.emptyState}>
          <p style={{ fontSize: '2rem', marginBottom: '0.5rem' }}>🏷️</p>
          <p style={{ fontWeight: 700, fontSize: '1.1rem', color: '#1e293b', margin: '0 0 0.5rem' }}>Sin descuentos registrados</p>
          <p style={{ color: '#64748b', margin: 0 }}>
            {searchTerm ? 'No hay resultados para tu búsqueda.' : 'Crea el primer descuento con el botón "Nuevo descuento".'}
          </p>
        </div>
      ) : (
        <div style={{ overflowX: 'auto', borderRadius: 16, boxShadow: '0 4px 20px rgba(0,0,0,0.04)', border: '1px solid #e2e8f0', background: 'white' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.92rem' }}>
            <thead>
              <tr style={{ background: '#f8fafc', borderBottom: '2px solid #e2e8f0' }}>
                {['Empresa','NIT','Descuento','Etiqueta','Vigencia desde','Vigencia hasta','Estado','Acciones'].map((h, i) => (
                  <th key={h} style={{ padding: '1rem 1.25rem', textAlign: [2,6,7].includes(i) ? 'center' : 'left', fontWeight: 700, fontSize: '0.78rem', color: '#475569', textTransform: 'uppercase', letterSpacing: '0.5px', whiteSpace: 'nowrap' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filteredDiscounts.map((d) => {
                const active = isActive(d);
                return (
                  <tr key={d.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                    <td style={{ padding: '1rem 1.25rem' }}>
                      <span style={{ fontWeight: 600, color: '#1e293b' }}>
                        {d.company_name}
                      </span>
                    </td>
                    <td style={{ padding: '1rem 1.25rem', color: '#64748b', fontSize: '0.85rem' }}>
                      {d.nit || '—'}
                    </td>
                    <td style={{ padding: '1rem 1.25rem', textAlign: 'center' }}>
                      <span style={{
                        display: 'inline-block',
                        padding: '4px 12px',
                        borderRadius: 8,
                        background: '#f0fdf4',
                        color: '#16a34a',
                        fontWeight: 700,
                        fontSize: '0.95rem',
                      }}>
                        {formatPct(d.discount_pct)}
                      </span>
                    </td>
                    <td style={{ padding: '1rem 1.25rem', color: '#64748b', fontSize: '0.875rem' }}>
                      {d.label || '—'}
                    </td>
                    <td style={{ padding: '1rem 1.25rem', color: '#64748b', fontSize: '0.875rem' }}>
                      {formatDate(d.valid_from)}
                    </td>
                    <td style={{ padding: '1rem 1.25rem', color: '#64748b', fontSize: '0.875rem' }}>
                      {d.valid_until ? formatDate(d.valid_until) : 'Sin vencimiento'}
                    </td>
                    <td style={{ padding: '1rem 1.25rem', textAlign: 'center' }}>
                      <span style={{
                        display: 'inline-block',
                        padding: '3px 10px',
                        borderRadius: 20,
                        fontSize: '0.78rem',
                        fontWeight: 600,
                        background: active ? '#dcfce7' : '#f1f5f9',
                        color: active ? '#16a34a' : '#64748b',
                      }}>
                        {active ? 'Activo' : 'Inactivo'}
                      </span>
                    </td>
                    <td style={{ padding: '1rem 1.25rem', textAlign: 'center' }}>
                      <div style={{ display: 'flex', gap: 8, justifyContent: 'center' }}>
                        <button
                          className={styles.editBtn}
                          onClick={() => handleOpenEdit(d)}
                          title="Editar"
                        >
                          ✏️
                        </button>
                        <button
                          className={styles.editBtn}
                          style={{ background: '#fef2f2', color: '#dc2626' }}
                          onClick={() => handleDelete(d)}
                          title="Eliminar"
                        >
                          🗑️
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* ── Modal ────────────────────────────────────────────────── */}
      {isModalOpen && (
        <div className={styles.modalOverlay} onClick={handleClose}>
          <div className={styles.modalContent} onClick={(e) => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <h2>{editingId ? 'Editar descuento' : 'Nuevo descuento'}</h2>
              <button className={styles.closeButton} onClick={handleClose}>×</button>
            </div>
            <form onSubmit={handleSubmit} className={styles.modalBody}>

              {/* Company selector — only for create */}
              {!editingId && (
                <div className={styles.formGroup}>
                  <label>Empresa *</label>
                  <select
                    name="client_id"
                    value={formData.client_id}
                    onChange={handleChange}
                    required
                    style={{ background: '#f8fafc', border: '1px solid #cbd5e1', borderRadius: 8, padding: '0.85rem 1rem', fontFamily: 'inherit', fontSize: '1rem', color: 'var(--text-main)', outline: 'none', width: '100%' }}
                  >
                    <option value="">Seleccionar empresa...</option>
                    {companies
                      .slice()
                      .sort((a, b) => (a.company_name || '').localeCompare(b.company_name || ''))
                      .map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.company_name}{c.nit ? ` — NIT ${c.nit}` : ''}
                        </option>
                      ))}
                  </select>
                </div>
              )}

              {/* Discount % */}
              <div className={styles.formGroup}>
                <label>Descuento (%) *</label>
                <input
                  type="number"
                  name="discount_pct"
                  value={formData.discount_pct}
                  onChange={handleChange}
                  placeholder="Ej: 10"
                  min="0"
                  max="100"
                  step="0.01"
                  required
                />
                <span style={{ fontSize: '0.8rem', color: '#64748b', marginTop: 4 }}>
                  El precio final será: precio_base × (1 − descuento / 100)
                </span>
              </div>

              {/* Label */}
              <div className={styles.formGroup}>
                <label>Etiqueta (opcional)</label>
                <input
                  type="text"
                  name="label"
                  value={formData.label}
                  onChange={handleChange}
                  placeholder="Ej: Descuento especial clientes 2026"
                />
              </div>

              {/* Valid from / until */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                <div className={styles.formGroup}>
                  <label>Vigencia desde</label>
                  <input
                    type="date"
                    name="valid_from"
                    value={formData.valid_from}
                    onChange={handleChange}
                  />
                </div>
                <div className={styles.formGroup}>
                  <label>Vigencia hasta (vacío = sin vencimiento)</label>
                  <input
                    type="date"
                    name="valid_until"
                    value={formData.valid_until}
                    onChange={handleChange}
                  />
                </div>
              </div>

              <div className={styles.formActions}>
                <button type="button" className={styles.cancelButton} onClick={handleClose}>
                  Cancelar
                </button>
                <button type="submit" className={styles.saveButton} disabled={saving}>
                  {saving ? 'Guardando...' : editingId ? 'Guardar cambios' : 'Crear descuento'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
