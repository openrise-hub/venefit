import { useT } from '../../lib/i18n';
import LanguageSwitch from '../LanguageSwitch';
import VenefitLogo from '../VenefitLogo';

interface LandingHeaderProps {
  visibility: number;
  onScrollTop: () => void;
  onLogin: () => void;
  onRegister: () => void;
}

export default function LandingHeader({ visibility, onScrollTop, onLogin, onRegister }: LandingHeaderProps) {
  const { t } = useT();
  const isHidden = visibility < 0.02;
  const translateY = (1 - visibility) * -14;

  return (
    <header
      aria-hidden={isHidden}
      inert={isHidden || undefined}
      style={{
        opacity: visibility,
        transform: `translate3d(0, ${translateY.toFixed(2)}px, 0)`,
        visibility: isHidden ? 'hidden' : 'visible',
        pointerEvents: isHidden ? 'none' : 'auto'
      }}
      className="fixed inset-x-0 top-0 z-[70] flex items-center justify-between px-4 sm:px-8 py-4 sm:py-5 safe-top"
    >
      <button
        type="button"
        onClick={onScrollTop}
        aria-label={t('Volver al inicio de Venefit', 'Back to top of Venefit')}
        className="group inline-flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg bg-[#0c0d10]/55 backdrop-blur-md border border-[#f2f2ee]/10 hover:border-[#f2f2ee]/25 transition-colors cursor-pointer"
      >
        <VenefitLogo className="w-7 h-7 rounded-md shrink-0" label="Venefit" />
        <span className="font-display font-extrabold tracking-[0.06em] uppercase text-sm text-[#f2f2ee]">
          Venefit
        </span>
      </button>

      <nav aria-label={t('Acciones de acceso', 'Account actions')} className="flex items-center gap-2 sm:gap-2.5">
        <LanguageSwitch variant="landing" />
        <button
          type="button"
          onClick={onLogin}
          className="h-10 px-3 sm:px-4 rounded-lg bg-[#0c0d10]/65 hover:bg-[#17191f]/85 backdrop-blur-md border border-[#f2f2ee]/16 text-xs sm:text-sm font-semibold text-[#f2f2ee] transition-colors cursor-pointer"
        >
          {t('Iniciar sesión', 'Log in')}
        </button>
        <button
          type="button"
          onClick={onRegister}
          className="h-10 px-3 sm:px-4 rounded-lg bg-[#10b981] hover:bg-[#34d399] active:scale-[0.98] text-xs sm:text-sm font-extrabold text-[#041510] transition-[background-color,transform] duration-150 cursor-pointer"
        >
          {t('Crear cuenta', 'Sign up')}
        </button>
      </nav>
    </header>
  );
}
