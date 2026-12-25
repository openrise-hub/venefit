import { useEffect, useState } from 'react';
import { Laptop, LogOut, Moon, Sun, X } from 'lucide-react';
import { logoutTrainer } from '../lib/auth';
import { useT } from '../lib/i18n';
import {
  cycleThemePreference,
  getThemeLabel,
  getThemePreference,
  type ThemePreference
} from '../lib/theme';
import { showToast } from '../lib/toastStore';

const THEME_ICONS: Record<ThemePreference, typeof Laptop> = {
  system: Laptop,
  dark: Moon,
  light: Sun
};

export function ThemeToggleButton({ variant = 'sidebar' }: { variant?: 'sidebar' | 'header' }) {
  const { locale, t } = useT();
  const [themePref, setThemePref] = useState<ThemePreference>(() => getThemePreference());
  const ThemeIcon = THEME_ICONS[themePref];
  const label = getThemeLabel(themePref, locale);

  const className =
    variant === 'header'
      ? 'w-9 h-9 rounded-lg border border-border bg-surface text-muted hover:text-foreground flex items-center justify-center active:scale-95 transition-[background-color,color,transform] duration-150 cursor-pointer'
      : 'w-8 h-8 rounded-lg flex items-center justify-center text-muted hover:text-foreground hover:bg-surface-secondary transition-colors cursor-pointer';

  return (
    <button
      type="button"
      onClick={() => {
        const next = cycleThemePreference(themePref);
        setThemePref(next);
        showToast(`${t('Tema', 'Theme')}: ${getThemeLabel(next, locale)}`, 'info');
      }}
      aria-label={t(`Cambiar tema visual (actual: ${label})`, `Switch visual theme (current: ${label})`)}
      title={`${t('Tema', 'Theme')}: ${label}`}
      className={className}
    >
      <ThemeIcon className="w-4 h-4" aria-hidden="true" />
    </button>
  );
}

export function SignOutButton({
  trainerLabel,
  variant = 'sidebar'
}: {
  trainerLabel: string;
  variant?: 'sidebar' | 'header';
}) {
  const { t } = useT();
  const [confirming, setConfirming] = useState(false);

  useEffect(() => {
    if (!confirming) return undefined;
    const timer = setTimeout(() => setConfirming(false), 4000);
    return () => clearTimeout(timer);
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
          onClick={() => {
            logoutTrainer();
            showToast(t('Sesión cerrada', 'Signed out'), 'info');
          }}
          aria-label={t('Confirmar cerrar sesión', 'Confirm sign out')}
          className="h-6 px-2 rounded bg-rose-500 hover:bg-rose-600 text-white text-[11px] font-bold cursor-pointer"
        >
          {t('Salir', 'Sign out')}
        </button>
        <button
          type="button"
          onClick={() => setConfirming(false)}
          aria-label={t('Cancelar cerrar sesión', 'Cancel sign out')}
          className="w-6 h-6 rounded flex items-center justify-center text-muted hover:text-foreground cursor-pointer"
        >
          <X className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      </div>
    );
  }

  const triggerClass =
    variant === 'header'
      ? 'w-9 h-9 rounded-lg border border-border bg-surface text-muted hover:text-rose-400 flex items-center justify-center active:scale-95 transition-[background-color,color,transform] duration-150 cursor-pointer'
      : 'w-8 h-8 rounded-lg flex items-center justify-center text-muted hover:text-rose-400 hover:bg-surface-secondary transition-colors cursor-pointer shrink-0';

  return (
    <button
      type="button"
      onClick={() => setConfirming(true)}
      title={t('Cerrar sesión', 'Sign out')}
      aria-label={t(`Cerrar sesión de ${trainerLabel}`, `Sign out ${trainerLabel}`)}
      className={triggerClass}
    >
      <LogOut className="w-4 h-4" aria-hidden="true" />
    </button>
  );
}
