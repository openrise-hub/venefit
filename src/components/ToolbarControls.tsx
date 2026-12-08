import { useEffect, useState } from 'react';
import { Laptop, LogOut, Moon, Sun, X } from 'lucide-react';
import { logoutTrainer } from '../lib/auth';
import {
  cycleThemePreference,
  getThemePreference,
  THEME_LABELS,
  type ThemePreference
} from '../lib/theme';
import { showToast } from '../lib/toastStore';

const THEME_ICONS: Record<ThemePreference, typeof Laptop> = {
  system: Laptop,
  dark: Moon,
  light: Sun
};

export function ThemeToggleButton({ variant = 'sidebar' }: { variant?: 'sidebar' | 'header' }) {
  const [themePref, setThemePref] = useState<ThemePreference>(() => getThemePreference());
  const ThemeIcon = THEME_ICONS[themePref];
  const label = THEME_LABELS[themePref];

  const className =
    variant === 'header'
      ? 'w-9 h-9 rounded-lg border border-border bg-surface text-muted hover:text-foreground flex items-center justify-center active:scale-95 transition-all cursor-pointer'
      : 'w-8 h-8 rounded-lg flex items-center justify-center text-muted hover:text-foreground hover:bg-surface-secondary transition-colors cursor-pointer';

  return (
    <button
      type="button"
      onClick={() => {
        const next = cycleThemePreference(themePref);
        setThemePref(next);
        showToast(`Tema: ${THEME_LABELS[next]}`, 'info');
      }}
      aria-label={`Cambiar tema visual (actual: ${label})`}
      title={`Tema: ${label}`}
      className={className}
    >
      <ThemeIcon className="w-4 h-4" aria-hidden="true" />
    </button>
  );
}

function executeSignOut(): void {
  logoutTrainer();
  showToast('Sesión cerrada', 'info');
}

export function SignOutButton({
  trainerLabel,
  variant = 'sidebar'
}: {
  trainerLabel: string;
  variant?: 'sidebar' | 'header';
}) {
  const [confirming, setConfirming] = useState(false);

  useEffect(() => {
    if (!confirming) return undefined;
    const t = setTimeout(() => setConfirming(false), 4000);
    return () => clearTimeout(t);
  }, [confirming]);

  if (confirming) {
    return (
      <div
        className={`flex items-center gap-1 px-1.5 rounded-lg border border-rose-500/35 bg-rose-500/12 shrink-0 ${
          variant === 'header' ? 'h-9' : 'h-8'
        }`}
      >
        <button
          type="button"
          onClick={executeSignOut}
          aria-label="Confirmar cerrar sesión"
          className="h-6 px-2 rounded bg-rose-500 hover:bg-rose-600 text-white text-[11px] font-bold cursor-pointer"
        >
          Salir
        </button>
        <button
          type="button"
          onClick={() => setConfirming(false)}
          aria-label="Cancelar cerrar sesión"
          className="w-6 h-6 rounded flex items-center justify-center text-muted hover:text-foreground cursor-pointer"
        >
          <X className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      </div>
    );
  }

  const triggerClass =
    variant === 'header'
      ? 'w-9 h-9 rounded-lg border border-border bg-surface text-muted hover:text-rose-400 flex items-center justify-center active:scale-95 transition-all cursor-pointer'
      : 'w-8 h-8 rounded-lg flex items-center justify-center text-muted hover:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer shrink-0';

  return (
    <button
      type="button"
      onClick={() => setConfirming(true)}
      title="Cerrar sesión"
      aria-label={`Cerrar sesión de ${trainerLabel}`}
      className={triggerClass}
    >
      <LogOut className="w-4 h-4" aria-hidden="true" />
    </button>
  );
}
