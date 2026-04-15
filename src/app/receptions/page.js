'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import styles from '../dashboard.module.css';
import { useNotifier } from '../components/notification-center';

const PERIODS = [
  { id: 'today', label: 'Hoy' },
  { id: 'yesterday', label: 'Ayer' },
  { id: 'last7', label: 'Ultimos 7 dias' },
  { id: 'last30', label: 'Ultimos 30 dias' },
  { id: 'month', label: 'Mes actual' },
  { id: 'all', label: 'Todo' },
];

function formatDate(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('es-CO', { dateStyle: 'medium', timeStyle: 'short' }).format(date);
}

function shortId(id) {
  if (!id) return '—';
  return String(id).slice(0, 8).toUpperCase();
}

export default function ReceptionsPage() {
  const { notify, confirmAction } = useNotifier();
  const [items, setItems] = useState([]);
  const [companies, setCompanies] = useState([]);
  const [period, setPeriod] = useState('today');
  const [companyId, setCompanyId] = useState('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [selectedId, setSelectedId] = useState(null);
  const [detail, setDetail] = useState(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [deletingId, setDeletingId] = useState(null);

  const loadReceptions = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ period, limit: '200' });
      if (companyId) params.set('companyId', companyId);
      if (search.trim()) params.set('q', search.trim());

      const res = await fetch(`/api/receptions?${params.toString()}`);
      const json = await res.json();
      if (!json.success) throw new Error(json.error || 'No se pudieron cargar las recepciones');

      setItems(json.data || []);
      setCompanies(json.filters?.companies || []);
    } catch (error) {
      notify(`Error cargando recepciones: ${error.message}`, 'error');
    }
    setLoading(false);
  }, [period, companyId, search, notify]);

  useEffect(() => {
    loadReceptions();
  }, [loadReceptions]);

  const openDetail = useCallback(async (id) => {
    setSelectedId(id);
    setLoadingDetail(true);
    try {
      const res = await fetch(`/api/receptions?id=${encodeURIComponent(id)}`);
      const json = await res.json();
      if (!json.success) throw new Error(json.error || 'No se pudo cargar el detalle');
      setDetail(json.data || null);
    } catch (error) {
      notify(`Error cargando detalle: ${error.message}`, 'error');
      setSelectedId(null);
    }
    setLoadingDetail(false);
  }, [notify]);

  const closeDetail = () => {
    setSelectedId(null);
    setDetail(null);
  };

  const deleteReception = useCallback(async (row) => {
    const ok = await confirmAction({
      title: 'Eliminar recepcion',
      message: `Vas a eliminar la recepcion ${shortId(row.id)} con ${row.sample_count} muestra(s). Esta accion no se puede deshacer.`,
      confirmText: 'Eliminar',
      cancelText: 'Cancelar',
      type: 'danger',
    });

    if (!ok) return;

    setDeletingId(row.id);
    try {
      const res = await fetch(`/api/receptions?id=${encodeURIComponent(row.id)}`, { method: 'DELETE' });
      const json = await res.json();
      if (!json.success) throw new Error(json.error || 'No se pudo eliminar la recepcion');
      notify('Recepcion eliminada', 'success');

      if (selectedId === row.id) closeDetail();
      await loadReceptions();
    } catch (error) {
      notify(`Error eliminando recepcion: ${error.message}`, 'error');
    }
    setDeletingId(null);
  }, [confirmAction, loadReceptions, notify, selectedId]);

  const totalSamples = useMemo(
    () => items.reduce((acc, item) => acc + Number(item.sample_count || 0), 0),
    [items]
  );

  return (
    <div className={styles.container}>
      <div className={styles.topBar}>
        <div className={styles.topRow}>
          <div className={styles.titles}>
            <h1>Recepciones de muestras</h1>
            <p>Cada recepcion agrupa una o varias muestras. Filtra por periodo y revisa o elimina cuando sea necesario.</p>
          </div>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.6rem' }}>
          {PERIODS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setPeriod(p.id)}
              style={{
                border: '1px solid var(--card-border)',
                borderRadius: 999,
                padding: '0.45rem 0.9rem',
                cursor: 'pointer',
                fontWeight: 600,
                background: period === p.id ? 'var(--accent)' : 'var(--card-soft)',
                color: period === p.id ? '#fff' : 'var(--text-main)',
              }}
            >
              {p.label}
            </button>
          ))}
        </div>

        <div className={styles.bottomRow}>
          <div className={styles.searchBox}>
            <span className={styles.searchIcon}>🔍</span>
            <input
              className={styles.searchInput}
              placeholder="Buscar por empresa, documento, expediente o recibido por..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <select
            className={styles.dropdownFilter}
            value={companyId}
            onChange={(e) => setCompanyId(e.target.value)}
            style={{ minWidth: 280 }}
          >
            <option value="">Todas las empresas</option>
            {companies.map((company) => (
              <option key={company.id} value={company.id}>{company.company_name}</option>
            ))}
          </select>

          <span className={styles.badge}>{items.length} recepciones / {totalSamples} muestras</span>
        </div>
      </div>

      {loading ? (
        <div className={styles.emptyState}>Cargando recepciones...</div>
      ) : items.length === 0 ? (
        <div className={styles.emptyState}>No hay recepciones para este filtro.</div>
      ) : (
        <div style={{ overflowX: 'auto', borderRadius: 16, boxShadow: '0 4px 20px rgba(0,0,0,0.04)', border: '1px solid var(--card-border)', background: 'var(--card-surface)' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.92rem' }}>
            <thead>
              <tr style={{ background: 'var(--card-soft)', borderBottom: '2px solid var(--card-border)' }}>
                {['Recepcion', 'Empresa', 'Recibido por', 'Fecha recepcion', 'Muestras', 'Cotizacion', 'Acciones'].map((header, index) => (
                  <th key={header} style={{ padding: '1rem 1.25rem', textAlign: index >= 4 ? 'center' : 'left', fontWeight: 700, fontSize: '0.78rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.5px', whiteSpace: 'nowrap' }}>
                    {header}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {items.map((row) => (
                <tr key={row.id} style={{ borderBottom: '1px solid var(--card-border)' }}>
                  <td style={{ padding: '1rem 1.25rem', fontWeight: 700, color: 'var(--text-main)' }}>R-{shortId(row.id)}</td>
                  <td style={{ padding: '1rem 1.25rem' }}>
                    <div style={{ fontWeight: 600, color: 'var(--text-main)' }}>{row.company_name || 'Sin empresa'}</div>
                    <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>{row.nit || 'Sin NIT'}</div>
                  </td>
                  <td style={{ padding: '1rem 1.25rem', color: 'var(--text-main)' }}>{row.received_by || '—'}</td>
                  <td style={{ padding: '1rem 1.25rem', color: 'var(--text-main)' }}>{formatDate(row.received_at_bogota || row.received_at)}</td>
                  <td style={{ padding: '1rem 1.25rem', textAlign: 'center' }}>
                    <span style={{ display: 'inline-block', padding: '4px 10px', borderRadius: 999, background: 'var(--card-soft)', color: 'var(--accent)', fontWeight: 700, border: '1px solid var(--card-border)' }}>
                      {Number(row.sample_count || 0)}
                    </span>
                  </td>
                  <td style={{ padding: '1rem 1.25rem', textAlign: 'center' }}>
                    {Number(row.linked_to_quotation_count || 0) > 0 ? (
                      <span style={{ display: 'inline-block', padding: '4px 10px', borderRadius: 999, background: 'rgba(52, 211, 153, 0.16)', color: '#86efac', fontWeight: 700, border: '1px solid rgba(52, 211, 153, 0.35)' }}>
                        {row.linked_to_quotation_count} vinculadas
                      </span>
                    ) : (
                      <span style={{ color: 'var(--text-muted)', fontSize: '0.82rem' }}>Normal</span>
                    )}
                  </td>
                  <td style={{ padding: '1rem 1.25rem' }}>
                    <div style={{ display: 'flex', justifyContent: 'center', gap: 8 }}>
                      <button className={styles.editBtn} onClick={() => openDetail(row.id)} title="Ver detalle">👁️</button>
                      <button
                        className={styles.editBtn}
                        style={{ background: 'var(--danger-soft)', color: 'var(--danger)', borderColor: 'var(--danger-border)' }}
                        onClick={() => deleteReception(row)}
                        title="Eliminar"
                        disabled={deletingId === row.id}
                      >
                        {deletingId === row.id ? '…' : '🗑️'}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {selectedId && (
        <div className={styles.modalOverlay} onClick={closeDetail}>
          <div className={styles.modalContent} onClick={(e) => e.stopPropagation()} style={{ maxWidth: 980 }}>
            <div className={styles.modalHeader}>
              <h2>Detalle recepcion {detail ? `R-${shortId(detail.id)}` : ''}</h2>
              <button className={styles.closeButton} onClick={closeDetail}>×</button>
            </div>

            <div className={styles.modalBody} style={{ maxHeight: '70vh', overflowY: 'auto' }}>
              {loadingDetail || !detail ? (
                <div style={{ color: 'var(--text-muted)' }}>Cargando detalle...</div>
              ) : (
                <>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.8rem', marginBottom: '1rem' }}>
                    <div><b>Empresa:</b> {detail.company?.name || '—'}</div>
                    <div><b>NIT:</b> {detail.company?.nit || '—'}</div>
                    <div><b>Recibido por:</b> {detail.received_by || '—'}</div>
                    <div><b>Fecha:</b> {formatDate(detail.received_at_bogota || detail.received_at)}</div>
                    <div><b>Transportadora:</b> {detail.carrier || '—'}</div>
                    <div><b>Documento:</b> {detail.document_number || '—'}</div>
                    <div><b>Expediente:</b> {detail.file_number || '—'}</div>
                    <div><b>Muestras:</b> {detail.sample_count}</div>
                  </div>

                  <div style={{ marginBottom: '1rem', color: 'var(--text-main)' }}>
                    <b>Notas:</b> {detail.notes || 'Sin notas'}
                  </div>

                  <div style={{ border: '1px solid var(--card-border)', borderRadius: 10, overflow: 'hidden' }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                      <thead>
                        <tr style={{ background: 'var(--card-soft)' }}>
                          <th style={{ textAlign: 'left', padding: '0.7rem' }}>Muestra</th>
                          <th style={{ textAlign: 'left', padding: '0.7rem' }}>Producto</th>
                          <th style={{ textAlign: 'left', padding: '0.7rem' }}>Proceso</th>
                          <th style={{ textAlign: 'left', padding: '0.7rem' }}>Fotos</th>
                          <th style={{ textAlign: 'left', padding: '0.7rem' }}>Obs.</th>
                          <th style={{ textAlign: 'left', padding: '0.7rem' }}>Cotizacion</th>
                        </tr>
                      </thead>
                      <tbody>
                        {detail.samples.map((sample) => {
                          const photoCount = [sample.photo_face1_url, sample.photo_face2_url, sample.photo_label_url, sample.photo_cert_label_url].filter(Boolean).length;
                          return (
                            <tr key={sample.id} style={{ borderTop: '1px solid var(--card-border)' }}>
                              <td style={{ padding: '0.7rem' }}>
                                <div style={{ fontWeight: 600, color: 'var(--text-main)' }}>{sample.reference || 'Sin referencia'}</div>
                                <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{sample.brand || 'Sin marca'}</div>
                              </td>
                              <td style={{ padding: '0.7rem' }}>{sample.product_name || '—'}</td>
                              <td style={{ padding: '0.7rem' }}>{sample.process_name || '—'}</td>
                              <td style={{ padding: '0.7rem' }}>{photoCount}</td>
                              <td style={{ padding: '0.7rem' }}>{sample.observations?.length || 0}</td>
                              <td style={{ padding: '0.7rem' }}>
                                {sample.quotation_links?.length > 0
                                  ? sample.quotation_links.map((q) => `Q-${shortId(q.quotation_id)} (${q.quotation_status})`).join(', ')
                                  : 'No'}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
