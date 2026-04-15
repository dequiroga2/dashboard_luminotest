'use client';
import { useState, useEffect, useMemo, useRef } from 'react';
import styles from '../dashboard.module.css';
import retilapStyles from './retilap.module.css';
import { useNotifier } from '../components/notification-center';

const formatCurrency = (amount) => {
  const num = Number(amount);
  if (!amount || isNaN(num)) return '$ —';
  return new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }).format(num);
};

const EMPTY_FORM = {
  id: '', product_id: '', numeral: '',
  ensayo_retilap: '', norma_tecnica: '', observaciones: '',
  internal_test_id: ''
};

export default function RetilapCatalog() {
  const { notify } = useNotifier();
  const [tests, setTests] = useState([]);
  const [productsList, setProductsList] = useState([]);
  const [catalogTests, setCatalogTests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedProduct, setSelectedProduct] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [formData, setFormData] = useState(EMPTY_FORM);

  // Estado del combobox de búsqueda
  const [catalogSearch, setCatalogSearch] = useState('');
  const [comboOpen, setComboOpen] = useState(false);
  const comboRef = useRef(null);

  // Para mostrar preview del ensayo seleccionado en el form
  const selectedCatalogTest = useMemo(() => {
    if (!formData.internal_test_id) return null;
    return catalogTests.find(t => t.id.toString() === formData.internal_test_id.toString());
  }, [formData.internal_test_id, catalogTests]);

  // Para mostrar preview del producto seleccionado en el form
  const selectedProductPreview = useMemo(() => {
    if (!formData.product_id) return null;
    return productsList.find(p => p.id.toString() === formData.product_id.toString());
  }, [formData.product_id, productsList]);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [testsRes, prodsRes, catalogRes] = await Promise.all([
        fetch('/api/retilap'),
        fetch('/api/products'),
        fetch('/api/tests-list')
      ]);
      const testsJson = await testsRes.json();
      const prodsJson = await prodsRes.json();
      const catalogJson = await catalogRes.json();

      if (testsJson.success) setTests(testsJson.data);
      if (prodsJson.success) {
        // products viene de /api/products que ya usa products_catalog
        setProductsList(prodsJson.data.map(p => ({ id: p.id, name: p.name })));
      }
      if (catalogJson.success) setCatalogTests(catalogJson.data);
    } catch (err) { console.error(err); }
    setLoading(false);
  };

  useEffect(() => { fetchData(); }, []);

  const handleOpen = (item = null) => {
    if (item) {
      setFormData({
        id: item.id || '',
        product_id: item.product_id || '',
        numeral: item.numeral || '',
        ensayo_retilap: item.ensayo_retilap || '',
        norma_tecnica: item.norma_tecnica || '',
        observaciones: item.observaciones || '',
        internal_test_id: item.internal_test_id || ''
      });
      // Pre-rellenar el texto del combobox si hay vínculo previo
      const linked = catalogTests.find(t => t.id === item.internal_test_id);
      setCatalogSearch(linked ? `${linked.code} — ${linked.name}` : '');
    } else {
      setFormData(EMPTY_FORM);
      setCatalogSearch('');
    }
    setComboOpen(false);
    setIsModalOpen(true);
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      const res = await fetch('/api/retilap', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData)
      });
      const data = await res.json();
      if (data.success) { setIsModalOpen(false); fetchData(); }
      else notify('Error: ' + data.error, 'error');
    } catch (err) { notify('Error: ' + err.message, 'error'); }
  };

  // Cerrar combobox al hacer clic fuera
  useEffect(() => {
    const handler = (e) => {
      if (comboRef.current && !comboRef.current.contains(e.target)) {
        setComboOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  // Opciones filtradas del combobox
  const comboFiltered = useMemo(() => {
    if (!catalogSearch.trim()) return catalogTests.slice(0, 50);
    const lower = catalogSearch.toLowerCase();
    return catalogTests.filter(t =>
      (t.code || '').toLowerCase().includes(lower) ||
      (t.name || '').toLowerCase().includes(lower)
    ).slice(0, 50);
  }, [catalogSearch, catalogTests]);

  const handleComboSelect = (test) => {
    setFormData(prev => ({ ...prev, internal_test_id: test.id }));
    setCatalogSearch(`${test.code} — ${test.name}`);
    setComboOpen(false);
  };

  const handleComboClear = () => {
    setFormData(prev => ({ ...prev, internal_test_id: '' }));
    setCatalogSearch('');
    setComboOpen(false);
  };

  const filteredTests = useMemo(() => {
    let result = tests;
    if (selectedProduct) {
      result = result.filter(t => t.product_id?.toString() === selectedProduct);
    }
    if (searchTerm) {
      const lower = searchTerm.toLowerCase();
      result = result.filter(t =>
        (t.ensayo_retilap || '').toLowerCase().includes(lower) ||
        (t.norma_tecnica || '').toLowerCase().includes(lower) ||
        (t.codigo_lumi || '').toLowerCase().includes(lower) ||
        (t.product_name || '').toLowerCase().includes(lower)
      );
    }
    return result;
  }, [tests, searchTerm, selectedProduct]);

  const uniqueProducts = useMemo(() => {
    const seen = new Map();
    tests.forEach(t => { if (t.product_id) seen.set(t.product_id, t.product_name); });
    return Array.from(seen, ([id, name]) => ({ id, name })).sort((a, b) => (a.name || '').localeCompare(b.name || ''));
  }, [tests]);

  return (
    <div className={styles.container}>
      {/* HEADER */}
      <div className={styles.topBar}>
        <div className={styles.topRow}>
          <div className={styles.titles}>
            <h1>Catálogo RETILAP</h1>
            <p>Ensayos reglamentarios por producto — {filteredTests.length} resultado{filteredTests.length !== 1 ? 's' : ''}</p>
          </div>
          <button className={styles.addButton} onClick={() => handleOpen()}>
            <svg width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24"><path d="M12 5v14"/><path d="M5 12h14"/></svg>
            <span>Nuevo Ensayo</span>
          </button>
        </div>

        <div className={styles.bottomRow}>
          <div className={styles.searchBox}>
            <div className={styles.searchIcon}>
              <svg width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>
            </div>
            <input
              type="text"
              className={styles.searchInput}
              placeholder="Buscar por ensayo, norma o código..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>

          <select
            className={styles.dropdownFilter}
            value={selectedProduct}
            onChange={(e) => setSelectedProduct(e.target.value)}
          >
            <option value="">Todos los productos ({tests.length})</option>
            {uniqueProducts.map(p => (
              <option key={p.id} value={p.id}>
                {p.name} ({tests.filter(t => t.product_id === p.id).length})
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* LIST */}
      <div className={styles.listContainer}>
        {loading ? (
          <div className={styles.emptyState}>Conectando con la base de datos...</div>
        ) : filteredTests.length === 0 ? (
          <div className={styles.emptyState}>
            {searchTerm || selectedProduct ? 'No se encontraron resultados.' : 'No hay ensayos RETILAP registrados.'}
          </div>
        ) : (
          filteredTests.map((t) => (
            <div key={t.id} className={retilapStyles.card}>
              <div className={retilapStyles.cardLeft}>
                <h3 className={retilapStyles.testName}>{t.ensayo_retilap}</h3>
                <div className={styles.testMeta}>
                  {t.product_name && (
                    <span className={`${styles.badge} ${retilapStyles.badgeProduct}`}>
                      <svg width="13" height="13" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8"/><polyline points="3.29 7 12 12 20.71 7"/><line x1="12" y1="22" x2="12" y2="12"/></svg>
                      {t.product_name}
                    </span>
                  )}
                  {t.codigo_lumi && (
                    <span className={`${styles.badge} ${styles.badgeCode}`}>
                      <svg width="13" height="13" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24"><path d="M4 7V4h16v3M9 20h6M12 4v16"/></svg>
                      {t.codigo_lumi}
                    </span>
                  )}
                  {t.norma_tecnica && (
                    <span className={styles.badge}>
                      <svg width="13" height="13" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>
                      {t.norma_tecnica}
                    </span>
                  )}
                </div>
                {t.numeral && <p className={retilapStyles.numeral}>{t.numeral}</p>}
              </div>
              <div className={styles.cardRight}>
                <div className={styles.priceBlock}>
                  <span className={styles.priceLabel}>Precio Catálogo</span>
                  <p className={styles.price}>{formatCurrency(t.precio_catalogo)}</p>
                </div>
                <button className={styles.editBtn} onClick={() => handleOpen(t)}>
                  <svg width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                  <span>Editar</span>
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {/* DRAWER MODAL */}
      {isModalOpen && (
        <div className={styles.modalOverlay}>
          <div className={styles.modalContent}>
            <div className={styles.modalHeader}>
              <h2>{formData.id ? 'Editar Ensayo RETILAP' : 'Nuevo Ensayo RETILAP'}</h2>
              <button type="button" className={styles.closeButton} onClick={() => setIsModalOpen(false)}>✕</button>
            </div>

            <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden' }}>
              <div className={styles.modalBody}>

                {/* SECCIÓN 1: Producto */}
                <div className={styles.formSection}>
                  <h3 className={styles.sectionTitle}>
                    <svg width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8"/><polyline points="3.29 7 12 12 20.71 7"/><line x1="12" y1="22" x2="12" y2="12"/></svg>
                    1. Producto Asociado
                  </h3>
                  <div className={styles.formGrid}>
                    <div className={`${styles.formGroup} ${styles.fullWidth}`}>
                      <label>Seleccionar Producto</label>
                      <select name="product_id" value={formData.product_id} onChange={handleChange} className={retilapStyles.select}>
                        <option value="">— Sin producto asociado —</option>
                        {productsList.map(p => (
                          <option key={p.id} value={p.id}>{p.name}</option>
                        ))}
                      </select>
                    </div>
                    {selectedProductPreview && (
                      <div className={`${styles.formGroup} ${styles.fullWidth}`}>
                        <div className={retilapStyles.previewBox}>
                          <span className={retilapStyles.previewIcon}>✅</span>
                          <div>
                            <p className={retilapStyles.previewTitle}>{selectedProductPreview.name}</p>
                            <p className={retilapStyles.previewSub}>ID Interno: {selectedProductPreview.id}</p>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* SECCIÓN 2: Ensayo RETILAP */}
                <div className={styles.formSection}>
                  <h3 className={styles.sectionTitle}>
                    <svg width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>
                    2. Ensayo RETILAP
                  </h3>
                  <div className={styles.formGrid}>
                    <div className={`${styles.formGroup} ${styles.fullWidth}`}>
                      <label>NOMBRE DEL ENSAYO RETILAP *</label>
                      <input type="text" name="ensayo_retilap" value={formData.ensayo_retilap} onChange={handleChange} required placeholder="Ej: Temperatura de color." />
                    </div>
                    <div className={`${styles.formGroup} ${styles.fullWidth}`}>
                      <label>Numeral RETILAP</label>
                      <input type="text" name="numeral" value={formData.numeral} onChange={handleChange} placeholder="Ej: 2.3.3.2. Ensayos mínimos..." />
                    </div>
                    <div className={`${styles.formGroup} ${styles.fullWidth}`}>
                      <label>Norma Técnica</label>
                      <input type="text" name="norma_tecnica" value={formData.norma_tecnica} onChange={handleChange} placeholder="Ej: IES LM-79, IEC 62560..." />
                    </div>
                    <div className={`${styles.formGroup} ${styles.fullWidth}`}>
                      <label>Observaciones</label>
                      <textarea name="observaciones" value={formData.observaciones} onChange={handleChange} placeholder="Notas adicionales..." />
                    </div>
                  </div>
                </div>

                {/* SECCIÓN 3: Vínculo con catálogo LUMI */}
                <div className={styles.formSection}>
                  <h3 className={styles.sectionTitle}>
                    <svg width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24"><path d="M4 7V4h16v3M9 20h6M12 4v16"/></svg>
                    3. Vínculo con Catálogo LUMINOTEST
                  </h3>
                  <div className={styles.formGrid}>
                    <div className={`${styles.formGroup} ${styles.fullWidth}`}>
                      <label>Buscar Ensayo del Catálogo LUMINOTEST</label>
                      <div ref={comboRef} className={retilapStyles.comboWrapper}>
                        <div className={retilapStyles.comboInputRow}>
                          <svg width="16" height="16" fill="none" stroke="#94a3b8" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24" style={{flexShrink:0}}><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>
                          <input
                            type="text"
                            className={retilapStyles.comboInput}
                            placeholder="Escribe un código o nombre de ensayo..."
                            value={catalogSearch}
                            onChange={(e) => { setCatalogSearch(e.target.value); setComboOpen(true); setFormData(prev => ({...prev, internal_test_id: ''})); }}
                            onFocus={() => setComboOpen(true)}
                          />
                          {catalogSearch && (
                            <button type="button" className={retilapStyles.comboClear} onClick={handleComboClear}>✕</button>
                          )}
                        </div>
                        {comboOpen && comboFiltered.length > 0 && (
                          <div className={retilapStyles.comboDropdown}>
                            {comboFiltered.map(t => (
                              <div
                                key={t.id}
                                className={`${retilapStyles.comboOption} ${formData.internal_test_id === t.id ? retilapStyles.comboOptionActive : ''}`}
                                onMouseDown={() => handleComboSelect(t)}
                              >
                                <span className={retilapStyles.comboCode}>{t.code}</span>
                                <span className={retilapStyles.comboName}>{t.name}</span>
                              </div>
                            ))}
                          </div>
                        )}
                        {comboOpen && catalogSearch && comboFiltered.length === 0 && (
                          <div className={retilapStyles.comboDropdown}>
                            <div className={retilapStyles.comboEmpty}>Sin resultados para "{catalogSearch}"</div>
                          </div>
                        )}
                      </div>
                    </div>
                    {selectedCatalogTest && (
                      <div className={`${styles.formGroup} ${styles.fullWidth}`}>
                        <div className={retilapStyles.previewBox}>
                          <span className={retilapStyles.previewIcon}>🔗</span>
                          <div>
                            <p className={retilapStyles.previewTitle}>{selectedCatalogTest.name}</p>
                            <p className={retilapStyles.previewSub}>Código: {selectedCatalogTest.code}</p>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </div>

              </div>

              <div className={styles.formActions}>
                <button type="button" className={styles.cancelButton} onClick={() => setIsModalOpen(false)}>Cancelar</button>
                <button type="submit" className={styles.saveButton}>
                  {formData.id ? 'Guardar Cambios' : 'Registrar Ensayo RETILAP'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
