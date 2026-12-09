// Global toast notifications — ToastProvider + useToast + rendered stack.
// Usage: <ToastProvider> around the app tree, then in any component call
// `const toast = useToast(); toast('Gate cleared', 'success');`
import { createContext, useContext, useCallback, useState } from 'react';
import { IconCheckCircle, IconAlertCircle, IconAlertTriangle, IconX } from './Icons';
import { useLanguage } from '../i18n/LanguageProvider';

const ToastContext = createContext(null);
let idSeq = 0;

const STYLE = {
  success: { box: 'border-green/30 bg-white text-green', bar: 'bg-green',  icon: IconCheckCircle },
  error:   { box: 'border-red-300 bg-white text-red-600', bar: 'bg-red-500', icon: IconAlertCircle },
  warn:    { box: 'border-amber-300 bg-white text-amber-700', bar: 'bg-amber-400', icon: IconAlertTriangle },
  info:    { box: 'border-navy/20 bg-white text-navy',     bar: 'bg-navy',  icon: IconAlertCircle },
};

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const { t: translate } = useLanguage();

  const dismiss = useCallback((id) => setToasts((t) => t.filter((x) => x.id !== id)), []);

  const toast = useCallback((message, type = 'info', duration = 3500) => {
    const id = ++idSeq;
    setToasts((t) => [...t, { id, message, type }]);
    if (duration > 0) setTimeout(() => dismiss(id), duration);
  }, [dismiss]);

  return (
    <ToastContext.Provider value={{ toast, dismiss }}>
      {children}
      {/* Fixed stack anchored bottom-right, above everything (z-50). */}
      <div className="fixed bottom-4 right-4 z-50 space-y-2 pointer-events-none">
        {toasts.map((t) => {
          const s = STYLE[t.type] || STYLE.info;
          const Icon = s.icon;
          return (
            <div
              key={t.id}
              role="status"
              className={`pointer-events-auto relative flex items-start gap-3 max-w-sm rounded-xl border-l-4 bg-white px-4 py-3 text-sm font-medium shadow-lg animate-fade-in-up ${s.box}`}
            >
              <span className={`absolute left-0 top-0 bottom-0 w-1 rounded-l-xl ${s.bar}`} />
              <span className="mt-0.5 shrink-0"><Icon size={18} /></span>
              <span className="flex-1 text-slate-700">{t.message}</span>
              <button
                onClick={() => dismiss(t.id)}
                className="opacity-40 hover:opacity-100 text-slate-400 hover:text-slate-700 p-0.5"
                aria-label={translate('a11y.dismiss')}
              >
                <IconX size={14} />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  return ctx?.toast || (() => {});
}