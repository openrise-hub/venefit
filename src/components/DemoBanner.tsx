import React from 'react';
import { Eye, RotateCcw, UserPlus } from 'lucide-react';
import { resetDemoDataToPopulated } from '../lib/demoData';
import { logoutTrainer } from '../lib/pocketbase';
import { showToast } from '../lib/toastStore';

interface DemoBannerProps {
  onResetData: () => void;
}

export default function DemoBanner({ onResetData }: DemoBannerProps) {
  const handleResetExamples = () => {
    resetDemoDataToPopulated();
    showToast('Datos de ejemplo restaurados', 'success');
    onResetData();
  };

  const handleCreateAccount = () => {
    logoutTrainer();
  };

  return (
    <aside
      aria-label="Aviso de vista previa"
      className="bg-surface border-b border-border px-3 py-1.5 text-foreground transition-colors"
    >
      <div className="max-w-7xl mx-auto flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div className="flex items-center gap-1 bg-emerald-500/12 border border-emerald-500/30 text-emerald-500 px-2 py-0.5 rounded-md text-[10px] font-black uppercase tracking-wider shrink-0">
            <Eye className="w-3 h-3 shrink-0" aria-hidden="true" />
            <span>Vista previa</span>
          </div>
          <span className="text-[11px] text-muted truncate hidden sm:inline">
            Tus cambios solo se guardan en este dispositivo
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={handleResetExamples}
            aria-label="Restaurar datos de ejemplo"
            title="Restaurar datos de ejemplo"
            className="text-[11px] font-bold text-muted hover:text-foreground hover:bg-surface-secondary px-2 py-1 rounded-md flex items-center gap-1 transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" aria-hidden="true" />
            <span>Reiniciar</span>
          </button>

          <button
            type="button"
            onClick={handleCreateAccount}
            aria-label="Salir de la vista previa para iniciar sesión o crear cuenta"
            className="text-[11px] font-bold text-emerald-500 hover:bg-emerald-500/10 px-2.5 py-1 rounded-md flex items-center gap-1 transition-colors cursor-pointer"
          >
            <UserPlus className="w-3 h-3" aria-hidden="true" />
            <span>Crear cuenta</span>
          </button>
        </div>
      </div>
    </aside>
  );
}
