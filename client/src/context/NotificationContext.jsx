import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import ToastViewport from '../components/Notifications/ToastViewport';

const NotificationContext = createContext(null);

function getDefaultTitle(type) {
  switch (type) {
    case 'success':
      return 'Success';
    case 'error':
      return 'Error';
    case 'warning':
      return 'Warning';
    default:
      return 'Info';
  }
}

function getDefaultDurationMs(type) {
  switch (type) {
    case 'error':
      return 6000;
    case 'warning':
      return 5000;
    default:
      return 3500;
  }
}

export function NotificationProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const idSeq = useRef(0);

  const dismiss = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const notify = useCallback((toast) => {
    const id = `${Date.now()}_${++idSeq.current}`;
    const type = toast?.type || 'info';

    const next = {
      id,
      type,
      title: toast?.title ?? getDefaultTitle(type),
      message: toast?.message || '',
      durationMs: toast?.durationMs ?? getDefaultDurationMs(type),
    };

    setToasts((prev) => {
      const merged = [...prev, next];
      return merged.length > 5 ? merged.slice(merged.length - 5) : merged;
    });

    if (next.durationMs && next.durationMs > 0) {
      window.setTimeout(() => dismiss(id), next.durationMs);
    }

    return id;
  }, [dismiss]);

  const api = useMemo(() => {
    return {
      notify,
      success: (message, options = {}) => notify({ ...options, type: 'success', message }),
      error: (message, options = {}) => notify({ ...options, type: 'error', message }),
      warning: (message, options = {}) => notify({ ...options, type: 'warning', message }),
      info: (message, options = {}) => notify({ ...options, type: 'info', message }),
      dismiss,
    };
  }, [notify, dismiss]);

  return (
    <NotificationContext.Provider value={api}>
      {children}
      <ToastViewport toasts={toasts} onDismiss={dismiss} />
    </NotificationContext.Provider>
  );
}

export function useNotifications() {
  const context = useContext(NotificationContext);
  if (!context) throw new Error('useNotifications must be used within a NotificationProvider');
  return context;
}
