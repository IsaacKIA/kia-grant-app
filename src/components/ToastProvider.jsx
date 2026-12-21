import React, { useState, useEffect } from 'react';
import { CheckCircle2, AlertCircle, AlertTriangle, Info, X } from 'lucide-react';

// Lightweight global pub-sub toast bus so any component or service can notify without native alert()
const listeners = new Set();
let toastCounter = 0;

function emitToast(type, message, title = '') {
  const id = `toast-${++toastCounter}-${Date.now()}`;
  const payload = {
    id,
    type,
    title,
    message: String(message || '').trim() || 'Action completed.'
  };
  listeners.forEach(fn => fn(payload));
  return id;
}

export const toast = {
  success: (message, title = 'Saved') => emitToast('success', message, title),
  error: (message, title = 'Action Needed') => emitToast('error', message, title),
  warning: (message, title = 'Attention') => emitToast('warning', message, title),
  info: (message, title = 'Notice') => emitToast('info', message, title)
};

const STYLES = {
  success: {
    container: 'bg-white border-emerald-200/90 text-slate-900',
    iconWrap: 'bg-emerald-50 text-emerald-700',
    Icon: CheckCircle2
  },
  error: {
    container: 'bg-white border-rose-200/90 text-slate-900',
    iconWrap: 'bg-rose-50 text-rose-700',
    Icon: AlertCircle
  },
  warning: {
    container: 'bg-white border-amber-200/90 text-slate-900',
    iconWrap: 'bg-amber-50 text-amber-700',
    Icon: AlertTriangle
  },
  info: {
    container: 'bg-white border-slate-200 text-slate-900',
    iconWrap: 'bg-slate-100 text-slate-700',
    Icon: Info
  }
};

export default function ToastContainer() {
  const [items, setItems] = useState([]);

  useEffect(() => {
    const onToast = (item) => {
      setItems(prev => [...prev.slice(-4), item]);
      const duration = item.type === 'error' ? 6000 : 4200;
      setTimeout(() => {
        setItems(prev => prev.filter(t => t.id !== item.id));
      }, duration);
    };
    listeners.add(onToast);
    return () => listeners.delete(onToast);
  }, []);

  if (items.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="no-print fixed bottom-5 right-5 z-[100] flex flex-col gap-2.5 max-w-sm w-[calc(100vw-2.5rem)] pointer-events-none"
    >
      {items.map(item => {
        const cfg = STYLES[item.type] || STYLES.info;
        const Icon = cfg.Icon;
        return (
          <div
            key={item.id}
            role="status"
            className={`pointer-events-auto animate-toastEnter flex items-start gap-3 p-3.5 rounded-xl border shadow-lg shadow-slate-900/8 ${cfg.container}`}
          >
            <div className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${cfg.iconWrap}`}>
              <Icon className="w-4 h-4" />
            </div>
            <div className="flex-1 min-w-0 text-xs leading-relaxed">
              {item.title && <p className="font-semibold text-slate-900">{item.title}</p>}
              <p className="text-slate-600 break-words">{item.message}</p>
            </div>
            <button
              type="button"
              onClick={() => setItems(prev => prev.filter(t => t.id !== item.id))}
              className="text-slate-400 hover:text-slate-600 p-0.5 rounded-md transition shrink-0"
              aria-label="Dismiss notification"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
