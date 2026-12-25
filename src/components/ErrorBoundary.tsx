import React from 'react';
import { AlertOctagon, RotateCcw } from 'lucide-react';
import { pickText } from '../lib/i18n';

interface Props {
  children?: React.ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export default class ErrorBoundary extends React.Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error('[ErrorBoundary] React render error caught:', error, errorInfo);
  }

  private handleReset = () => {
    this.setState({ hasError: false, error: null });
    window.location.reload();
  };

  public render() {
    if (this.state.hasError) {
      const detail =
        this.state.error?.message?.trim() ||
        pickText(
          'Un error inesperado detuvo la vista actual. Recarga para recuperar tus datos guardados.',
          'An unexpected error stopped this view. Reload to recover your saved workspace.'
        );
      return (
        <div className="min-h-screen bg-background text-foreground flex items-center justify-center p-4 transition-colors">
          <div role="alert" className="bg-surface border border-rose-500/35 rounded-xl p-6 sm:p-7 max-w-md w-full text-center space-y-4">
            <AlertOctagon className="w-7 h-7 text-rose-500 mx-auto" aria-hidden="true" />
            <div>
              <h2 className="text-lg font-bold text-foreground">
                {pickText('No se pudo cargar esta pantalla', 'Unable to render this screen')}
              </h2>
              <p className="text-xs text-muted mt-1.5 leading-relaxed break-words">{detail}</p>
            </div>
            <button
              type="button"
              onClick={this.handleReset}
              aria-label={pickText('Recargar la aplicación', 'Reload application')}
              className="bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold px-5 py-2.5 rounded-xl text-xs inline-flex items-center gap-2 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
              <span>{pickText('Recargar aplicación', 'Reload app')}</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
