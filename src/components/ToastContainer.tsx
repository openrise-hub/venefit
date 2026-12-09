import { AlertTriangle, CheckCircle2, X, XCircle } from 'lucide-react';
import { useT } from '../lib/i18n';
import { removeToast, type ToastType, useToast } from '../lib/toastStore';

const TOAST_META: Record<ToastType, { borderClass: string; Icon: typeof CheckCircle2; iconClass: string }> = {
  error: { borderClass: 'border-rose-500/50', Icon: XCircle, iconClass: 'w-4 h-4 text-rose-500 shrink-0' },
  success: { borderClass: 'border-emerald-500/50', Icon: CheckCircle2, iconClass: 'w-4 h-4 text-emerald-500 shrink-0' },
  info: { borderClass: 'border-border', Icon: AlertTriangle, iconClass: 'w-4 h-4 text-amber-500 shrink-0' }
};

export default function ToastContainer() {
  const { t } = useT();
  const { toasts } = useToast();
  const visible = toasts.slice(-2);

  if (visible.length === 0) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed top-3 left-3 right-3 sm:left-auto sm:right-4 z-[80] sm:w-80 space-y-2 pointer-events-none"
    >
      {visible.map((toast) => {
        const meta = TOAST_META[toast.type];
        const ToastIcon = meta.Icon;
        return (
          <div
            key={toast.id}
            className={`pointer-events-auto px-3.5 py-2.5 rounded-xl border flex items-center justify-between gap-2.5 bg-surface text-foreground transition-colors ${meta.borderClass}`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <ToastIcon className={meta.iconClass} aria-hidden="true" />
              <p className="text-xs font-semibold leading-snug text-foreground">{toast.message}</p>
            </div>

            <button
              type="button"
              onClick={() => removeToast(toast.id)}
              aria-label={t('Cerrar notificación', 'Dismiss notification')}
              className="text-muted hover:text-foreground p-1 rounded-md hover:bg-surface-secondary transition-colors cursor-pointer shrink-0"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
