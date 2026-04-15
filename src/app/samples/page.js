'use client';
/* eslint-disable @next/next/no-img-element */

import { useCallback, useEffect, useMemo, useState } from 'react';
import styles from '../dashboard.module.css';
import ui from './samples.module.css';
import { useNotifier } from '../components/notification-center';

const fmtDate = (v) => (v ? new Date(v).toLocaleString('es-CO') : '—');

const labelMap = {
  reference: 'Referencia',
  brand: 'Marca',
  company_name: 'Empresa',
  process_name: 'Proceso',
  product_name: 'Producto',
  current_a: 'Corriente (A)',
  voltage_v: 'Voltaje (V)',
  power_w: 'Potencia (W)',
  frequency_hz: 'Frecuencia (Hz)',
  created_at: 'Creada',
  photo_face1_url: 'Foto Cara 1',
  photo_face2_url: 'Foto Cara 2',
  photo_label_url: 'Foto Etiqueta',
  photo_cert_label_url: 'Foto Etiqueta Cert.',
  extra_fields: 'Campos Extra',
};

const hiddenDetailKeys = new Set([
  'id',
  'batch_id',
  'ai_raw_response',
  'product_id',
  'process_id',
  'displayCode',
  'imageUrls',
  'photo_face1_url',
  'photo_face2_url',
  'photo_label_url',
  'photo_cert_label_url',
  'client_alias',
]);

const copyIcon = (
  <svg width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24" aria-hidden="true">
    <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
    <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
  </svg>
);

function prettyValue(key, value) {
  if (value == null || value === '') return '—';
  if (key === 'created_at') return fmtDate(value);
  if (typeof value === 'object') {
    try {
      return JSON.stringify(value, null, 2);
    } catch {
      return String(value);
    }
  }
  const text = String(value);
  if ((key === 'extra_fields' || key === 'ai_raw_response') && text.startsWith('{')) {
    try {
      return JSON.stringify(JSON.parse(text), null, 2);
    } catch {
      return text;
    }
  }
  return text;
}

function FieldRow({ label, value, onCopy }) {
  return (
    <div className={ui.fieldRow}>
      <div className={ui.fieldLabel}>{label}</div>
      <div className={ui.fieldValue}>{value}</div>
      <button type="button" className={ui.copyBtn} onClick={onCopy} title="Copiar valor">
        {copyIcon}
      </button>
    </div>
  );
}

export default function SamplesPage() {
  const { notify } = useNotifier();
  const [items, setItems] = useState([]);
  const [companies, setCompanies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [companyId, setCompanyId] = useState('');
  const [expandedId, setExpandedId] = useState(null);

  const copyText = useCallback(async (text) => {
    try {
      await navigator.clipboard.writeText(String(text ?? ''));
      notify('Copiado al portapapeles', 'success');
    } catch {
      notify('No se pudo copiar al portapapeles', 'error');
    }
  }, [notify]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ limit: '240' });
      if (from) params.set('from', from);
      if (to) params.set('to', to);
      if (companyId) params.set('companyId', companyId);

      const res = await fetch(`/api/samples?${params.toString()}`);
      const json = await res.json();
      if (!json.success) throw new Error(json.error || 'No se pudieron cargar las muestras');
      setItems(json.data || []);
      setCompanies(json.filters?.companies || []);
    } catch (err) {
      notify(`Error cargando muestras: ${err.message}`, 'error');
    }
    setLoading(false);
  }, [from, to, companyId, notify]);

  useEffect(() => {
    load();
  }, [load]);

  const filteredCount = items.length;

  const basicCards = useMemo(() => items, [items]);

  return (
    <div className={styles.container}>
      <div className={styles.topBar}>
        <div className={styles.topRow}>
          <div className={styles.titles}>
            <h1>Muestras - Area Tecnica</h1>
            <p>Listado completo para consulta y copiado rapido de datos e imagenes hacia Excel u otras plataformas.</p>
          </div>
        </div>

        <div className={styles.bottomRow}>
          <div className={ui.filterCol}>
            <label className={ui.filterLabel}>Desde</label>
            <input type="date" className={styles.dropdownFilter} value={from} onChange={(e) => setFrom(e.target.value)} />
          </div>
          <div className={ui.filterCol}>
            <label className={ui.filterLabel}>Hasta</label>
            <input type="date" className={styles.dropdownFilter} value={to} onChange={(e) => setTo(e.target.value)} />
          </div>
          <div className={ui.filterCol}>
            <label className={ui.filterLabel}>Empresa</label>
            <select className={styles.dropdownFilter} value={companyId} onChange={(e) => setCompanyId(e.target.value)}>
              <option value="">Todas las empresas</option>
              {companies.map((c) => (
                <option key={c.id} value={c.id}>{c.company_name}</option>
              ))}
            </select>
          </div>
        </div>

        <div className={ui.counter}>Mostrando {filteredCount} muestras</div>
      </div>

      <div className={ui.list}>
        {loading ? (
          <div className={styles.emptyState}>Cargando muestras tecnicas...</div>
        ) : basicCards.length === 0 ? (
          <div className={styles.emptyState}>No hay muestras para este filtro.</div>
        ) : (
          basicCards.map((s) => {
            const isOpen = expandedId === s.id;
            const imageUrls = s.imageUrls || [];
            const detailEntries = Object.entries(s).filter(([k]) => !hiddenDetailKeys.has(k));

            return (
              <article key={s.id} className={ui.card}>
                <button type="button" className={ui.cardHead} onClick={() => setExpandedId(isOpen ? null : s.id)}>
                  <div className={ui.headMain}>
                    <h3 className={ui.title}>{s.reference || 'Sin referencia'}</h3>
                    <div className={ui.metaLine}>
                      <span>{s.brand || 'Sin marca'}</span>
                      <span>{s.company_name || 'Sin empresa'}</span>
                      <span>{s.process_name || 'Sin proceso'}</span>
                      <span>{fmtDate(s.created_at)}</span>
                    </div>
                  </div>
                  <div className={ui.expandHint}>{isOpen ? 'Ocultar detalle' : 'Ver detalle completo'}</div>
                </button>

                {isOpen && (
                  <div className={ui.detailWrap}>
                    <section className={ui.photosSection}>
                      <h4>Fotos de la muestra</h4>
                      <div className={ui.photoGrid}>
                        {imageUrls.map((img, idx) => (
                          <div key={`${img.key}-${idx}`} className={ui.photoCard}>
                            <img src={img.url} alt={img.key} loading="lazy" className={ui.photo} />
                            <div className={ui.photoFooter}>
                              <span className={ui.photoKey}>{labelMap[img.key] || img.key}</span>
                              <button type="button" className={ui.copyBtn} onClick={() => copyText(img.url)} title="Copiar URL">
                                {copyIcon}
                              </button>
                            </div>
                            <div className={ui.urlLine}>{img.url}</div>
                          </div>
                        ))}
                        {imageUrls.length === 0 && <div className={ui.noPhotos}>No hay fotos disponibles en esta muestra.</div>}
                      </div>
                    </section>

                    <section className={ui.fieldsSection}>
                      <h4>Datos completos</h4>
                      <div className={ui.fieldsGrid}>
                        {detailEntries.map(([k, v]) => {
                          const value = prettyValue(k, v);
                          return (
                            <FieldRow
                              key={k}
                              label={labelMap[k] || k}
                              value={value}
                              onCopy={() => copyText(value)}
                            />
                          );
                        })}
                      </div>
                    </section>
                  </div>
                )}
              </article>
            );
          })
        )}
      </div>
    </div>
  );
}
