'use client';
import { useState, useEffect, useMemo } from 'react';
import styles from './dashboard.module.css';
import { useNotifier } from './components/notification-center';

export default function CatalogDashboard() {
  const { notify } = useNotifier();
  const [tests, setTests] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedProduct, setSelectedProduct] = useState('');
  const [sortOrder, setSortOrder] = useState('recent');
  
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [formData, setFormData] = useState({
    id: '', item_number: '', line: '', group_name: '', base_code: '', code: '',
    general_sector_code: '', specific_sector_code: '', technique_method: '',
    name: '', product_description: '', measurement_range: '', normative_document: '',
    general_sector_desc: '', specific_sector_desc: '', base_price: '',
    duration: '', special_notes: '', observations: '',
    is_accredited: false, is_destructive: false
  });

  const fetchTests = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/tests');
      const json = await res.json();
      if(json.success) setTests(json.data);
    } catch(err) {
      console.error(err);
    }
    setLoading(false);
  };

  const fetchProducts = async () => {
    try {
      const res = await fetch('/api/products');
      const json = await res.json();
      if(json.success) setProducts(json.data);
    } catch(err) {
      console.error("Error fetching products:", err);
    }
  };

  useEffect(() => {
    fetchTests();
    fetchProducts();
  }, []);

  const handleOpenModal = (testToEdit = null) => {
    if(testToEdit) {
      setFormData({
        ...testToEdit,
        item_number: testToEdit.item_number || '',
        line: testToEdit.line || '',
        group_name: testToEdit.group_name || '',
        base_code: testToEdit.base_code || '',
        general_sector_code: testToEdit.general_sector_code || '',
        specific_sector_code: testToEdit.specific_sector_code || '',
        technique_method: testToEdit.technique_method || '',
        product_description: testToEdit.product_description || '',
        measurement_range: testToEdit.measurement_range || '',
        normative_document: testToEdit.normative_document || '',
        general_sector_desc: testToEdit.general_sector_desc || '',
        specific_sector_desc: testToEdit.specific_sector_desc || '',
        base_price: testToEdit.base_price || '',
        duration: testToEdit.duration || '',
        special_notes: testToEdit.special_notes || '',
        observations: testToEdit.observations || '',
        is_accredited: testToEdit.is_accredited === 1,
        is_destructive: testToEdit.is_destructive === 1
      });
    } else {
      setFormData({
        id: '', item_number: '', line: '', group_name: '', base_code: '', code: '',
        general_sector_code: '', specific_sector_code: '', technique_method: '',
        name: '', product_description: '', measurement_range: '', normative_document: '',
        general_sector_desc: '', specific_sector_desc: '', base_price: '',
        duration: '', special_notes: '', observations: '',
        is_accredited: false, is_destructive: false
      });
    }
    setIsModalOpen(true);
  };

  const handleCloseModal = () => setIsModalOpen(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      const payload = { ...formData };
      const res = await fetch('/api/tests', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if(data.success) {
        setIsModalOpen(false);
        fetchTests();
      } else {
        notify('Error: ' + data.error, 'error');
      }
    } catch (err) {
      notify('Error saving test: ' + err.message, 'error');
    }
  };

  const handleChange = (e) => {
    const {name, value, type, checked} = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value
    }));
  };

  const formatCurrency = (amount) => {
    const num = Number(amount);
    if(isNaN(num)) return '$ 0,00';
    return new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP' }).format(num);
  };

  const filteredTests = useMemo(() => {
    let result = tests;

    if (selectedProduct) {
      const product = products.find(p => p.id.toString() === selectedProduct);
      if (product) {
        result = result.filter(t => product.testIds.includes(t.id));
      }
    }

    if (searchTerm) {
      const lower = searchTerm.toLowerCase();
      result = result.filter(t => 
        (t.name || '').toLowerCase().includes(lower) || 
        (t.code || '').toLowerCase().includes(lower) ||
        (t.general_sector_desc || '').toLowerCase().includes(lower)
      );
    }

    if (sortOrder === 'price_desc') {
      result = [...result].sort((a, b) => Number(b.base_price || 0) - Number(a.base_price || 0));
    } else if (sortOrder === 'price_asc') {
      result = [...result].sort((a, b) => Number(a.base_price || 0) - Number(b.base_price || 0));
    }

    return result;
  }, [tests, searchTerm, selectedProduct, sortOrder, products]);

  return (
    <div className={styles.container}>
      {/* HEADER SECTION */}
      <div className={styles.topBar}>
        <div className={styles.topRow}>
          <div className={styles.titles}>
            <h1>Catálogo de Ensayos LUMINOTEST</h1>
            <p>Consulta, busca y edita los parámetros de las pruebas del laboratorio.</p>
          </div>
          <button className={styles.addButton} onClick={() => handleOpenModal()}>
            <svg width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24"><path d="M12 5v14"></path><path d="M5 12h14"></path></svg>
            <span>Nuevo Ensayo</span>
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
              placeholder="Buscar por nombre o código de ensayo..." 
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
          
          <select 
            className={styles.dropdownFilter} 
            value={selectedProduct} 
            onChange={(e) => setSelectedProduct(e.target.value)}
          >
            <option value="">Todos los productos</option>
            {products.map(p => (
              <option key={p.id} value={p.id}>{p.name} ({p.testIds?.length || 0})</option>
            ))}
          </select>

          <select 
            className={styles.dropdownFilter} 
            value={sortOrder} 
            onChange={(e) => setSortOrder(e.target.value)}
          >
            <option value="recent">Más recientes</option>
            <option value="price_desc">Precio: Mayor a Menor</option>
            <option value="price_asc">Precio: Menor a Mayor</option>
          </select>
        </div>
      </div>

      {/* LIST SECTION */}
      <div className={styles.listContainer}>
        {loading ? (
          <div className={styles.emptyState}>Sincronizando con DigitalOcean...</div>
        ) : filteredTests.length === 0 ? (
          <div className={styles.emptyState}>
            {searchTerm ? 'No se encontraron resultados para tu búsqueda.' : 'No hay ensayos registrados aún.'}
          </div>
        ) : (
          filteredTests.map((t) => (
            <div key={t.id} className={styles.testCard}>
              <div className={styles.cardLeft}>
                <h3 className={styles.testName}>{t.name}</h3>
                <div className={styles.testMeta}>
                  <span className={`${styles.badge} ${styles.badgeCode}`}>
                    <svg width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24"><path d="M4 7V4h16v3M9 20h6M12 4v16"></path></svg>
                    {t.code || 'NO DISPONIBLE'}
                  </span>
                  <span className={styles.badge}>
                    <svg width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"></path><polyline points="3.29 7 12 12 20.71 7"></polyline><line x1="12" y1="22" x2="12" y2="12"></line></svg>
                    {t.general_sector_desc || 'S/ Categoría'}
                  </span>
                  {t.technique_method && (
                    <span className={styles.badge}>
                      <svg width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 16 14"></polyline></svg>
                      {t.technique_method}
                    </span>
                  )}
                  {t.is_accredited === 1 && (
                     <span className={`${styles.badge} ${styles.badgeAccredited}`}>
                       <svg width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path><polyline points="22 4 12 14.01 9 11.01"></polyline></svg>
                       Acreditado
                     </span>
                  )}
                </div>
              </div>
              <div className={styles.cardRight}>
                <div className={styles.priceBlock}>
                  <span className={styles.priceLabel}>Precio Actual</span>
                  <p className={styles.price}>{formatCurrency(t.base_price)}</p>
                </div>
                <button className={styles.editBtn} onClick={() => handleOpenModal(t)}>
                  <svg width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg>
                  <span>Ver detalles</span>
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {/* THE TRAY MODAL */}
      {isModalOpen && (
        <div className={styles.modalOverlay}>
          <div className={styles.modalContent}>
            <div className={styles.modalHeader}>
              <h2>{formData.id ? 'Detalles del Ensayo' : 'Añadir Nuevo Ensayo'}</h2>
              <button type="button" className={styles.closeButton} onClick={handleCloseModal}>✕</button>
            </div>
            
            <form onSubmit={handleSubmit} style={{display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden'}}>
              <div className={styles.modalBody}>
                
                <div className={styles.formSection}>
                  <h3 className={styles.sectionTitle}>
                    <svg width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line><polyline points="10 9 9 9 8 9"></polyline></svg>
                    1. Información Principal
                  </h3>
                  <div className={styles.formGrid}>
                    <div className={styles.formGroup}>
                      <label>CÓDIGO DE ENSAYO *</label>
                      <input type="text" name="code" value={formData.code} onChange={handleChange} required placeholder="Ej: ACR L24C29..." />
                    </div>
                    <div className={styles.formGroup}>
                      <label>Código Base</label>
                      <input type="text" name="base_code" value={formData.base_code} onChange={handleChange} />
                    </div>
                    <div className={`${styles.formGroup} ${styles.fullWidth}`}>
                      <label>NOMBRE DEL ENSAYO *</label>
                      <input type="text" name="name" value={formData.name} onChange={handleChange} required />
                    </div>
                    <div className={`${styles.formGroup} ${styles.fullWidth}`}>
                      <label>Detalle de la Sustancia o Material</label>
                      <textarea name="product_description" value={formData.product_description} onChange={handleChange} />
                    </div>
                  </div>
                </div>

                <div className={styles.formSection}>
                  <h3 className={styles.sectionTitle}>
                    <svg width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24"><rect x="3" y="3" width="7" height="7"></rect><rect x="14" y="3" width="7" height="7"></rect><rect x="14" y="14" width="7" height="7"></rect><rect x="3" y="14" width="7" height="7"></rect></svg>
                    2. Categorización Operativa
                  </h3>
                  <div className={styles.formGrid}>
                    <div className={styles.formGroup}>
                      <label>Sector General</label>
                      <input type="text" name="general_sector_desc" value={formData.general_sector_desc} onChange={handleChange} />
                    </div>
                    <div className={styles.formGroup}>
                      <label>Sector Específico</label>
                      <input type="text" name="specific_sector_desc" value={formData.specific_sector_desc} onChange={handleChange} />
                    </div>
                    <div className={styles.formGroup}>
                      <label>Cod. Sector Gral.</label>
                      <input type="text" name="general_sector_code" value={formData.general_sector_code} onChange={handleChange} />
                    </div>
                    <div className={styles.formGroup}>
                      <label>Cod. Sector Específico</label>
                      <input type="text" name="specific_sector_code" value={formData.specific_sector_code} onChange={handleChange} />
                    </div>
                    <div className={styles.formGroup}>
                      <label>Item #</label>
                      <input type="number" name="item_number" value={formData.item_number} onChange={handleChange} />
                    </div>
                    <div className={styles.formGroup}>
                      <label>Línea y Grupo</label>
                      <div style={{display: 'flex', gap: '0.5rem'}}>
                        <input type="text" name="line" placeholder="Línea" value={formData.line} onChange={handleChange} style={{width: '50%'}} />
                        <input type="text" name="group_name" placeholder="Grupo" value={formData.group_name} onChange={handleChange} style={{width: '50%'}} />
                      </div>
                    </div>
                  </div>
                </div>

                <div className={styles.formSection}>
                  <h3 className={styles.sectionTitle}>
                    <svg width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"></circle><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33h.09a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"></path></svg>
                    3. Parámetros Técnicos
                  </h3>
                  <div className={styles.formGrid}>
                    <div className={styles.formGroup}>
                      <label>Técnica o Método</label>
                      <input type="text" name="technique_method" value={formData.technique_method} onChange={handleChange} />
                    </div>
                    <div className={styles.formGroup}>
                      <label>Documento Normativo</label>
                      <input type="text" name="normative_document" value={formData.normative_document} onChange={handleChange} />
                    </div>
                    <div className={styles.formGroup}>
                      <label>Rango Analítico</label>
                      <input type="text" name="measurement_range" value={formData.measurement_range} onChange={handleChange} />
                    </div>
                    <div className={styles.formGroup}>
                      <label>Duración Aprox.</label>
                      <input type="text" name="duration" value={formData.duration} onChange={handleChange} />
                    </div>
                    <label className={styles.toggleGroup}>
                      <div className={styles.toggleText}>
                        <span className={styles.toggleTitle}>Ensayo Acreditado oficialmente</span>
                        <span className={styles.toggleDesc}>{formData.is_accredited ? 'Sí, incluye sello de acreditación' : 'No requiere acreditación'}</span>
                      </div>
                      <div className={styles.switchWrapper}>
                        <input type="checkbox" name="is_accredited" checked={formData.is_accredited} onChange={handleChange} className={styles.switchInput} />
                        <span className={styles.switchSlider}></span>
                      </div>
                    </label>

                    <label className={styles.toggleGroup}>
                      <div className={styles.toggleText}>
                        <span className={styles.toggleTitle}>El ensayo es Destructivo</span>
                        <span className={styles.toggleDesc}>{formData.is_destructive ? 'Sí, destruye la muestra' : 'Prueba no destructiva'}</span>
                      </div>
                      <div className={styles.switchWrapper}>
                        <input type="checkbox" name="is_destructive" checked={formData.is_destructive} onChange={handleChange} className={styles.switchInput} />
                        <span className={styles.switchSlider}></span>
                      </div>
                    </label>
                  </div>
                </div>

                <div className={styles.formSection}>
                  <h3 className={styles.sectionTitle}>
                    <svg width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24"><line x1="12" y1="1" x2="12" y2="23"></line><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"></path></svg>
                    4. Facturación & Logs
                  </h3>
                  <div className={styles.formGrid}>
                    <div className={`${styles.formGroup} ${styles.fullWidth}`}>
                      <label>Precio Actual del Ensayo</label>
                      <input type="number" step="0.01" name="price_2025" value={formData.price_2025} onChange={handleChange} placeholder="Ej: 740000" />
                    </div>
                    <div className={`${styles.formGroup} ${styles.fullWidth}`}>
                      <label>Observaciones de Operación</label>
                      <textarea name="observations" value={formData.observations} onChange={handleChange} />
                    </div>
                    <div className={`${styles.formGroup} ${styles.fullWidth}`}>
                      <label>Condiciones Logísticas / Notas</label>
                      <textarea name="special_notes" value={formData.special_notes} onChange={handleChange} />
                    </div>
                  </div>
                </div>

              </div>
              
              <div className={styles.formActions}>
                <button type="button" className={styles.cancelButton} onClick={handleCloseModal}>Cancelar</button>
                <button type="submit" className={styles.saveButton}>
                  {formData.id ? 'Guardar Cambios' : 'Registrar Nuevo Ensayo'}
                </button>
              </div>
            </form>

          </div>
        </div>
      )}
    </div>
  );
}
