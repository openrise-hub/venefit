import { Eye, RotateCcw, UserPlus } from 'lucide-react';
import { logoutTrainer } from '../lib/auth';
import { resetDemoDataToPopulated } from '../lib/demoData';
import { useT } from '../lib/i18n';
import { showToast } from '../lib/toastStore';

interface DemoBannerProps {
  onResetData: () => void;
}

function handleCreateAccount() {
  logoutTrainer();
}

export default function DemoBanner({ onResetData }: DemoBannerProps) {
  const { t } = useT();

  const handleResetExamples = () => {
    resetDemoDataToPopulated();
    showToast(t('Datos de ejemplo restaurados', 'Sample data restored'), 'success');
    onResetData();
  };

  return (
    <aside
      aria-label={t('Aviso de vista previa', 'Preview mode notice')}
      className="bg-surface border-b border-border px-3 py-1.5 text-foreground transition-colors"
    >
      <div className="max-w-7xl mx-auto flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div className="flex items-center gap-1 bg-emerald-500/12 border border-emerald-500/30 text-emerald-500 px-2 py-0.5 rounded-md text-[10px] font-black uppercase tracking-wider shrink-0">
            <Eye className="w-3 h-3 shrink-0" aria-hidden="true" />
            <span>{t('Vista previa', 'Preview')}</span>
          </div>
          <span className="text-[11px] text-muted truncate hidden sm:inline">
            {t('Tus cambios solo se guardan en este dispositivo', 'Changes are saved only on this device')}
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={handleResetExamples}
            aria-label={t('Restaurar datos de ejemplo', 'Reset sample data')}
            title={t('Restaurar datos de ejemplo', 'Reset sample data')}
            className="text-[11px] font-bold text-muted hover:text-foreground hover:bg-surface-secondary px-2 py-1 rounded-md flex items-center gap-1 transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" aria-hidden="true" />
            <span>{t('Reiniciar', 'Reset')}</span>
          </button>

          <button
            type="button"
            onClick={handleCreateAccount}
            aria-label={t(
              'Salir de la vista previa para iniciar sesión o crear cuenta',
              'Exit preview to log in or create an account'
            )}
            className="text-[11px] font-bold text-emerald-500 hover:bg-emerald-500/10 px-2.5 py-1 rounded-md flex items-center gap-1 transition-colors cursor-pointer"
          >
            <UserPlus className="w-3 h-3" aria-hidden="true" />
            <span>{t('Crear cuenta', 'Sign up')}</span>
          </button>
        </div>
      </div>
    </aside>
  );
}
