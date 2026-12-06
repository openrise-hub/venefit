import React, { useState } from 'react';
import { Button } from '@heroui/react';
import { Dumbbell, LogIn, UserPlus, Eye, EyeOff, RefreshCw, ArrowRight } from 'lucide-react';
import { loginTrainer, registerTrainer, enableDevSession } from '../lib/pocketbase';
import { showToast } from '../lib/toastStore';

interface AuthViewProps {
  onLoginSuccess: () => void;
}

export default function AuthView({ onLoginSuccess }: AuthViewProps) {
  const [isRegister, setIsRegister] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [name, setName] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!email.trim() || !password.trim()) {
      showToast('Completa tu correo y contraseña para continuar', 'info');
      return;
    }

    if (password.length < 8) {
      showToast('La contraseña debe tener al menos 8 caracteres', 'info');
      return;
    }

    try {
      setLoading(true);
      if (isRegister) {
        if (!name.trim()) {
          showToast('Ingresa tu nombre completo', 'info');
          setLoading(false);
          return;
        }
        await registerTrainer(email.trim(), password.trim(), name.trim());
        showToast('¡Bienvenido a Venefit!', 'success');
      } else {
        await loginTrainer(email.trim(), password.trim());
        showToast('¡Sesión iniciada!', 'success');
      }

      onLoginSuccess();
    } catch (err: any) {
      console.error('[AuthView] Auth error:', err);
      const errorMessage =
        err?.data?.message ||
        err?.message ||
        (isRegister
          ? 'No se pudo crear la cuenta. Revisa tu correo e intenta de nuevo.'
          : 'Correo o contraseña incorrectos. Intenta de nuevo.');
      showToast(errorMessage, 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleStartPreview = () => {
    enableDevSession('populated');
    showToast('Vista previa activa con clientes de ejemplo', 'info');
    onLoginSuccess();
  };

  return (
    <div className="min-h-dvh flex items-center justify-center p-4 bg-background transition-colors">
      <div className="w-full max-w-sm rounded-xl border border-border bg-surface">
        <div className="p-6 sm:p-7 space-y-5">
          <div className="flex flex-col items-center text-center space-y-2">
            <div className="w-12 h-12 rounded-xl bg-emerald-500 text-slate-950 flex items-center justify-center">
              <Dumbbell className="w-6 h-6 stroke-[2.5]" aria-hidden="true" />
            </div>
            <h1 className="text-xl font-black font-heading tracking-tight text-foreground">
              {isRegister ? 'Crear cuenta' : 'Iniciar sesión'}
            </h1>
            <p className="text-xs text-muted leading-relaxed">
              {isRegister
                ? 'Crea tu cuenta de entrenador para gestionar clientes, planes y progreso'
                : 'Gestiona tus atletas, rutinas semanales y registro de series en un solo lugar'}
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {isRegister && (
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
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                  className="text-[11px] text-muted hover:text-foreground flex items-center gap-1 transition-colors cursor-pointer"
                >
                  {showPassword ? (
                    <>
                      <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Ocultar</span>
                    </>
                  ) : (
                    <>
                      <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Mostrar</span>
                    </>
                  )}
                </button>
              </div>
              <input
                id="auth-password"
                type={showPassword ? 'text' : 'password'}
                placeholder="Mínimo 8 caracteres"
                autoComplete={isRegister ? 'new-password' : 'current-password'}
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
              onPress={() => handleSubmit()}
            >
              {loading ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" aria-hidden="true" />
                  <span>{isRegister ? 'Creando cuenta…' : 'Iniciando sesión…'}</span>
                </>
              ) : (
                <>
                  {isRegister ? (
                    <UserPlus className="w-4 h-4" aria-hidden="true" />
                  ) : (
                    <LogIn className="w-4 h-4" aria-hidden="true" />
                  )}
                  <span>{isRegister ? 'Crear cuenta' : 'Iniciar sesión'}</span>
                </>
              )}
            </Button>
          </form>

          <div className="text-center">
            <Button
              variant="ghost"
              size="sm"
              onPress={() => setIsRegister(!isRegister)}
              className="text-xs font-semibold text-muted hover:text-foreground"
            >
              {isRegister
                ? '¿Ya tienes cuenta? Inicia sesión'
                : '¿Aún no tienes cuenta? Regístrate'}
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
