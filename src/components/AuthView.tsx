import type React from 'react';
import { useState } from 'react';
import { Button } from '@heroui/react';
import { ArrowLeft, Eye, EyeOff, LogIn, RefreshCw, UserPlus } from 'lucide-react';
import { enablePreviewSession, loginTrainer, registerTrainer } from '../lib/auth';
import { useT, type Locale } from '../lib/i18n';
import { showToast } from '../lib/toastStore';
import LanguageSwitch from './LanguageSwitch';
import VenefitLogo from './VenefitLogo';

type AuthMode = 'login' | 'register';

interface AuthCopy {
  title: string;
  subtitle: string;
  submitLabel: string;
  loadingLabel: string;
  switchPrompt: string;
  passwordAutoComplete: string;
  fallbackError: string;
}

const AUTH_COPY: Record<Locale, Record<AuthMode, AuthCopy>> = {
  es: {
    login: {
      title: 'Iniciar sesión',
      subtitle: 'Atletas, programas semanales y registro de series.',
      submitLabel: 'Iniciar sesión',
      loadingLabel: 'Iniciando sesión…',
      switchPrompt: '¿Aún no tienes cuenta? Regístrate',
      passwordAutoComplete: 'current-password',
      fallbackError: 'Correo o contraseña incorrectos. Intenta de nuevo.'
    },
    register: {
      title: 'Crear cuenta',
      subtitle: 'Crea tu cuenta de entrenador.',
      submitLabel: 'Crear cuenta',
      loadingLabel: 'Creando cuenta…',
      switchPrompt: '¿Ya tienes cuenta? Inicia sesión',
      passwordAutoComplete: 'new-password',
      fallbackError: 'No se pudo crear la cuenta. Revisa tu correo e intenta de nuevo.'
    }
  },
  en: {
    login: {
      title: 'Log in',
      subtitle: 'Athletes, weekly programs, and set logs.',
      submitLabel: 'Log in',
      loadingLabel: 'Logging in…',
      switchPrompt: "Don't have an account yet? Sign up",
      passwordAutoComplete: 'current-password',
      fallbackError: 'Incorrect email or password. Please try again.'
    },
    register: {
      title: 'Create account',
      subtitle: 'Set up your coach account.',
      submitLabel: 'Create account',
      loadingLabel: 'Creating account…',
      switchPrompt: 'Already have an account? Log in',
      passwordAutoComplete: 'new-password',
      fallbackError: 'Could not create your account. Check your email and try again.'
    }
  }
};

type AuthFieldError = { field: 'name' | 'email' | 'password'; message: string } | null;

function validateAuthForm(
  mode: AuthMode,
  email: string,
  password: string,
  name: string,
  locale: Locale
): AuthFieldError {
  if (mode === 'register' && !name) {
    return {
      field: 'name',
      message: locale === 'es' ? 'Ingresa tu nombre completo' : 'Enter your full name'
    };
  }
  if (!email) {
    return {
      field: 'email',
      message: locale === 'es' ? 'Ingresa tu correo electrónico' : 'Enter your email address'
    };
  }
  if (!password) {
    return {
      field: 'password',
      message: locale === 'es' ? 'Ingresa tu contraseña' : 'Enter your password'
    };
  }
  if (password.length < 8) {
    return {
      field: 'password',
      message: locale === 'es' ? 'La contraseña debe tener al menos 8 caracteres' : 'Password must be at least 8 characters'
    };
  }
  return null;
}

function focusAuthField(field: 'name' | 'email' | 'password'): void {
  const el = document.getElementById(`auth-${field}`);
  if (el instanceof HTMLInputElement) el.focus();
}

function AuthFieldErrorText({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} role="alert" className="text-xs text-rose-500 font-medium">
      {message}
    </p>
  );
}

function AuthTextInput({
  id,
  name,
  type,
  label,
  placeholder,
  autoComplete,
  spellCheck,
  value,
  error,
  onChange
}: {
  id: string;
  name: string;
  type: 'text' | 'email';
  label: string;
  placeholder: string;
  autoComplete: string;
  spellCheck?: boolean;
  value: string;
  error?: string;
  onChange: (value: string) => void;
}) {
  const errId = `${id}-error`;
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="text-xs font-bold block text-foreground">
        {label}
      </label>
      <input
        id={id}
        name={name}
        type={type}
        spellCheck={spellCheck}
        placeholder={placeholder}
        autoComplete={autoComplete}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? errId : undefined}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full h-11 px-3.5 rounded-xl border border-border bg-background text-foreground font-medium text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/50 focus-visible:border-emerald-500 transition-colors"
      />
      <AuthFieldErrorText id={errId} message={error} />
    </div>
  );
}

function AuthPasswordInput({
  value,
  showPassword,
  autoComplete,
  error,
  onToggleShow,
  onChange
}: {
  value: string;
  showPassword: boolean;
  autoComplete: string;
  error?: string;
  onToggleShow: () => void;
  onChange: (value: string) => void;
}) {
  const { t } = useT();
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between">
        <label htmlFor="auth-password" className="text-xs font-bold block text-foreground">
          {t('Contraseña', 'Password')}
        </label>
        <button
          type="button"
          onClick={onToggleShow}
          aria-label={showPassword ? t('Ocultar contraseña', 'Hide password') : t('Mostrar contraseña', 'Show password')}
          className="text-[11px] text-muted hover:text-foreground flex items-center gap-1 transition-colors cursor-pointer"
        >
          {showPassword ? <EyeOff className="w-3.5 h-3.5" aria-hidden="true" /> : <Eye className="w-3.5 h-3.5" aria-hidden="true" />}
          <span>{showPassword ? t('Ocultar', 'Hide') : t('Mostrar', 'Show')}</span>
        </button>
      </div>
      <input
        id="auth-password"
        name="password"
        type={showPassword ? 'text' : 'password'}
        placeholder={t('Mínimo 8 caracteres', 'Minimum 8 characters')}
        autoComplete={autoComplete}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? 'auth-password-error' : undefined}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full h-11 px-3.5 rounded-xl border border-border bg-background text-foreground font-medium text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/50 focus-visible:border-emerald-500 transition-colors"
      />
      <AuthFieldErrorText id="auth-password-error" message={error} />
    </div>
  );
}

function getErrorFor(fieldError: AuthFieldError, field: 'name' | 'email' | 'password'): string | undefined {
  return fieldError?.field === field ? fieldError.message : undefined;
}

export default function AuthView({
  onLoginSuccess,
  initialMode = 'login',
  onBack
}: {
  onLoginSuccess: () => void;
  initialMode?: AuthMode;
  onBack?: () => void;
}) {
  const { locale, t } = useT();
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [name, setName] = useState('');
  const [loading, setLoading] = useState(false);
  const [fieldError, setFieldError] = useState<AuthFieldError>(null);

  const copy = AUTH_COPY[locale][mode];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = email.trim();
    const cleanPassword = password.trim();
    const cleanName = name.trim();
    const validationError = validateAuthForm(mode, cleanEmail, cleanPassword, cleanName, locale);
    if (validationError) {
      setFieldError(validationError);
      focusAuthField(validationError.field);
      return;
    }
    setFieldError(null);

    try {
      setLoading(true);
      if (mode === 'register') {
        await registerTrainer(cleanEmail, cleanPassword, cleanName);
        showToast(t('¡Bienvenido a Venefit!', 'Welcome to Venefit!'), 'success');
      } else {
        await loginTrainer(cleanEmail, cleanPassword);
        showToast(t('¡Sesión iniciada!', 'Logged in!'), 'success');
      }
      onLoginSuccess();
    } catch (err: unknown) {
      console.error('[AuthView] Auth error:', err);
      const message = err instanceof Error && err.message ? err.message : copy.fallbackError;
      showToast(message, 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleStartPreview = () => {
    enablePreviewSession('populated');
    showToast(t('Vista previa activa con clientes de ejemplo', 'Preview active with sample athletes'), 'info');
    onLoginSuccess();
  };

  const SubmitIcon = mode === 'register' ? UserPlus : LogIn;

  return (
    <div className="min-h-dvh flex items-center justify-center p-4 bg-background transition-colors">
      <div className="w-full max-w-sm rounded-xl border border-border bg-surface">
        <div className="p-6 sm:p-7 space-y-5">
          <div className="flex items-center justify-between gap-2">
            {onBack ? (
              <button
                type="button"
                onClick={onBack}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted hover:text-foreground transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t('Volver al inicio', 'Back to home')}</span>
              </button>
            ) : (
              <span />
            )}
            <LanguageSwitch variant="auth" />
          </div>

          <div className="flex flex-col items-center text-center space-y-2">
            <VenefitLogo className="w-14 h-14 rounded-2xl border border-border shrink-0" label="Venefit" />
            <h1 className="text-xl font-bold font-heading tracking-tight text-foreground">{copy.title}</h1>
            <p className="text-xs text-muted leading-relaxed">{copy.subtitle}</p>
          </div>

          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            {mode === 'register' && (
              <AuthTextInput
                id="auth-name"
                name="name"
                type="text"
                label={t('Nombre completo', 'Full name')}
                placeholder={t('Ej. Carlos Gómez', 'e.g. Alex Rivera')}
                autoComplete="name"
                value={name}
                error={getErrorFor(fieldError, 'name')}
                onChange={(val) => {
                  setName(val);
                  if (fieldError?.field === 'name') setFieldError(null);
                }}
              />
            )}

            <AuthTextInput
              id="auth-email"
              name="email"
              type="email"
              spellCheck={false}
              label={t('Correo electrónico', 'Email address')}
              placeholder={t('tu@correo.com', 'you@studio.com')}
              autoComplete="email"
              value={email}
              error={getErrorFor(fieldError, 'email')}
              onChange={(val) => {
                setEmail(val);
                if (fieldError?.field === 'email') setFieldError(null);
              }}
            />

            <AuthPasswordInput
              value={password}
              showPassword={showPassword}
              autoComplete={copy.passwordAutoComplete}
              error={getErrorFor(fieldError, 'password')}
              onToggleShow={() => setShowPassword((prev) => !prev)}
              onChange={(val) => {
                setPassword(val);
                if (fieldError?.field === 'password') setFieldError(null);
              }}
            />

            <Button
              type="submit"
              variant="primary"
              className="w-full h-11 mt-1 font-bold text-sm bg-emerald-500 hover:bg-emerald-400 text-slate-950 rounded-xl flex items-center justify-center gap-2"
              isDisabled={loading}
            >
              {loading ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" aria-hidden="true" />
                  <span>{copy.loadingLabel}</span>
                </>
              ) : (
                <>
                  <SubmitIcon className="w-4 h-4" aria-hidden="true" />
                  <span>{copy.submitLabel}</span>
                </>
              )}
            </Button>
          </form>

          <div className="text-center">
            <Button
              variant="ghost"
              size="sm"
              onPress={() => {
                setFieldError(null);
                setMode((prev) => (prev === 'login' ? 'register' : 'login'));
              }}
              className="text-xs font-semibold text-muted hover:text-foreground"
            >
              {copy.switchPrompt}
            </Button>
          </div>

          <div className="border-t border-border pt-4">
            <button
              type="button"
              onClick={handleStartPreview}
              className="w-full h-10 px-3 rounded-xl border border-border bg-surface-secondary/40 hover:bg-surface-secondary text-xs font-semibold text-muted hover:text-foreground flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <span>{t('Explorar con datos de ejemplo', 'Explore with sample data')}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
