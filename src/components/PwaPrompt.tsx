import { useState, useEffect } from 'react';
import { Download, X } from 'lucide-react';
import { useT } from '../lib/i18n';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export default function PwaPrompt() {
  const { t } = useT();
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [showPrompt, setShowPrompt] = useState(false);

  useEffect(() => {
    if (typeof window !== 'undefined' && sessionStorage.getItem('venefit_pwa_dismissed')) {
      return;
    }

    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
      setShowPrompt(true);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    return () => window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
  }, []);

  const handleDismiss = () => {
    setShowPrompt(false);
    sessionStorage.setItem('venefit_pwa_dismissed', 'true');
  };

  const handleInstall = async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setShowPrompt(false);
      sessionStorage.setItem('venefit_pwa_dismissed', 'true');
    }
    setDeferredPrompt(null);
  };

  if (!showPrompt) return null;

  return (
    <aside
      aria-label={t('Aviso de instalación de la aplicación', 'App installation prompt')}
      className="fixed bottom-[68px] lg:bottom-5 left-3 right-3 sm:right-auto sm:left-4 sm:max-w-sm z-30 bg-surface text-foreground border border-border rounded-xl p-2.5 sm:p-3 flex items-center justify-between gap-2.5 transition-colors"
    >
      <div className="flex items-center gap-2 min-w-0">
        <div className="w-7 h-7 rounded-lg bg-emerald-500/12 border border-emerald-500/30 flex items-center justify-center text-emerald-500 shrink-0">
          <Download className="w-3.5 h-3.5" aria-hidden="true" />
        </div>
        <div className="min-w-0">
          <h4 className="text-xs font-black text-foreground truncate">{t('Instalar Venefit', 'Install Venefit')}</h4>
          <p className="text-[11px] text-muted line-clamp-1">
            {t('Acceso rápido desde tu pantalla de inicio.', 'Quick access from your home screen.')}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-1 shrink-0">
        <button
          type="button"
          onClick={handleInstall}
          aria-label={t('Instalar Venefit', 'Install Venefit')}
          className="bg-emerald-500 hover:bg-emerald-400 text-slate-950 px-2.5 py-1.5 rounded-lg text-[11px] font-black transition-colors cursor-pointer"
        >
          {t('Instalar', 'Install')}
        </button>
        <button
          type="button"
          onClick={handleDismiss}
          aria-label={t('Descartar aviso de instalación', 'Dismiss install prompt')}
          className="text-muted hover:text-foreground p-1 rounded-lg transition-colors cursor-pointer"
        >
          <X className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      </div>
    </aside>
  );
}
