import { setLocale, useLocale, type Locale } from '../lib/i18n';
import { showToast } from '../lib/toastStore';

interface LanguageSwitchProps {
  variant?: 'workspace' | 'landing' | 'auth';
  notifyOnSwitch?: boolean;
}

const LOCALE_OPTIONS: readonly Locale[] = ['es', 'en'];

const CONTAINER_STYLES: Record<NonNullable<LanguageSwitchProps['variant']>, string> = {
  workspace: 'inline-flex items-center p-0.5 rounded-lg border border-border bg-surface-secondary/60 shrink-0',
  auth: 'inline-flex items-center p-0.5 rounded-lg border border-border bg-surface-secondary/60 shrink-0',
  landing: 'inline-flex items-center p-0.5 rounded-lg border border-[#f2f2ee]/16 bg-[#0c0d10]/65 backdrop-blur-md shrink-0'
};

export default function LanguageSwitch({ variant = 'workspace', notifyOnSwitch = false }: LanguageSwitchProps) {
  const locale = useLocale();
  const isLanding = variant === 'landing';

  const handleSelect = (next: Locale) => {
    if (next === locale) return;
    setLocale(next);
    if (notifyOnSwitch) {
      showToast(next === 'es' ? 'Idioma: Español' : 'Language: English', 'info');
    }
  };

  return (
    <div
      role="group"
      aria-label={locale === 'es' ? 'Cambiar idioma' : 'Switch language'}
      className={CONTAINER_STYLES[variant]}
    >
      {LOCALE_OPTIONS.map((option) => {
        const active = locale === option;
        const activeClass = isLanding
          ? 'bg-[#f2f2ee] text-[#0c0d10]'
          : 'bg-emerald-500 text-slate-950';
        const inactiveClass = isLanding
          ? 'text-[#c8cbc6] hover:text-[#f2f2ee]'
          : 'text-muted hover:text-foreground';
        return (
          <button
            key={option}
            type="button"
            onClick={() => handleSelect(option)}
            aria-pressed={active}
            aria-label={option === 'es' ? 'Español' : 'English'}
            className={`h-7 px-2 rounded-md text-[11px] font-extrabold uppercase tracking-wider transition-colors cursor-pointer ${
              active ? activeClass : inactiveClass
            }`}
          >
            {option}
          </button>
        );
      })}
    </div>
  );
}
