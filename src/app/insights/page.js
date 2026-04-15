'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import styles from '../dashboard.module.css';
import ui from './insights.module.css';
import { useNotifier } from '../components/notification-center';

const money = (n) => new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }).format(Number(n || 0));
const fmtDate = (v) => (v ? new Date(v).toLocaleDateString('es-CO') : '—');
const shortQ = (id) => `Q-${String(id || '').replace(/-/g, '').slice(0, 8).toUpperCase()}`;

export default function InsightsPage() {
  const { notify, confirmAction } = useNotifier();
  const [days, setDays] = useState(30);
  const [companyId, setCompanyId] = useState('');
  const [contactId, setContactId] = useState('');
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState(null);
  const [saving, setSaving] = useState(false);
  const [sentHoverIndex, setSentHoverIndex] = useState(null);
  const [loginHoverIndex, setLoginHoverIndex] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ days: String(days) });
      if (companyId) params.set('companyId', companyId);
      if (contactId) params.set('contactId', contactId);
      const res = await fetch(`/api/insights?${params.toString()}`);
      const json = await res.json();
      if (!json.success) throw new Error(json.error || 'No se pudo cargar insights');
      setData(json.data);
    } catch (err) {
      notify(`Error cargando insights: ${err.message}`, 'error');
    }
    setLoading(false);
  }, [days, companyId, contactId, notify]);

  useEffect(() => {
    load();
  }, [load]);

  const sentChart = useMemo(() => {
    const arr = data?.sentTrend || [];
    const max = Math.max(1, ...arr.map((x) => Number(x.qty || 0)));
    return arr.map((row) => ({
      ...row,
      h: Math.max(2, Math.round((Number(row.qty || 0) / max) * 150)),
      d: new Date(row.day).getDate(),
    }));
  }, [data]);

  const loginChart = useMemo(() => {
    const arr = data?.appOpens?.series || [];
    const max = Math.max(1, ...arr.map((x) => Number(x.qty || 0)));
    return arr.map((row) => ({
      ...row,
      h: Math.max(2, Math.round((Number(row.qty || 0) / max) * 150)),
      d: new Date(row.day).getDate(),
    }));
  }, [data]);

  const updateQuotationStatus = async (id, status) => {
    const label = status === 'accepted' ? 'aceptar' : 'rechazar';
    const ok = await confirmAction({
      title: `${label[0].toUpperCase()}${label.slice(1)} cotización`,
      message: `¿Seguro que deseas ${label} ${shortQ(id)}?`,
      confirmText: label[0].toUpperCase() + label.slice(1),
      cancelText: 'Cancelar',
      type: status === 'accepted' ? 'success' : 'danger',
    });
    if (!ok) return;

    setSaving(true);
    try {
      const res = await fetch('/api/quotations-admin', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, status }),
      });
      const json = await res.json();
      if (!json.success) throw new Error(json.error || 'Error actualizando estado');
      notify('Estado actualizado correctamente', 'success');
      await load();
    } catch (err) {
      notify(`Error: ${err.message}`, 'error');
    }
    setSaving(false);
  };

  const summary = data?.quotationSummary || {};
  const appOpens = data?.appOpens || {};
  const appOpenTotal = useMemo(() => (appOpens.series || []).reduce((acc, r) => acc + Number(r.qty || 0), 0), [appOpens.series]);
  const lastOpenAt = useMemo(() => {
    const first = appOpens.byContact?.[0]?.last_open_at;
    return first ? fmtDate(first) : '—';
  }, [appOpens.byContact]);
  const sentHoverPoint = sentHoverIndex == null ? null : sentChart[sentHoverIndex] || null;
  const loginHoverPoint = loginHoverIndex == null ? null : loginChart[loginHoverIndex] || null;

  return (
    <div className={styles.container}>
      <div className={styles.topBar}>
        <div className={styles.topRow}>
          <div className={styles.titles}>
            <h1>Dashboard Insights</h1>
            <p>Métricas de uso de app clientes, cotizaciones y panel operativo para decisión interna.</p>
          </div>
        </div>

        <div className={styles.bottomRow}>
          <select className={styles.dropdownFilter} value={String(days)} onChange={(e) => setDays(Number(e.target.value))}>
            <option value="7">Últimos 7 días</option>
            <option value="30">Últimos 30 días</option>
            <option value="60">Últimos 60 días</option>
            <option value="90">Últimos 90 días</option>
          </select>

          <select className={styles.dropdownFilter} value={companyId} onChange={(e) => setCompanyId(e.target.value)}>
            <option value="">Todas las empresas</option>
            {(data?.filters?.companies || []).map((c) => (
              <option key={c.id} value={c.id}>{c.company_name}</option>
            ))}
          </select>

          <select className={styles.dropdownFilter} value={contactId} onChange={(e) => setContactId(e.target.value)}>
            <option value="">Todas las personas</option>
            {(data?.filters?.contacts || [])
              .filter((c) => !companyId || c.client_id === companyId)
              .map((c) => (
                <option key={c.id} value={c.id}>{c.name} - {c.company_name}</option>
              ))}
          </select>
        </div>
      </div>

      {loading ? (
        <div className={styles.emptyState}>Cargando insights...</div>
      ) : (
        <>
          <div className={ui.grid}>
            <div className={ui.kpi}><div className={ui.kpiLabel}>Cotizaciones Totales</div><div className={ui.kpiValue}>{summary.total || 0}</div></div>
            <div className={ui.kpi}><div className={ui.kpiLabel}>Enviadas Pendientes</div><div className={ui.kpiValue}>{summary.sent_count || 0}</div></div>
            <div className={ui.kpi}><div className={ui.kpiLabel}>Aceptadas</div><div className={ui.kpiValue}>{summary.accepted_count || 0}</div></div>
            <div className={ui.kpi}><div className={ui.kpiLabel}>Monto Total Cotizado</div><div className={ui.kpiValue}>{money(summary.total_amount || 0)}</div></div>
            <div className={ui.kpi}><div className={ui.kpiLabel}>Entradas App (rango)</div><div className={ui.kpiValue}>{appOpenTotal}</div></div>
            <div className={ui.kpi}><div className={ui.kpiLabel}>Última Actividad App</div><div className={ui.kpiValue}>{lastOpenAt}</div></div>
          </div>

          <div className={ui.split}>
            <section className={ui.section}>
              <h3 className={ui.sectionTitle}>Tendencia de Cotizaciones Enviadas</h3>
              <div className={ui.chartWrap}>
                <div className={ui.bars}>
                  {sentChart.map((p, i) => (
                    <button
                      key={`${p.day}-${i}`}
                      type="button"
                      className={`${ui.bar} ${sentHoverIndex === i ? ui.barActive : ''}`}
                      style={{ height: `${p.h}px` }}
                      onMouseEnter={() => setSentHoverIndex(i)}
                      onMouseLeave={() => setSentHoverIndex(null)}
                      onFocus={() => setSentHoverIndex(i)}
                      onBlur={() => setSentHoverIndex(null)}
                      aria-label={`${fmtDate(p.day)}: ${p.qty} cotizaciones enviadas`}
                    />
                  ))}
                </div>
                <div className={ui.barLabelRow}>
                  {sentChart.map((p, i) => (
                    <div key={`lbl-${p.day}-${i}`} className={sentHoverIndex === i ? ui.barLabelActive : ''}>{p.d}</div>
                  ))}
                </div>
                <div className={ui.chartHint}>
                  {sentHoverPoint
                    ? `Fecha: ${fmtDate(sentHoverPoint.day)} · Enviadas: ${sentHoverPoint.qty}`
                    : 'Pasa el cursor por una barra para ver el detalle diario.'}
                </div>
              </div>
            </section>

            <section className={ui.section}>
              <h3 className={ui.sectionTitle}>Entradas App Clientes</h3>
              <div className={ui.chartWrap}>
                {(data?.appOpens?.series || []).length === 0 ? (
                  <div style={{ color: 'var(--text-muted)', fontSize: '.9rem' }}>
                    Aún no hay eventos de entrada registrados en este rango.
                  </div>
                ) : (
                  <>
                    <div className={ui.bars}>
                      {loginChart.map((p, i) => (
                        <button
                          key={`${p.day}-${i}`}
                          type="button"
                          className={`${ui.bar} ${ui.loginBar} ${loginHoverIndex === i ? ui.barActive : ''}`}
                          style={{ height: `${p.h}px` }}
                          onMouseEnter={() => setLoginHoverIndex(i)}
                          onMouseLeave={() => setLoginHoverIndex(null)}
                          onFocus={() => setLoginHoverIndex(i)}
                          onBlur={() => setLoginHoverIndex(null)}
                          aria-label={`${fmtDate(p.day)}: ${p.qty} entradas de clientes`}
                        />
                      ))}
                    </div>
                    <div className={ui.barLabelRow}>
                      {loginChart.map((p, i) => (
                        <div key={`login-lbl-${p.day}-${i}`} className={loginHoverIndex === i ? ui.barLabelActive : ''}>{p.d}</div>
                      ))}
                    </div>
                    <div className={ui.chartHint}>
                      {loginHoverPoint
                        ? `Fecha: ${fmtDate(loginHoverPoint.day)} · Entradas: ${loginHoverPoint.qty}`
                        : 'Pasa el cursor por una barra para ver cuántas veces abrieron o retomaron la app ese día.'}
                    </div>
                    <div className={ui.chartSourceTag}>
                      Fuente: {data?.appOpens?.source === 'app_open_events' ? 'Aperturas reales (launch/resume)' : data?.appOpens?.source === 'login_fallback' ? 'Fallback por logins' : 'Sin fuente aún'}
                    </div>
                  </>
                )}
              </div>
            </section>
          </div>

          <div className={ui.miniSplit}>
            <section className={ui.section}>
              <h3 className={ui.sectionTitle}>Top Contactos por Entradas</h3>
              <table className={ui.table}>
                <thead>
                  <tr>
                    <th>Contacto</th>
                    <th>Empresa</th>
                    <th>Entradas</th>
                    <th>Última</th>
                  </tr>
                </thead>
                <tbody>
                  {(appOpens.byContact || []).map((r) => (
                    <tr key={r.contact_id}>
                      <td>{r.contact_name || '—'}</td>
                      <td>{r.company_name || '—'}</td>
                      <td>{r.open_count || 0}</td>
                      <td>{fmtDate(r.last_open_at)}</td>
                    </tr>
                  ))}
                  {(appOpens.byContact || []).length === 0 && (
                    <tr>
                        <td colSpan={4} style={{ color: 'var(--text-muted)' }}>Sin eventos de entradas para este filtro.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </section>

            <section className={ui.section}>
              <h3 className={ui.sectionTitle}>Plataformas Más Activas</h3>
              <div className={ui.platformWrap}>
                {(appOpens.byPlatform || []).map((r, i) => (
                  <div key={`${r.platform_name}-${i}`} className={ui.platformPill}>
                    <span>{r.platform_name || 'unknown'}</span>
                    <span className={ui.platformCount}>{r.open_count || 0}</span>
                  </div>
                ))}
                {(appOpens.byPlatform || []).length === 0 && (
                  <div style={{ color: 'var(--text-muted)', fontSize: '.85rem' }}>
                    No hay distribución por plataforma disponible aún.
                  </div>
                )}
              </div>
              <div className={ui.sourceNote}>
                Este bloque usa la misma fuente de la gráfica de entradas para mantener consistencia analítica.
              </div>
            </section>
          </div>

          <section className={ui.section}>
            <h3 className={ui.sectionTitle}>Top Empresas por Cotizaciones ({data?.days} días)</h3>
            <table className={ui.table}>
              <thead>
                <tr>
                  <th>Empresa</th>
                  <th>Cotizaciones</th>
                  <th>Monto</th>
                </tr>
              </thead>
              <tbody>
                {(data?.topCompanies || []).map((r) => (
                  <tr key={r.company_id}>
                    <td>{r.company_name}</td>
                    <td>{r.quotations}</td>
                    <td>{money(r.total_amount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>

          <section className={ui.section}>
            <h3 className={ui.sectionTitle}>Cotizaciones Enviadas Pendientes de Decisión</h3>
            <table className={ui.table}>
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Empresa</th>
                  <th>Contacto</th>
                  <th>Muestras</th>
                  <th>Total</th>
                  <th>Enviada</th>
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {(data?.pendingSent || []).map((q) => (
                  <tr key={q.id}>
                    <td>{shortQ(q.id)}</td>
                    <td>{q.company_name}</td>
                    <td>{q.contact_name || '—'}</td>
                    <td>{q.sample_count}</td>
                    <td>{money(q.total)}</td>
                    <td>{fmtDate(q.sent_at || q.created_at)}</td>
                    <td>
                      <div className={ui.actions}>
                        <button
                          disabled={saving}
                          className={`${ui.actionBtn} ${ui.acceptBtn}`}
                          onClick={() => updateQuotationStatus(q.id, 'accepted')}
                        >
                          Aceptar
                        </button>
                        <button
                          disabled={saving}
                          className={`${ui.actionBtn} ${ui.rejectBtn}`}
                          onClick={() => updateQuotationStatus(q.id, 'rejected')}
                        >
                          Rechazar
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        </>
      )}
    </div>
  );
}
