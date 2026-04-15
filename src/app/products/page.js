'use client';
import { useState, useEffect, useMemo } from 'react';
import styles from '../dashboard.module.css';
import { useNotifier } from '../components/notification-center';

export default function ProductsCatalog() {
  const { confirmAction } = useNotifier();
  const [products, setProducts] = useState([]);
  const [allTests, setAllTests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [titleFilter, setTitleFilter] = useState('all');
  const [testCountSort, setTestCountSort] = useState('none');
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [productTests, setProductTests] = useState([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isTestsModalOpen, setIsTestsModalOpen] = useState(false);
  const [testSearchTerm, setTestSearchTerm] = useState('');

  const [toast, setToast] = useState({ message: '', type: 'success', visible: false });

  const showToast = (message, type = 'success') => {
    setToast({ message, type, visible: true });
    setTimeout(() => setToast(prev => ({ ...prev, visible: false })), 3500);
  };

  const [formData, setFormData] = useState({
    id: '',
    name: '',
    numeral: '',
    titulo: '',
    is_retilap: false,
    is_retie: false,
    is_active: true
  });

  const fetchProducts = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/products-management');
      const json = await res.json();
      if (json.success) setProducts(json.data);
    } catch (err) {
      console.error('Error fetching products:', err);
    }
    setLoading(false);
  };

  const fetchAllTests = async () => {
    try {
      const res = await fetch('/api/tests-list');
      const json = await res.json();
      if (json.success) setAllTests(json.data);
    } catch (err) {
      console.error('Error fetching tests:', err);
    }
  };

  const fetchProductTests = async (productId) => {
    try {
      const res = await fetch(`/api/products-management?productId=${productId}`);
      const json = await res.json();
      if (json.success) setProductTests(json.data);
    } catch (err) {
      console.error('Error fetching product tests:', err);
    }
  };

  useEffect(() => {
    fetchProducts();
    fetchAllTests();
  }, []);

  useEffect(() => {
    if (selectedProduct) {
      fetchProductTests(selectedProduct.id);
    }
  }, [selectedProduct]);

  const handleOpenModal = (product = null) => {
    if (product) {
      setFormData({
        id: product.id,
        name: product.name,
        numeral: product.numeral || '',
        titulo: product.titulo || '',
        is_retilap: product.is_retilap === 1,
        is_retie: product.is_retie === 1,
        is_active: product.is_active === 1
      });
    } else {
      setFormData({
        id: '',
        name: '',
        numeral: '',
        titulo: '',
        is_retilap: false,
        is_retie: false,
        is_active: true
      });
    }
    setIsModalOpen(true);
  };

  const handleCloseModal = () => setIsModalOpen(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      const payload = {
        action: formData.id ? 'update-product' : 'create-product',
        ...formData
      };
      const res = await fetch('/api/products-management', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (data.success) {
        setIsModalOpen(false);
        fetchProducts();
        showToast(formData.id ? 'Producto actualizado correctamente' : 'Producto creado correctamente');
      } else {
        showToast('Error: ' + data.error, 'error');
      }
    } catch (err) {
      showToast('Error al guardar el producto: ' + err.message, 'error');
    }
  };

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value
    }));
  };

  const handleOpenTestsModal = (product) => {
    setSelectedProduct(product);
    setTestSearchTerm('');
    setIsTestsModalOpen(true);
  };

  const handleCloseTestsModal = () => setIsTestsModalOpen(false);

  const handleAddTest = async (testId) => {
    try {
      const res = await fetch('/api/products-management', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'link-test',
          product_id: selectedProduct.id,
          test_id: testId
        })
      });
      const data = await res.json();
      if (data.success) {
        fetchProductTests(selectedProduct.id);
        setTestSearchTerm('');
        showToast('Ensayo agregado correctamente');
      } else {
        showToast('Error: ' + data.error, 'error');
      }
    } catch (err) {
      showToast('Error al agregar ensayo: ' + err.message, 'error');
    }
  };

  const handleRemoveTest = async (testId) => {
    const approved = await confirmAction({
      title: 'Remover ensayo',
      message: '¿Estás seguro de que deseas remover este ensayo del producto?',
      confirmText: 'Remover',
      cancelText: 'Cancelar',
      type: 'warning'
    });
    if (!approved) return;
    try {
      const res = await fetch('/api/products-management', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'unlink-test',
          product_id: selectedProduct.id,
          test_id: testId
        })
      });
      const data = await res.json();
      if (data.success) {
        fetchProductTests(selectedProduct.id);
        showToast('Ensayo removido correctamente');
      } else {
        showToast('Error: ' + data.error, 'error');
      }
    } catch (err) {
      showToast('Error al remover ensayo: ' + err.message, 'error');
    }
  };

  const titleOptions = useMemo(() => {
    const uniqueTitles = new Set(
      products
        .map((p) => (p.titulo || '').trim())
        .filter((title) => title.length > 0)
    );
    return Array.from(uniqueTitles).sort((a, b) => a.localeCompare(b, 'es'));
  }, [products]);

  const filteredProducts = useMemo(() => {
    let result = products;

    if (searchTerm) {
      const lower = searchTerm.toLowerCase();
      result = result.filter((p) =>
        (p.name || '').toLowerCase().includes(lower) ||
        (p.titulo || '').toLowerCase().includes(lower)
      );
    }

    if (titleFilter !== 'all') {
      result = result.filter((p) => (p.titulo || '') === titleFilter);
    }

    if (testCountSort === 'asc') {
      result = [...result].sort((a, b) => Number(a.testCount || 0) - Number(b.testCount || 0));
    } else if (testCountSort === 'desc') {
      result = [...result].sort((a, b) => Number(b.testCount || 0) - Number(a.testCount || 0));
    }

    return result;
  }, [products, searchTerm, titleFilter, testCountSort]);

  const availableTests = useMemo(() => {
    const linkedIds = new Set(productTests.map(t => t.id));
    let result = allTests.filter(t => !linkedIds.has(t.id));
    if (testSearchTerm) {
      const lower = testSearchTerm.toLowerCase();
      result = result.filter(t =>
        (t.code || '').toLowerCase().includes(lower) ||
        (t.name || '').toLowerCase().includes(lower)
      );
    }
    return result;
  }, [allTests, productTests, testSearchTerm]);

  return (
    <div className={styles.container}>
      {/* HEADER SECTION */}
      <div className={styles.topBar}>
        <div className={styles.topRow}>
          <div className={styles.titles}>
            <h1>Catálogo de Productos</h1>
            <p>Administra los productos y sus ensayos asociados.</p>
          </div>
          <button className={styles.addButton} onClick={() => handleOpenModal()}>
            <svg width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24"><path d="M12 5v14"></path><path d="M5 12h14"></path></svg>
            <span>Nuevo Producto</span>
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
              placeholder="Buscar por nombre o título..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>

          <select
            className={styles.dropdownFilter}
            value={titleFilter}
            onChange={(e) => setTitleFilter(e.target.value)}
          >
            <option value="all">Todos los títulos</option>
            {titleOptions.map((title) => (
              <option key={title} value={title}>{title}</option>
            ))}
          </select>

          <select
            className={styles.dropdownFilter}
            value={testCountSort}
            onChange={(e) => setTestCountSort(e.target.value)}
          >
            <option value="none">Cantidad: sin ordenar</option>
            <option value="asc">Cantidad: menor a mayor</option>
            <option value="desc">Cantidad: mayor a menor</option>
          </select>
        </div>
      </div>

      {/* LIST SECTION */}
      <div className={styles.listContainer}>
        {loading ? (
          <div className={styles.emptyState}>Cargando productos...</div>
        ) : filteredProducts.length === 0 ? (
          <div className={styles.emptyState}>
            {searchTerm ? 'No se encontraron productos.' : 'No hay productos registrados aún.'}
          </div>
        ) : (
          filteredProducts.map((p) => (
            <div key={p.id} className={styles.testCard}>
              <div className={styles.cardLeft}>
                <h3 className={styles.testName}>{p.name}</h3>
                <div className={styles.testMeta}>
                  {p.titulo && (
                    <span className={styles.badge}>
                      <svg width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"></path><polyline points="3.29 7 12 12 20.71 7"></polyline><line x1="12" y1="22" x2="12" y2="12"></line></svg>
                      {p.titulo}
                    </span>
                  )}
                  {p.is_retilap === 1 && (
                    <span className={`${styles.badge} ${styles.badgeAccredited}`}>
                      <svg width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path><polyline points="22 4 12 14.01 9 11.01"></polyline></svg>
                      Requiere RETILAP
                    </span>
                  )}
                  {p.is_retie === 1 && (
                    <span className={`${styles.badge} ${styles.badgeAccredited}`}>
                      <svg width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path><polyline points="22 4 12 14.01 9 11.01"></polyline></svg>
                      Requiere RETIE
                    </span>
                  )}
                  {p.is_active === 0 && (
                    <span className={styles.badge} style={{ opacity: 0.5 }}>
                      <svg width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"></circle><line x1="4.93" y1="4.93" x2="19.07" y2="19.07"></line></svg>
                      Inactivo
                    </span>
                  )}
                </div>
              </div>
              <div className={styles.cardRight}>
                <div className={styles.priceBlock}>
                  <span className={styles.priceLabel}>Ensayos Asociados</span>
                  <p className={styles.price} style={{ fontSize: '1.8rem' }}>
                    {p.testCount || 0}
                  </p>
                </div>
                <button className={styles.editBtn} onClick={() => handleOpenModal(p)}>
                  <svg width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg>
                  <span>Editar</span>
                </button>
                <button 
                  className={styles.editBtn} 
                  onClick={() => handleOpenTestsModal(p)}
                  style={{ marginLeft: '0.5rem' }}
                >
                  <svg width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24"><circle cx="12" cy="12" r="1"></circle><circle cx="19" cy="12" r="1"></circle><circle cx="5" cy="12" r="1"></circle></svg>
                  <span>Ensayos</span>
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {/* PRODUCT MODAL */}
      {isModalOpen && (
        <div className={styles.modalOverlay}>
          <div className={styles.modalContent}>
            <div className={styles.modalHeader}>
              <h2>{formData.id ? 'Editar Producto' : 'Nuevo Producto'}</h2>
              <button type="button" className={styles.closeButton} onClick={handleCloseModal}>✕</button>
            </div>

            <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden' }}>
              <div className={styles.modalBody}>
                <div className={styles.formSection}>
                  <h3 className={styles.sectionTitle}>
                    <svg width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line><polyline points="10 9 9 9 8 9"></polyline></svg>
                    Información General del Producto
                  </h3>
                  <div className={styles.formGrid}>
                    <div className={`${styles.formGroup} ${styles.fullWidth}`}>
                      <label>Nombre del Producto *</label>
                      <input type="text" name="name" value={formData.name} onChange={handleChange} required placeholder="Ej: Bombillas de estado sólido" />
                    </div>
                    <div className={`${styles.formGroup} ${styles.fullWidth}`}>
                      <label>Numeral de Regulación</label>
                      <input type="text" name="numeral" value={formData.numeral} onChange={handleChange} placeholder="Ej: 2.3.3.2. Ensayos mínimos..." />
                    </div>
                    <div className={`${styles.formGroup} ${styles.fullWidth}`}>
                      <label>Título</label>
                      <input type="text" name="titulo" value={formData.titulo} onChange={handleChange} placeholder="Ej: Título 3 - Fuentes Luminosas" />
                    </div>
                  </div>
                </div>

                <div className={styles.formSection}>
                  <h3 className={styles.sectionTitle}>
                    <svg width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"></circle><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33h.09a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"></path></svg>
                    Configuración
                  </h3>
                  <div className={styles.formGrid}>
                    <label className={styles.toggleGroup}>
                      <div className={styles.toggleText}>
                        <span className={styles.toggleTitle}>Requiere RETILAP</span>
                        <span className={styles.toggleDesc}>{formData.is_retilap ? 'Sí, producto requiere ensayos RETILAP' : 'No requiere RETILAP'}</span>
                      </div>
                      <div className={styles.switchWrapper}>
                        <input type="checkbox" name="is_retilap" checked={formData.is_retilap} onChange={handleChange} className={styles.switchInput} />
                        <span className={styles.switchSlider}></span>
                      </div>
                    </label>

                    <label className={styles.toggleGroup}>
                      <div className={styles.toggleText}>
                        <span className={styles.toggleTitle}>Requiere RETIE</span>
                        <span className={styles.toggleDesc}>{formData.is_retie ? 'Sí, producto requiere ensayos RETIE' : 'No requiere RETIE'}</span>
                      </div>
                      <div className={styles.switchWrapper}>
                        <input type="checkbox" name="is_retie" checked={formData.is_retie} onChange={handleChange} className={styles.switchInput} />
                        <span className={styles.switchSlider}></span>
                      </div>
                    </label>

                    <label className={styles.toggleGroup}>
                      <div className={styles.toggleText}>
                        <span className={styles.toggleTitle}>Activo</span>
                        <span className={styles.toggleDesc}>{formData.is_active ? 'Sí, producto activo' : 'No, producto inactivo'}</span>
                      </div>
                      <div className={styles.switchWrapper}>
                        <input type="checkbox" name="is_active" checked={formData.is_active} onChange={handleChange} className={styles.switchInput} />
                        <span className={styles.switchSlider}></span>
                      </div>
                    </label>
                  </div>
                </div>
              </div>

              <div className={styles.formActions}>
                <button type="button" className={styles.cancelButton} onClick={handleCloseModal}>Cancelar</button>
                <button type="submit" className={styles.saveButton}>
                  {formData.id ? 'Guardar Cambios' : 'Registrar Producto'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* TESTS MODAL */}
      {isTestsModalOpen && selectedProduct && (
        <div className={styles.modalOverlay}>
          <div className={styles.modalContent} style={{ display: 'flex', flexDirection: 'column' }}>
            <div className={styles.modalHeader}>
              <h2>Ensayos de "{selectedProduct.name}"</h2>
              <button type="button" className={styles.closeButton} onClick={handleCloseTestsModal}>✕</button>
            </div>

            <div className={styles.modalBody} style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
              {/* ASSOCIATED TESTS */}
              <div>
                <h3 className={styles.sectionTitle}>
                  <svg width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24"><polyline points="9 11 12 14 22 4"></polyline><path d="M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0z"></path></svg>
                  Ensayos Asociados ({productTests.length})
                </h3>
                <div style={{ maxHeight: '200px', overflow: 'auto', border: '1px solid #e0e0e0', borderRadius: '8px', padding: '0.5rem' }}>
                  {productTests.length === 0 ? (
                    <p style={{ padding: '1rem', textAlign: 'center', color: '#999' }}>No hay ensayos asociados</p>
                  ) : (
                    productTests.map((test) => (
                      <div
                        key={test.id}
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          padding: '0.75rem',
                          borderBottom: '1px solid #f0f0f0',
                          fontSize: '0.9rem'
                        }}
                      >
                        <div>
                          <div style={{ fontWeight: 500 }}>{test.code}</div>
                          <div style={{ color: '#666', fontSize: '0.85rem' }}>{test.name}</div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleRemoveTest(test.id)}
                          style={{
                            background: '#ff4444',
                            color: 'white',
                            border: 'none',
                            padding: '0.4rem 0.8rem',
                            borderRadius: '4px',
                            cursor: 'pointer',
                            fontSize: '0.85rem'
                          }}
                        >
                          Remover
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* SEARCH AND ADD TESTS */}
              <div>
                <h3 className={styles.sectionTitle}>
                  <svg width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24"><circle cx="11" cy="11" r="8"></circle><path d="m21 21-4.3-4.3"></path></svg>
                  Agregar Ensayos ({availableTests.length} disponibles)
                </h3>
                <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1rem' }}>
                  <input
                    type="text"
                    placeholder="Buscar por código o nombre..."
                    value={testSearchTerm}
                    onChange={(e) => setTestSearchTerm(e.target.value)}
                    style={{
                      flex: 1,
                      padding: '0.75rem',
                      border: '1px solid #ddd',
                      borderRadius: '6px',
                      fontSize: '0.9rem'
                    }}
                  />
                </div>
                <div style={{ maxHeight: '250px', overflow: 'auto', border: '1px solid #e0e0e0', borderRadius: '8px', padding: '0.5rem' }}>
                  {availableTests.length === 0 ? (
                    <p style={{ padding: '1rem', textAlign: 'center', color: '#999' }}>
                      {testSearchTerm ? 'No hay ensayos disponibles con ese criterio' : 'Todos los ensayos están asociados'}
                    </p>
                  ) : (
                    availableTests.map((test) => (
                      <div
                        key={test.id}
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          padding: '0.75rem',
                          borderBottom: '1px solid #f0f0f0',
                          fontSize: '0.9rem'
                        }}
                      >
                        <div>
                          <div style={{ fontWeight: 500 }}>{test.code}</div>
                          <div style={{ color: '#666', fontSize: '0.85rem' }}>{test.name}</div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleAddTest(test.id)}
                          style={{
                            background: '#4CAF50',
                            color: 'white',
                            border: 'none',
                            padding: '0.4rem 0.8rem',
                            borderRadius: '4px',
                            cursor: 'pointer',
                            fontSize: '0.85rem'
                          }}
                        >
                          Agregar
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>

            <div className={styles.formActions}>
              <button type="button" className={styles.cancelButton} onClick={handleCloseTestsModal}>Cerrar</button>
            </div>
          </div>
        </div>
      )}

      {toast.visible && (
        <div className={`${styles.toast} ${toast.type === 'error' ? styles.toastError : styles.toastSuccess}`}>
          {toast.type === 'success' ? (
            <svg width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>
          ) : (
            <svg width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
          )}
          {toast.message}
        </div>
      )}
    </div>
  );
}
