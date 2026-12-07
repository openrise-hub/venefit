import { useState, useMemo, useEffect } from 'react';
import { Users, Plus, LogOut, Sun, Moon, Laptop, X } from 'lucide-react';
import VenefitLogo from './VenefitLogo';
import { getCurrentTrainer, logoutTrainer } from '../lib/auth';
import { showToast } from '../lib/toastStore';
import { getThemePreference, setThemePreference, ThemePreference } from '../lib/theme';
import { Client } from '../types';
import VenefitSelect from './VenefitSelect';

interface HeaderProps {
  clients?: Client[];
  selectedClient?: Client | null;
  onSelectClient: (client: Client) => void;
  onOpenNewClientModal: () => void;
}

const EMPTY_CLIENTS: Client[] = [];

function confirmSignOut() {
  logoutTrainer();
  showToast('Sesión cerrada', 'info');
}

export default function Header({
  clients = EMPTY_CLIENTS,
  selectedClient,
  onSelectClient,
  onOpenNewClientModal
}: HeaderProps) {
  const currentTrainer = getCurrentTrainer();
  const [themePref, setThemePref] = useState<ThemePreference>(() => getThemePreference());
  const [confirmingLogout, setConfirmingLogout] = useState(false);

  useEffect(() => {
    if (!confirmingLogout) return undefined;
    const t = setTimeout(() => setConfirmingLogout(false), 4000);
    return () => clearTimeout(t);
  }, [confirmingLogout]);

  const clientOptions = useMemo(
    () => clients.map((c) => ({ value: c.id, label: c.name })),
    [clients]
  );

  const cycleTheme = () => {
    const next: ThemePreference =
      themePref === 'system' ? 'dark' : themePref === 'dark' ? 'light' : 'system';
    setThemePref(next);
    setThemePreference(next);
  };

  const themeLabel =
    themePref === 'system' ? 'Sistema' : themePref === 'dark' ? 'Oscuro' : 'Claro';

  return (
    <header className="lg:hidden border-b border-border bg-background sticky top-0 z-30 safe-top px-3 pb-2 transition-colors">
      {/* Compact single-row mobile/tablet bar: Brand + Inline Client Switcher + Utility icons */}
      <div className="flex items-center gap-2 h-11">
        <VenefitLogo className="w-8 h-8 rounded-lg border border-border shrink-0" label="Venefit" />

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

          {currentTrainer &&
            (confirmingLogout ? (
              <div className="flex items-center gap-1 h-9 px-1.5 rounded-lg border border-rose-500/35 bg-rose-500/12">
                <button
                  type="button"
                  onClick={confirmSignOut}
                  aria-label="Confirmar cerrar sesión"
                  className="h-6 px-2 rounded bg-rose-500 hover:bg-rose-600 text-white text-[11px] font-bold cursor-pointer"
                >
                  Salir
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmingLogout(false)}
                  aria-label="Cancelar cerrar sesión"
                  className="w-6 h-6 rounded flex items-center justify-center text-muted hover:text-foreground cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmingLogout(true)}
                aria-label={`Cerrar sesión de ${currentTrainer.name || currentTrainer.email}`}
                title="Cerrar sesión"
                className="w-9 h-9 rounded-lg border border-border bg-surface text-muted hover:text-rose-400 flex items-center justify-center active:scale-95 transition-all cursor-pointer"
              >
                <LogOut className="w-4 h-4" aria-hidden="true" />
              </button>
            ))}
        </div>
      </div>
    </header>
  );
}
