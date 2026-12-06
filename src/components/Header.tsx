import React, { useState, useEffect, useMemo } from 'react';
import { Dumbbell, Users, Plus, LogOut, Sun, Moon, Laptop } from 'lucide-react';
import { getCurrentTrainer, logoutTrainer } from '../lib/pocketbase';
import { getThemePreference, setThemePreference, ThemePreference } from '../lib/theme';
import { Client } from '../types';
import VenefitSelect from './VenefitSelect';

interface HeaderProps {
  clients?: Client[];
  selectedClient?: Client | null;
  onSelectClient: (client: Client) => void;
  onOpenNewClientModal: () => void;
}

export default function Header({
  clients = [],
  selectedClient,
  onSelectClient,
  onOpenNewClientModal
}: HeaderProps) {
  const currentTrainer = getCurrentTrainer();
  const [themePref, setThemePref] = useState<ThemePreference>('system');

  const clientOptions = useMemo(
    () => clients.map((c) => ({ value: c.id, label: c.name })),
    [clients]
  );

  useEffect(() => {
    setThemePref(getThemePreference());
  }, []);

  const cycleTheme = () => {
    const next: ThemePreference =
      themePref === 'system' ? 'dark' : themePref === 'dark' ? 'light' : 'system';
    setThemePref(next);
    setThemePreference(next);
  };

  const handleLogout = () => {
    if (window.confirm('¿Seguro que deseas cerrar la sesión del entrenador?')) {
      logoutTrainer();
    }
  };

  const themeLabel =
    themePref === 'system' ? 'Sistema' : themePref === 'dark' ? 'Oscuro' : 'Claro';

  return (
    <header className="lg:hidden border-b border-border bg-background sticky top-0 z-30 safe-top px-3 pb-2 transition-colors">
      {/* Compact single-row mobile/tablet bar: Brand + Inline Client Switcher + Utility icons */}
      <div className="flex items-center gap-2 h-11">
        <div
          className="w-8 h-8 rounded-lg bg-emerald-500 text-slate-950 flex items-center justify-center shrink-0"
          aria-label="Venefit"
        >
          <Dumbbell className="w-4 h-4 stroke-[2.5]" aria-hidden="true" />
        </div>

        <div className="flex-1 min-w-0">
          <label htmlFor="client-selector-mobile" className="sr-only">
            Seleccionar cliente activo
          </label>
          <VenefitSelect
            id="client-selector-mobile"
            aria-label="Seleccionar cliente activo"
            value={selectedClient ? selectedClient.id : ''}
            onChange={(clientId) => {
              const found = clients.find((c) => c.id === clientId);
              if (found) onSelectClient(found);
            }}
            options={clientOptions}
            placeholder="Sin clientes"
            disabled={clients.length === 0}
            startIcon={<Users className="w-3.5 h-3.5 text-emerald-500" />}
            surfaceTone="surface"
            triggerClassName="h-9 font-bold rounded-lg"
          />
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={onOpenNewClientModal}
            aria-label="Agregar nuevo cliente"
            title="Nuevo Cliente"
            className="w-9 h-9 rounded-lg bg-emerald-500 hover:bg-emerald-400 active:scale-95 text-slate-950 flex items-center justify-center transition-transform cursor-pointer"
          >
            <Plus className="w-4 h-4 stroke-[2.75]" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={cycleTheme}
            aria-label={`Cambiar tema visual (actual: ${themeLabel})`}
            title={`Tema: ${themeLabel}`}
            className="w-9 h-9 rounded-lg border border-border bg-surface text-muted hover:text-foreground flex items-center justify-center active:scale-95 transition-all cursor-pointer"
          >
            {themePref === 'system' ? (
              <Laptop className="w-4 h-4" aria-hidden="true" />
            ) : themePref === 'dark' ? (
              <Moon className="w-4 h-4" aria-hidden="true" />
            ) : (
              <Sun className="w-4 h-4" aria-hidden="true" />
            )}
          </button>

          {currentTrainer && (
            <button
              type="button"
              onClick={handleLogout}
              aria-label={`Cerrar sesión de ${currentTrainer.name || currentTrainer.email}`}
              title="Cerrar sesión"
              className="w-9 h-9 rounded-lg border border-border bg-surface text-muted hover:text-rose-400 flex items-center justify-center active:scale-95 transition-all cursor-pointer"
            >
              <LogOut className="w-4 h-4" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
