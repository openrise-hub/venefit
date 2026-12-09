import type React from 'react';
import { useState } from 'react';
import { Button } from '@heroui/react';
import { ArrowLeft, ArrowRight, Eye, EyeOff, LogIn, RefreshCw, UserPlus } from 'lucide-react';
import { enablePreviewSession, loginTrainer, registerTrainer } from '../lib/auth';
import { showToast } from '../lib/toastStore';
import VenefitLogo from './VenefitLogo';

type AuthMode = 'login' | 'register';

const AUTH_COPY: Record<
  AuthMode,
  {
    title: string;
    subtitle: string;
    submitLabel: string;
    loadingLabel: string;
    switchPrompt: string;
    passwordAutoComplete: string;
    fallbackError: string;
  }
> = {
  login: {
    title: 'Iniciar sesión',
    subtitle: 'Gestiona tus atletas, rutinas semanales y registro de series en un solo lugar',
    submitLabel: 'Iniciar sesión',
    loadingLabel: 'Iniciando sesión…',
    switchPrompt: '¿Aún no tienes cuenta? Regístrate',
    passwordAutoComplete: 'current-password',
    fallbackError: 'Correo o contraseña incorrectos. Intenta de nuevo.'
  },
  register: {
    title: 'Crear cuenta',
    subtitle: 'Crea tu cuenta de entrenador para gestionar clientes, planes y progreso',
    submitLabel: 'Crear cuenta',
    loadingLabel: 'Creando cuenta…',
    switchPrompt: '¿Ya tienes cuenta? Inicia sesión',
    passwordAutoComplete: 'new-password',
    fallbackError: 'No se pudo crear la cuenta. Revisa tu correo e intenta de nuevo.'
  }
};

function validateAuthForm(mode: AuthMode, email: string, password: string, name: string): string | null {
  if (!email || !password) return 'Completa tu correo y contraseña para continuar';
  if (password.length < 8) return 'La contraseña debe tener al menos 8 caracteres';
  if (mode === 'register' && !name) return 'Ingresa tu nombre completo';
  return null;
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
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [name, setName] = useState('');
  const [loading, setLoading] = useState(false);

  const copy = AUTH_COPY[mode];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = email.trim();
    const cleanPassword = password.trim();
    const cleanName = name.trim();
    const validationError = validateAuthForm(mode, cleanEmail, cleanPassword, cleanName);
    if (validationError) {
      showToast(validationError, 'info');
      return;
    }

    try {
      setLoading(true);
      if (mode === 'register') {
        await registerTrainer(cleanEmail, cleanPassword, cleanName);
        showToast('¡Bienvenido a Venefit!', 'success');
      } else {
        await loginTrainer(cleanEmail, cleanPassword);
        showToast('¡Sesión iniciada!', 'success');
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
    showToast('Vista previa activa con clientes de ejemplo', 'info');
    onLoginSuccess();
  };

  const SubmitIcon = mode === 'register' ? UserPlus : LogIn;

  return (
    <div className="min-h-dvh flex items-center justify-center p-4 bg-background transition-colors">
      <div className="w-full max-w-sm rounded-xl border border-border bg-surface">
        <div className="p-6 sm:p-7 space-y-5">
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted hover:text-foreground transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Volver al inicio</span>
            </button>
          )}
          <div className="flex flex-col items-center text-center space-y-2">
            <VenefitLogo className="w-14 h-14 rounded-2xl border border-border shrink-0" label="Venefit" />
            <h1 className="text-xl font-black font-heading tracking-tight text-foreground">{copy.title}</h1>
            <p className="text-xs text-muted leading-relaxed">{copy.subtitle}</p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'register' && (
              <div className="space-y-1.5">
                <label htmlFor="auth-name" className="text-xs font-bold block text-foreground">
                  Nombre completo
                </label>
                <input
                  id="auth-name"
                  type="text"
                  placeholder="Ej. Carlos Gómez"
                  autoComplete="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-xl border border-border bg-background text-foreground font-medium text-sm focus:outline-none focus:ring-2 focus:ring-emerald-400 transition-colors"
                />
              </div>
            )}

            <div className="space-y-1.5">
              <label htmlFor="auth-email" className="text-xs font-bold block text-foreground">
                Correo electrónico
              </label>
              <input
                id="auth-email"
                type="email"
                placeholder="tu@correo.com"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl border border-border bg-background text-foreground font-medium text-sm focus:outline-none focus:ring-2 focus:ring-emerald-400 transition-colors"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label htmlFor="auth-password" className="text-xs font-bold block text-foreground">
                  Contraseña
                </label>
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                  className="text-[11px] text-muted hover:text-foreground flex items-center gap-1 transition-colors cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-3.5 h-3.5" aria-hidden="true" /> : <Eye className="w-3.5 h-3.5" aria-hidden="true" />}
                  <span>{showPassword ? 'Ocultar' : 'Mostrar'}</span>
                </button>
              </div>
              <input
                id="auth-password"
                type={showPassword ? 'text' : 'password'}
                placeholder="Mínimo 8 caracteres"
                autoComplete={copy.passwordAutoComplete}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl border border-border bg-background text-foreground font-medium text-sm focus:outline-none focus:ring-2 focus:ring-emerald-400 transition-colors"
              />
            </div>

            <Button
              type="submit"
              variant="primary"
              className="w-full h-11 mt-1 font-black text-sm bg-emerald-500 hover:bg-emerald-400 text-slate-950 rounded-xl flex items-center justify-center gap-2"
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
              onPress={() => setMode((prev) => (prev === 'login' ? 'register' : 'login'))}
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
              <span>Explorar con datos de ejemplo</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
