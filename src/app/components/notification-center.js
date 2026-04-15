'use client';

import { createContext, useCallback, useContext, useMemo, useState } from 'react';

const NotificationContext = createContext(null);

function toneColor(type) {
  if (type === 'success') return '#059669';
  if (type === 'error') return '#dc2626';
  if (type === 'warning') return '#d97706';
  if (type === 'danger') return '#dc2626';
  return '#0ea5e9';
}

export function NotificationProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const [dialog, setDialog] = useState(null);

  const notify = useCallback((message, type = 'info', durationMs = 3600) => {
    const id = `${Date.now()}-${Math.random().toString(16).slice(2)}`;
    setToasts((prev) => [...prev, { id, message, type }]);

    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, durationMs);
  }, []);

  const confirmAction = useCallback((options) => {
    const {
      title = 'Confirmar accion',
      message = 'Estas seguro?',
      confirmText = 'Confirmar',
      cancelText = 'Cancelar',
      type = 'warning'
    } = options || {};

    return new Promise((resolve) => {
      setDialog({ title, message, confirmText, cancelText, type, resolve });
    });
  }, []);

  const closeDialog = useCallback((result) => {
    setDialog((current) => {
      if (current?.resolve) current.resolve(result);
      return null;
    });
  }, []);

  const value = useMemo(() => ({ notify, confirmAction }), [notify, confirmAction]);

  return (
    <NotificationContext.Provider value={value}>
      {children}

      <div style={{ position: 'fixed', right: '1.25rem', bottom: '1.25rem', zIndex: 12000, display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
        {toasts.map((toast) => (
          <div
            key={toast.id}
            style={{
              minWidth: '260px',
              maxWidth: '420px',
              color: '#fff',
              background: toneColor(toast.type),
              borderRadius: '10px',
              padding: '0.8rem 1rem',
              boxShadow: '0 10px 30px rgba(15, 23, 42, 0.26)',
              fontSize: '0.92rem',
              fontWeight: 600
            }}
          >
            {toast.message}
          </div>
        ))}
      </div>

      {dialog && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 13000,
            background: 'rgba(15, 23, 42, 0.5)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '1.5rem'
          }}
        >
          <div
            style={{
              width: '100%',
              maxWidth: '480px',
              borderRadius: '14px',
              background: '#fff',
              borderTop: `6px solid ${toneColor(dialog.type)}`,
              boxShadow: '0 20px 45px rgba(15, 23, 42, 0.25)',
              overflow: 'hidden'
            }}
          >
            <div style={{ padding: '1.2rem 1.2rem 0.35rem', fontSize: '1.08rem', fontWeight: 700, color: '#0f172a' }}>
              {dialog.title}
            </div>
            <div style={{ padding: '0.35rem 1.2rem 1rem', color: '#334155', lineHeight: 1.45 }}>
              {dialog.message}
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.65rem', borderTop: '1px solid #e2e8f0', padding: '0.95rem 1.2rem' }}>
              <button
                type="button"
                onClick={() => closeDialog(false)}
                style={{ border: '1px solid #cbd5e1', background: '#fff', color: '#334155', borderRadius: '8px', padding: '0.55rem 0.95rem', fontWeight: 600, cursor: 'pointer' }}
              >
                {dialog.cancelText}
              </button>
              <button
                type="button"
                onClick={() => closeDialog(true)}
                style={{ border: 'none', background: toneColor(dialog.type), color: '#fff', borderRadius: '8px', padding: '0.55rem 0.95rem', fontWeight: 700, cursor: 'pointer' }}
              >
                {dialog.confirmText}
              </button>
            </div>
          </div>
        </div>
      )}
    </NotificationContext.Provider>
  );
}

export function useNotifier() {
  const ctx = useContext(NotificationContext);
  if (!ctx) {
    throw new Error('useNotifier must be used within NotificationProvider');
  }
  return ctx;
}
