import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import Toast from '../components/Toast.jsx';

const TOAST_DURATION_MS = 3500;
const MAX_VISIBLE_TOASTS = 4;

const ToastContext = createContext(null);

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const timersRef = useRef(new Map());
  const nextIdRef = useRef(1);

  const dismissToast = useCallback((id) => {
    const timer = timersRef.current.get(id);
    if (timer) {
      window.clearTimeout(timer);
      timersRef.current.delete(id);
    }
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const showToast = useCallback(
    ({ message, variant = 'success', actionLabel, actionTo } = {}) => {
      if (!message) return null;
      const id = `${Date.now()}-${nextIdRef.current++}`;
      const entry = { id, message, variant, type: variant, actionLabel, actionTo };

      setToasts((prev) => {
        const combined = [...prev, entry];
        if (combined.length > MAX_VISIBLE_TOASTS) {
          const evicted = combined.slice(0, combined.length - MAX_VISIBLE_TOASTS);
          evicted.forEach((item) => {
            const oldTimer = timersRef.current.get(item.id);
            if (oldTimer) {
              window.clearTimeout(oldTimer);
              timersRef.current.delete(item.id);
            }
          });
          return combined.slice(-MAX_VISIBLE_TOASTS);
        }
        return combined;
      });

      const timer = window.setTimeout(() => {
        timersRef.current.delete(id);
        setToasts((prev) => prev.filter((item) => item.id !== id));
      }, TOAST_DURATION_MS);

      timersRef.current.set(id, timer);
      return id;
    },
    [],
  );

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      timers.forEach((timer) => window.clearTimeout(timer));
      timers.clear();
    };
  }, []);

  const value = useMemo(
    () => ({ showToast, dismissToast }),
    [showToast, dismissToast],
  );

  return (
    <ToastContext.Provider value={value}>
      {children}
      <Toast toasts={toasts} onDismiss={dismissToast} />
    </ToastContext.Provider>
  );
}

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error('useToast must be used within a ToastProvider');
  }
  return context;
}
