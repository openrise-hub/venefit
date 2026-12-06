import React, { useEffect } from 'react';
import { AlertTriangle, CheckCircle2, XCircle, X } from 'lucide-react';
import { useToast } from '../lib/toastStore';

export default function ToastContainer() {
  const { toast, clearToast } = useToast();

  useEffect(() => {
    if (toast) {
      const timer = setTimeout(() => {
        clearToast();
      }, 4000);
      return () => clearTimeout(timer);
    }
  }, [toast, clearToast]);

  if (!toast) return null;

  const isError = toast.type === 'error';
  const isSuccess = toast.type === 'success';

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed top-3 left-3 right-3 sm:left-auto sm:right-4 z-50 sm:max-w-sm"
    >
      <div
        className={`px-3.5 py-2.5 rounded-xl border flex items-center justify-between gap-2.5 bg-surface text-foreground transition-colors ${
          isError
            ? 'border-rose-500/50'
            : isSuccess
            ? 'border-emerald-500/50'
            : 'border-border'
        }`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          {isError && <XCircle className="w-4 h-4 text-rose-500 shrink-0" aria-hidden="true" />}
          {isSuccess && <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" aria-hidden="true" />}
          {!isError && !isSuccess && <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0" aria-hidden="true" />}
          <p className="text-xs font-semibold leading-snug text-foreground">{toast.message}</p>
        </div>

        <button
          type="button"
          onClick={clearToast}
          aria-label="Cerrar notificación"
          className="text-muted hover:text-foreground p-1 rounded-md hover:bg-surface-secondary transition-colors cursor-pointer shrink-0"
        >
          <X className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
