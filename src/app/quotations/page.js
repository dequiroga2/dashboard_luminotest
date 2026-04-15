'use client';
import { useState, useEffect, useMemo, useCallback } from 'react';
import styles from '../dashboard.module.css';
import qs from './quotations.module.css';

// ─── Helpers ───────────────────────────────────────────────────────────────

const formatPrice = (n) =>
  new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    maximumFractionDigits: 0,
  }).format(n || 0);

const formatDate = (d) =>
  d
    ? new Date(d).toLocaleDateString('es-CO', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      })
    : '—';

const formatId = (id) =>
  `Q-${(id || '').replace(/-/g, '').slice(0, 8).toUpperCase()}`;

const STATUS_CONFIG = {
  draft:    { label: 'Borrador',  cls: qs.statusDraft },
  sent:     { label: 'Enviada',   cls: qs.statusSent },
  accepted: { label: 'Aceptada',  cls: qs.statusAccepted },
  rejected: { label: 'Rechazada', cls: qs.statusRejected },
};

/**
 * Converts sample.tests + sample.retilap_tests into rows for the 3-column table.
 * Groups retilap entries by internal_test_id so multiple RETILAP bullets map
 * to a single LUMINOTEST test row.
 */
function buildTableRows(sample) {
  const retilapByInternal = {};
  for (const rt of sample.retilap_tests || []) {
    const key = rt.internal_test_id;
    if (!retilapByInternal[key]) retilapByInternal[key] = [];
    retilapByInternal[key].push(rt.ensayo_retilap_snap);
  }
  return (sample.tests || []).map((t) => ({
    testName:      t.test_name_snapshot,
    finalPrice:    t.final_price,
    discountPct:   t.discount_pct_snapshot,
    retilapBullets: retilapByInternal[t.test_id] || [],
  }));
}

// ─── Icons (inline SVG helpers) ────────────────────────────────────────────

const IconSearch    = () => <svg width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>;
const IconSamples   = () => <svg width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24"><path d="M9 3H5a2 2 0 0 0-2 2v4m6-6h10a2 2 0 0 1 2 2v4M9 3v18m0 0h10a2 2 0 0 0 2-2V9M9 21H5a2 2 0 0 1-2-2V9m0 0h18"/></svg>;
const IconNotes     = () => <svg width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>;
const IconClock     = () => <svg width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>;
const IconNotesSec  = () => <svg width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>;
const IconSamplesSec = () => <svg width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24"><path d="M9 3H5a2 2 0 0 0-2 2v4m6-6h10a2 2 0 0 1 2 2v4M9 3v18m0 0h10a2 2 0 0 0 2-2V9M9 21H5a2 2 0 0 1-2-2V9m0 0h18"/></svg>;
const IconCheck     = () => <svg width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>;
const IconAlert     = () => <svg width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>;
const IconProcess   = () => <svg width="12" height="12" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>;

// ─── Main component ────────────────────────────────────────────────────────

export default function QuotationsPage() {
  const [quotations,   setQuotations]   = useState([]);
  const [companies,    setCompanies]    = useState([]);
  const [loading,      setLoading]      = useState(true);
  const [companyFilter, setCompanyFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [searchTerm,   setSearchTerm]   = useState('');

  const [detail,        setDetail]        = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [isDetailOpen,  setIsDetailOpen]  = useState(false);

  const [statusEdit,   setStatusEdit]   = useState('');
  const [statusSaving, setStatusSaving] = useState(false);
  const [pdfLoading,   setPdfLoading]   = useState(false);

  const [toast, setToast] = useState({ message: '', type: 'success', visible: false });

  const showToast = useCallback((message, type = 'success') => {
    setToast({ message, type, visible: true });
    setTimeout(() => setToast((prev) => ({ ...prev, visible: false })), 3500);
  }, []);

  // ── Data fetching ────────────────────────────────────────────────────────

  const fetchQuotations = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (companyFilter) params.set('company', companyFilter);
      if (statusFilter)  params.set('status',  statusFilter);
      const res  = await fetch(`/api/quotations-admin?${params}`);
      const json = await res.json();
      if (json.success) {
        setQuotations(json.data);
        setCompanies(json.companies || []);
      }
    } catch (err) {
      console.error(err);
    }
    setLoading(false);
  }, [companyFilter, statusFilter]);

  useEffect(() => { fetchQuotations(); }, [fetchQuotations]);

  const openDetail = async (q) => {
    setIsDetailOpen(true);
    setDetailLoading(true);
    setDetail(null);
    try {
      const res  = await fetch(`/api/quotations-admin?id=${q.id}`);
      const json = await res.json();
      if (json.success) {
        setDetail(json.data);
        setStatusEdit(json.data.status);
      } else {
        showToast('Error al cargar la cotización', 'error');
      }
    } catch {
      showToast('Error de conexión', 'error');
    }
    setDetailLoading(false);
  };

  const closeDetail = () => {
    setIsDetailOpen(false);
    setTimeout(() => setDetail(null), 300);
  };

  const handleGeneratePdf = async () => {
    if (!detail) return;
    setPdfLoading(true);
    try {
      const res = await fetch('/api/quotations-admin/generate-pdf', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ id: detail.id }),
      });
      if (!res.ok) {
        const json = await res.json().catch(() => ({}));
        showToast(json.error || 'Error al generar el PDF', 'error');
        return;
      }
      const blob = await res.blob();
      const url  = URL.createObjectURL(blob);
      const a    = document.createElement('a');
      a.href     = url;
      a.download = `COT-${detail.id.replace(/-/g, '').slice(0, 8).toUpperCase()}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      showToast('Error de conexión con el servidor PDF', 'error');
    }
    setPdfLoading(false);
  };

  const handleSaveStatus = async () => {
    if (!detail || statusEdit === detail.status) return;
    setStatusSaving(true);
    try {
      const res  = await fetch('/api/quotations-admin', {
        method:  'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ id: detail.id, status: statusEdit }),
      });
      const json = await res.json();
      if (json.success) {
        setDetail((prev) => ({ ...prev, status: statusEdit }));
        setQuotations((prev) =>
          prev.map((q) => (q.id === detail.id ? { ...q, status: statusEdit } : q))
        );
        showToast('Estado actualizado correctamente');
      } else {
        showToast('Error: ' + json.error, 'error');
        setStatusEdit(detail.status);
      }
    } catch {
      showToast('Error al actualizar el estado', 'error');
      setStatusEdit(detail.status);
    }
    setStatusSaving(false);
  };

  // ── Derived data ─────────────────────────────────────────────────────────

  const filteredQuotations = useMemo(() => {
    if (!searchTerm) return quotations;
    const lower = searchTerm.toLowerCase();
    return quotations.filter(
      (q) =>
        formatId(q.id).toLowerCase().includes(lower) ||
        (q.company_name  || '').toLowerCase().includes(lower) ||
        (q.contact_name  || '').toLowerCase().includes(lower) ||
        (q.nit           || '').toLowerCase().includes(lower)
    );
  }, [quotations, searchTerm]);

  const counts = useMemo(() => ({
    total:    quotations.length,
    draft:    quotations.filter((q) => q.status === 'draft').length,
    sent:     quotations.filter((q) => q.status === 'sent').length,
    accepted: quotations.filter((q) => q.status === 'accepted').length,
  }), [quotations]);

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <div className={styles.container}>

      {/* HEADER ─────────────────────────────────────────────────────────── */}
      <div className={styles.topBar}>
        <div className={styles.topRow}>
          <div className={styles.titles}>
            <h1>Cotizaciones</h1>
            <p>Visualiza y gestiona todas las cotizaciones generadas por los clientes.</p>
          </div>

          {/* Stats */}
          <div className={qs.statsRow}>
            {[
              { num: counts.total,    label: 'Total' },
              { num: counts.draft,    label: 'Borradores' },
              { num: counts.sent,     label: 'Enviadas' },
              { num: counts.accepted, label: 'Aceptadas' },
            ].map(({ num, label }) => (
              <div key={label} className={qs.statItem}>
                <span className={qs.statNum}>{num}</span>
                <span className={qs.statLabel}>{label}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Filters */}
        <div className={styles.bottomRow}>
          <div className={styles.searchBox}>
            <div className={styles.searchIcon}><IconSearch /></div>
            <input
              type="text"
              className={styles.searchInput}
              placeholder="Buscar por ID, empresa, contacto o NIT..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>

          <select
            className={styles.dropdownFilter}
            value={companyFilter}
            onChange={(e) => setCompanyFilter(e.target.value)}
          >
            <option value="">Todas las empresas</option>
            {companies.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>

          <select
            className={styles.dropdownFilter}
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            style={{ minWidth: 180 }}
          >
            <option value="">Todos los estados</option>
            <option value="draft">Borrador</option>
            <option value="sent">Enviada</option>
            <option value="accepted">Aceptada</option>
            <option value="rejected">Rechazada</option>
          </select>
        </div>
      </div>

      {/* LIST ────────────────────────────────────────────────────────────── */}
      <div className={styles.listContainer}>
        {loading ? (
          <div className={styles.emptyState}>Cargando cotizaciones...</div>
        ) : filteredQuotations.length === 0 ? (
          <div className={styles.emptyState}>No se encontraron cotizaciones.</div>
        ) : (
          filteredQuotations.map((q) => {
            const sc = STATUS_CONFIG[q.status] || STATUS_CONFIG.draft;
            return (
              <div key={q.id} className={qs.quoteCard} onClick={() => openDetail(q)}>
                {/* Top row: ID + status + date */}
                <div className={qs.quoteCardTop}>
                  <div className={qs.quoteIdRow}>
                    <span className={qs.quoteId}>{formatId(q.id)}</span>
                    <span className={`${qs.statusBadge} ${sc.cls}`}>{sc.label}</span>
                  </div>
                  <span className={qs.quoteDate}>{formatDate(q.created_at)}</span>
                </div>

                {/* Middle row: company + stats */}
                <div className={qs.quoteCardMiddle}>
                  <div className={qs.companyBlock}>
                    <span className={qs.companyName}>{q.company_name}</span>
                    {q.nit && <span className={qs.nit}>NIT {q.nit}</span>}
                    {q.contact_name && <span className={qs.contactName}>{q.contact_name}</span>}
                  </div>
                  <div className={qs.quoteStats}>
                    <div className={qs.quoteStat}>
                      <IconSamples />
                      <span>{q.sample_count} {q.sample_count === 1 ? 'muestra' : 'muestras'}</span>
                    </div>
                    <div className={qs.quoteTotal}>{formatPrice(q.total)}</div>
                  </div>
                </div>

                {/* Notes preview */}
                {q.notes && (
                  <div className={qs.quoteNote}>
                    <IconNotes />
                    {q.notes.length > 120 ? q.notes.slice(0, 120) + '…' : q.notes}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* DETAIL PANEL ───────────────────────────────────────────────────── */}
      {isDetailOpen && (
        <div className={styles.modalOverlay} onClick={closeDetail}>
          <div
            className={`${styles.modalContent} ${qs.detailPanel}`}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className={styles.modalHeader}>
              <div className={qs.detailHeaderLeft}>
                <span className={qs.detailId}>{detail ? formatId(detail.id) : '…'}</span>
                {detail && <span className={qs.detailCompany}>{detail.company_name}</span>}
              </div>
              <button type="button" className={styles.closeButton} onClick={closeDetail}>✕</button>
            </div>

            <div className={styles.modalBody}>
              {detailLoading && (
                <div style={{ textAlign: 'center', padding: '4rem', color: 'var(--text-muted)' }}>
                  Cargando detalle…
                </div>
              )}

              {!detailLoading && detail && (
                <>
                  {/* ── Info grid ── */}
                  <div className={qs.detailInfoGrid}>
                    <div className={qs.detailInfoItem}>
                      <span className={qs.detailInfoLabel}>Empresa</span>
                      <span className={qs.detailInfoValue}>{detail.company_name}</span>
                    </div>
                    {detail.nit && (
                      <div className={qs.detailInfoItem}>
                        <span className={qs.detailInfoLabel}>NIT</span>
                        <span className={qs.detailInfoValue}>{detail.nit}</span>
                      </div>
                    )}
                    <div className={qs.detailInfoItem}>
                      <span className={qs.detailInfoLabel}>Contacto</span>
                      <span className={qs.detailInfoValue}>{detail.contact_name || '—'}</span>
                    </div>
                    <div className={qs.detailInfoItem}>
                      <span className={qs.detailInfoLabel}>Email</span>
                      <span className={qs.detailInfoValue}>{detail.contact_email || '—'}</span>
                    </div>
                    <div className={qs.detailInfoItem}>
                      <span className={qs.detailInfoLabel}>Fecha creación</span>
                      <span className={qs.detailInfoValue}>{formatDate(detail.created_at)}</span>
                    </div>
                    {detail.sent_at && (
                      <div className={qs.detailInfoItem}>
                        <span className={qs.detailInfoLabel}>Fecha envío</span>
                        <span className={qs.detailInfoValue}>{formatDate(detail.sent_at)}</span>
                      </div>
                    )}
                    <div className={qs.detailInfoItem}>
                      <span className={qs.detailInfoLabel}>Tipo</span>
                      <span className={qs.detailInfoValue}>
                        {detail.type === 'from_samples' ? 'Desde muestras' : 'Independiente'}
                      </span>
                    </div>
                    <div className={qs.detailInfoItem}>
                      <span className={qs.detailInfoLabel}>Total</span>
                      <span className={`${qs.detailInfoValue} ${qs.totalValue}`}>
                        {formatPrice(detail.total)}
                      </span>
                    </div>
                  </div>

                  {/* ── Status editor ── */}
                  <div className={qs.statusEditor}>
                    <h3 className={styles.sectionTitle}>
                      <IconClock />
                      Estado de la Cotización
                    </h3>
                    <div className={qs.statusEditorRow}>
                      <select
                        className={qs.statusSelect}
                        value={statusEdit}
                        onChange={(e) => setStatusEdit(e.target.value)}
                      >
                        <option value="draft">Borrador</option>
                        <option value="sent">Enviada</option>
                        <option value="accepted">Aceptada</option>
                        <option value="rejected">Rechazada</option>
                      </select>
                      <button
                        className={styles.saveButton}
                        disabled={statusSaving || statusEdit === detail.status}
                        onClick={handleSaveStatus}
                        style={{ padding: '0.85rem 1.75rem', fontSize: '0.9rem', whiteSpace: 'nowrap' }}
                      >
                        {statusSaving ? 'Guardando…' : 'Guardar estado'}
                      </button>
                    </div>
                  </div>

                  {/* ── Notes ── */}
                  {detail.notes && (
                    <div className={qs.notesBlock}>
                      <h3 className={styles.sectionTitle}>
                        <IconNotesSec />
                        Notas
                      </h3>
                      <p className={qs.notesText}>{detail.notes}</p>
                    </div>
                  )}

                  {/* ── Samples ── */}
                  <div className={qs.samplesSection}>
                    <h3 className={styles.sectionTitle}>
                      <IconSamplesSec />
                      Muestras ({detail.samples?.length || 0})
                    </h3>

                    {(detail.samples || []).length === 0 && (
                      <p style={{ color: 'var(--text-muted)', fontStyle: 'italic', fontSize: '0.9rem' }}>
                        Esta cotización no tiene muestras asociadas.
                      </p>
                    )}

                    {(detail.samples || []).map((sample, si) => {
                      const tableRows  = buildTableRows(sample);
                      const hasRetilap = (sample.retilap_tests || []).length > 0;
                      const displayName =
                        sample.custom_name ||
                        sample.custom_reference ||
                        `Muestra ${si + 1}`;

                      return (
                        <div key={sample.id} className={qs.sampleBlock}>

                          {/* Sample header */}
                          <div className={qs.sampleHeader}>
                            <div className={qs.sampleMeta}>
                              <span className={qs.sampleName}>{displayName}</span>
                              {sample.process_name && (
                                <span className={qs.processBadge}>
                                  <IconProcess />
                                  {sample.process_name}
                                </span>
                              )}
                              {sample.custom_reference && sample.custom_name && (
                                <span className={qs.refBadge}>{sample.custom_reference}</span>
                              )}
                            </div>
                            <span className={qs.sampleSubtotal}>{formatPrice(sample.subtotal)}</span>
                          </div>

                          {/* Tests table */}
                          {tableRows.length > 0 && (
                            <div className={qs.testsTable}>

                              {/* Column headers */}
                              <div className={`${qs.testsHeader} ${!hasRetilap ? qs.twoColHeader : ''}`}>
                                {hasRetilap && (
                                  <div className={qs.thRetilap}>Ensayo RETILAP</div>
                                )}
                                <div className={qs.thLumi}>Ensayo LUMINOTEST</div>
                                <div className={qs.thPrice}>Precio con IVA</div>
                              </div>

                              {/* Data rows */}
                              {tableRows.map((row, ri) => (
                                <div
                                  key={ri}
                                  className={[
                                    qs.testsRow,
                                    !hasRetilap ? qs.twoColRow : '',
                                    ri % 2 === 1 ? qs.rowAlt : '',
                                  ].join(' ')}
                                >
                                  {hasRetilap && (
                                    <div className={qs.tdRetilap}>
                                      {row.retilapBullets.length > 0
                                        ? row.retilapBullets.map((b, bi) => (
                                            <div key={bi} className={qs.retilapBullet}>• {b}</div>
                                          ))
                                        : <span className={qs.noBullet}>—</span>
                                      }
                                    </div>
                                  )}
                                  <div className={qs.tdLumi}>{row.testName}</div>
                                  <div className={qs.tdPrice}>
                                    {formatPrice(row.finalPrice)}
                                    {row.discountPct > 0 && (
                                      <span className={qs.discountBadge}>-{row.discountPct}%</span>
                                    )}
                                  </div>
                                </div>
                              ))}

                              {/* Subtotal footer */}
                              <div className={qs.tableFooter}>
                                <span>Subtotal muestra</span>
                                <span>{formatPrice(sample.subtotal)}</span>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {/* ── Grand total + PDF button ── */}
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: '1.5rem', flexWrap: 'wrap', gap: '1rem' }}>
                    <div className={qs.grandTotal} style={{ margin: 0, flex: 1 }}>
                      <span>Total Cotización</span>
                      <span className={qs.grandTotalValue}>{formatPrice(detail.total)}</span>
                    </div>
                    <button
                      className={styles.saveButton}
                      onClick={handleGeneratePdf}
                      disabled={pdfLoading}
                      style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.85rem 1.5rem', whiteSpace: 'nowrap' }}
                    >
                      <svg width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><polyline points="10 9 9 9 8 9"/></svg>
                      {pdfLoading ? 'Generando PDF…' : 'Generar PDF'}
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TOAST ──────────────────────────────────────────────────────────── */}
      {toast.visible && (
        <div className={`${styles.toast} ${toast.type === 'error' ? styles.toastError : styles.toastSuccess}`}>
          {toast.type === 'success' ? <IconCheck /> : <IconAlert />}
          {toast.message}
        </div>
      )}
    </div>
  );
}
