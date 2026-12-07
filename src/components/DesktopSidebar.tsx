import { useState, useMemo, useEffect } from 'react';
import {
  Calendar,
  Users,
  Plus,
  Search,
  Sun,
  Moon,
  Laptop,
  LogOut,
  X
} from 'lucide-react';
import VenefitLogo from './VenefitLogo';
import { getCurrentTrainer, logoutTrainer } from '../lib/auth';
import { showToast } from '../lib/toastStore';
import { getThemePreference, setThemePreference, ThemePreference } from '../lib/theme';
import { Client } from '../types';

interface DesktopSidebarProps {
  clients: Client[];
  selectedClient: Client | null;
  activeTab: string;
  onSelectClient: (client: Client) => void;
  onSelectTab: (tab: string) => void;
  onOpenNewClient: () => void;
  onOpenPlanBuilder: () => void;
}

function confirmSignOut() {
  logoutTrainer();
  showToast('Sesión cerrada', 'info');
}

export default function DesktopSidebar({
  clients,
  selectedClient,
  activeTab,
  onSelectClient,
  onSelectTab,
  onOpenNewClient,
  onOpenPlanBuilder
}: DesktopSidebarProps) {
  const currentTrainer = getCurrentTrainer();
  const [themePref, setThemePref] = useState<ThemePreference>(() => getThemePreference());
  const [clientFilter, setClientFilter] = useState('');
  const [confirmingLogout, setConfirmingLogout] = useState(false);

  useEffect(() => {
    if (!confirmingLogout) return undefined;
    const t = setTimeout(() => setConfirmingLogout(false), 4000);
    return () => clearTimeout(t);
  }, [confirmingLogout]);

  const cycleTheme = () => {
    const next: ThemePreference =
      themePref === 'system' ? 'dark' : themePref === 'dark' ? 'light' : 'system';
    setThemePref(next);
    setThemePreference(next);
  };

  const filteredClients = useMemo(() => {
    const q = clientFilter.trim().toLowerCase();
    if (!q) return clients;
    return clients.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        (c.goal && c.goal.toLowerCase().includes(q))
    );
  }, [clients, clientFilter]);

  const themeLabel =
    themePref === 'system' ? 'Sistema' : themePref === 'dark' ? 'Oscuro' : 'Claro';

  return (
    <aside
      aria-label="Barra lateral de navegación y clientes"
      className="hidden lg:flex lg:w-[272px] lg:shrink-0 lg:flex-col h-dvh sticky top-0 border-r border-border bg-surface text-foreground"
    >
      {/* Top Brand Header */}
      <div className="h-14 px-4 border-b border-border flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <VenefitLogo className="w-8 h-8 rounded-lg border border-border shrink-0" />
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="font-black text-base tracking-tight font-heading text-foreground">
              Venefit
            </span>
            <span className="text-[10px] font-extrabold uppercase tracking-wider px-1.5 py-0.5 rounded bg-emerald-500/12 text-emerald-500 border border-emerald-500/25">
              PRO
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={cycleTheme}
          title={`Tema: ${themeLabel}`}
          aria-label={`Cambiar tema visual (actual: ${themeLabel})`}
          className="w-8 h-8 rounded-lg flex items-center justify-center text-muted hover:text-foreground hover:bg-surface-secondary transition-colors cursor-pointer"
        >
          {themePref === 'system' ? (
            <Laptop className="w-4 h-4" aria-hidden="true" />
          ) : themePref === 'dark' ? (
            <Moon className="w-4 h-4" aria-hidden="true" />
          ) : (
            <Sun className="w-4 h-4" aria-hidden="true" />
          )}
        </button>
      </div>

      {/* Primary Workspace Navigation */}
      <div className="p-3 space-y-1 border-b border-border shrink-0">
        <button
          type="button"
          onClick={() => onSelectTab('workout')}
          aria-current={activeTab === 'workout' ? 'page' : undefined}
          className={`w-full h-9 px-3 rounded-lg flex items-center gap-2.5 text-xs font-bold transition-colors cursor-pointer ${
            activeTab === 'workout'
              ? 'bg-surface-secondary text-foreground border border-border'
              : 'text-muted hover:text-foreground hover:bg-surface-secondary/60 border border-transparent'
          }`}
        >
          <Calendar
            className={`w-4 h-4 shrink-0 ${activeTab === 'workout' ? 'text-emerald-500' : ''}`}
            aria-hidden="true"
          />
          <span>Rutinas y Calendario</span>
        </button>

        <button
          type="button"
          onClick={() => onSelectTab('clients')}
          aria-current={activeTab === 'clients' ? 'page' : undefined}
          className={`w-full h-9 px-3 rounded-lg flex items-center justify-between gap-2 text-xs font-bold transition-colors cursor-pointer ${
            activeTab === 'clients'
              ? 'bg-surface-secondary text-foreground border border-border'
              : 'text-muted hover:text-foreground hover:bg-surface-secondary/60 border border-transparent'
          }`}
        >
          <span className="flex items-center gap-2.5">
            <Users
              className={`w-4 h-4 shrink-0 ${activeTab === 'clients' ? 'text-emerald-500' : ''}`}
              aria-hidden="true"
            />
            <span>Clientes</span>
          </span>
          <span className="text-[11px] font-bold text-muted tabular-nums">
            {clients.length}
          </span>
        </button>

        <div className="pt-2">
          <button
            type="button"
            onClick={onOpenPlanBuilder}
            className="w-full h-9 px-3 rounded-lg bg-emerald-500 hover:bg-emerald-400 active:scale-[0.98] text-slate-950 font-black text-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer"
          >
            <Plus className="w-4 h-4 stroke-[2.75]" aria-hidden="true" />
            <span>Nuevo Plan</span>
          </button>
        </div>
      </div>

      {/* Instant Client Switcher Roster */}
      <div className="flex-1 min-h-0 flex flex-col p-3">
        <div className="flex items-center justify-between mb-2 px-1">
          <span className="text-[10px] font-bold uppercase tracking-wider text-muted">
            Atletas activos
          </span>
          <button
            type="button"
            onClick={onOpenNewClient}
            aria-label="Agregar nuevo cliente"
            title="Agregar nuevo cliente"
            className="h-6 px-2 rounded-md text-[11px] font-bold text-emerald-500 hover:bg-emerald-500/10 flex items-center gap-1 transition-colors cursor-pointer"
          >
            <Plus className="w-3 h-3 stroke-[2.5]" aria-hidden="true" />
            <span>Nuevo</span>
          </button>
        </div>

        {clients.length > 3 && (
          <div className="relative mb-2">
            <Search
              className="w-3.5 h-3.5 text-muted absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="text"
              value={clientFilter}
              onChange={(e) => setClientFilter(e.target.value)}
              placeholder="Filtrar atleta..."
              aria-label="Filtrar lista de clientes"
              className="w-full h-8 pl-8 pr-7 rounded-lg border border-border bg-background text-xs text-foreground placeholder:text-muted focus:outline-none focus:border-emerald-500"
            />
            {clientFilter && (
              <button
                type="button"
                onClick={() => setClientFilter('')}
                aria-label="Limpiar filtro"
                className="absolute right-1.5 top-1/2 -translate-y-1/2 p-1 text-muted hover:text-foreground cursor-pointer"
              >
                <X className="w-3 h-3" aria-hidden="true" />
              </button>
            )}
          </div>
        )}

        <div className="flex-1 min-h-0 overflow-y-auto scroll-contain space-y-1 pr-0.5">
          {filteredClients.length === 0 ? (
            <p className="text-xs text-muted px-2 py-4 text-center">
              {clients.length === 0 ? 'Sin clientes aún' : 'Sin coincidencias'}
            </p>
          ) : (
            filteredClients.map((c) => {
              const isSelected = selectedClient?.id === c.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => {
                    onSelectClient(c);
                    if (activeTab !== 'workout') onSelectTab('workout');
                  }}
                  aria-current={isSelected ? 'true' : undefined}
                  className={`w-full px-2.5 py-2 rounded-lg text-left flex items-center gap-2.5 transition-colors cursor-pointer border ${
                    isSelected
                      ? 'bg-emerald-500/12 border-emerald-500/35 text-foreground'
                      : 'border-transparent hover:bg-surface-secondary text-foreground/85'
                  }`}
                >
                  <div
                    className={`w-7 h-7 rounded-md flex items-center justify-center text-xs font-black shrink-0 ${
                      isSelected
                        ? 'bg-emerald-500 text-slate-950'
                        : 'bg-surface-secondary text-muted border border-border'
                    }`}
                  >
                    {c.name.charAt(0).toUpperCase()}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-bold truncate leading-tight">
                      {c.name}
                    </div>
                    {c.goal && (
                      <div className="text-[10px] text-muted truncate mt-0.5 leading-tight">
                        {c.goal}
                      </div>
                    )}
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* Trainer Footer */}
      {currentTrainer && (
        <div className="p-3 border-t border-border flex items-center justify-between gap-2 shrink-0">
          <div className="min-w-0">
            <div className="text-xs font-bold text-foreground truncate">
              {currentTrainer.name || currentTrainer.email.split('@')[0]}
            </div>
            <div className="text-[10px] text-muted truncate">
              {currentTrainer.email}
            </div>
          </div>
          {confirmingLogout ? (
            <div className="flex items-center gap-1 h-8 px-1.5 rounded-lg border border-rose-500/35 bg-rose-500/12 shrink-0">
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
              title="Cerrar sesión"
              aria-label={`Cerrar sesión de ${currentTrainer.name || currentTrainer.email}`}
              className="w-8 h-8 rounded-lg flex items-center justify-center text-muted hover:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer shrink-0"
            >
              <LogOut className="w-4 h-4" aria-hidden="true" />
            </button>
          )}
        </div>
      )}
    </aside>
  );
}
