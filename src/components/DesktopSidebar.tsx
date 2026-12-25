import { useMemo, useState } from 'react';
import { Calendar, Plus, Search, Users, X } from 'lucide-react';
import { getCurrentTrainer } from '../lib/auth';
import { useT } from '../lib/i18n';
import type { Client } from '../types';
import LanguageSwitch from './LanguageSwitch';
import { SignOutButton, ThemeToggleButton } from './ToolbarControls';
import VenefitLogo from './VenefitLogo';

interface DesktopSidebarProps {
  clients: Client[];
  selectedClient: Client | null;
  activeTab: string;
  onSelectClient: (client: Client) => void;
  onSelectTab: (tab: string) => void;
  onOpenNewClient: () => void;
  onOpenPlanBuilder: () => void;
}

function SidebarNavButton({
  active,
  onClick,
  children
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={active ? 'page' : undefined}
      className={`w-full h-9 px-3 rounded-lg flex items-center justify-between gap-2 text-xs font-bold transition-colors cursor-pointer ${
        active
          ? 'bg-surface-secondary text-foreground border border-border'
          : 'text-muted hover:text-foreground hover:bg-surface-secondary/60 border border-transparent'
      }`}
    >
      {children}
    </button>
  );
}

function ClientRoster({
  clients,
  selectedClientId,
  onSelect
}: {
  clients: Client[];
  selectedClientId?: string;
  onSelect: (client: Client) => void;
}) {
  const { t } = useT();
  const [filter, setFilter] = useState('');
  const filtered = useMemo(() => {
    const q = filter.trim().toLowerCase();
    if (!q) return clients;
    return clients.filter((c) => c.name.toLowerCase().includes(q) || c.goal.toLowerCase().includes(q));
  }, [clients, filter]);

  return (
    <>
      {clients.length > 3 && (
        <div className="relative mb-2">
          <Search className="w-3.5 h-3.5 text-muted absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
          <input
            type="text"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder={t('Filtrar atleta...', 'Filter athlete...')}
            aria-label={t('Filtrar lista de clientes', 'Filter client list')}
            className="w-full h-8 pl-8 pr-7 rounded-lg border border-border bg-background text-xs text-foreground placeholder:text-muted focus:outline-none focus:border-emerald-500"
          />
          {filter && (
            <button
              type="button"
              onClick={() => setFilter('')}
              aria-label={t('Limpiar filtro', 'Clear filter')}
              className="absolute right-1.5 top-1/2 -translate-y-1/2 p-1 text-muted hover:text-foreground cursor-pointer"
            >
              <X className="w-3 h-3" aria-hidden="true" />
            </button>
          )}
        </div>
      )}

      <div className="flex-1 min-h-0 overflow-y-auto scroll-contain space-y-1 pr-0.5">
        {filtered.length === 0 ? (
          <p className="text-xs text-muted px-2 py-4 text-center">
            {clients.length === 0 ? t('Sin clientes aún', 'No clients yet') : t('Sin coincidencias', 'No matches')}
          </p>
        ) : (
          filtered.map((c) => {
            const isSelected = selectedClientId === c.id;
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => onSelect(c)}
                aria-current={isSelected ? 'true' : undefined}
                className={`w-full px-2.5 py-2 rounded-lg text-left flex items-center gap-2.5 transition-colors cursor-pointer border ${
                  isSelected
                    ? 'bg-emerald-500/12 border-emerald-500/35 text-foreground'
                    : 'border-transparent hover:bg-surface-secondary text-foreground/85'
                }`}
              >
                <div
                  className={`w-7 h-7 rounded-md flex items-center justify-center text-xs font-black shrink-0 ${
                    isSelected ? 'bg-emerald-500 text-slate-950' : 'bg-surface-secondary text-muted border border-border'
                  }`}
                >
                  {c.name.charAt(0).toUpperCase()}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-bold truncate leading-tight">{c.name}</div>
                  {c.goal && <div className="text-[10px] text-muted truncate mt-0.5 leading-tight">{c.goal}</div>}
                </div>
              </button>
            );
          })
        )}
      </div>
    </>
  );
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
  const { t } = useT();
  const currentTrainer = getCurrentTrainer();

  return (
    <aside
      aria-label={t('Barra lateral de navegación y clientes', 'Navigation and clients sidebar')}
      className="hidden lg:flex lg:w-[272px] lg:shrink-0 lg:flex-col h-dvh sticky top-0 border-r border-border bg-surface text-foreground"
    >
      <div className="h-14 px-3.5 border-b border-border flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <VenefitLogo className="w-8 h-8 rounded-lg border border-border shrink-0" />
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="font-black text-base tracking-tight font-heading text-foreground">Venefit</span>
            <span className="text-[10px] font-extrabold uppercase tracking-wider px-1.5 py-0.5 rounded bg-emerald-500/12 text-emerald-500 border border-emerald-500/25">
              PRO
            </span>
          </div>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <LanguageSwitch variant="workspace" notifyOnSwitch />
          <ThemeToggleButton variant="sidebar" />
        </div>
      </div>

      <div className="p-3 space-y-1 border-b border-border shrink-0">
        <SidebarNavButton active={activeTab === 'workout'} onClick={() => onSelectTab('workout')}>
          <span className="flex items-center gap-2.5">
            <Calendar className={`w-4 h-4 shrink-0 ${activeTab === 'workout' ? 'text-emerald-500' : ''}`} aria-hidden="true" />
            <span>{t('Rutinas y Calendario', 'Workouts & Calendar')}</span>
          </span>
        </SidebarNavButton>

        <SidebarNavButton active={activeTab === 'clients'} onClick={() => onSelectTab('clients')}>
          <span className="flex items-center gap-2.5">
            <Users className={`w-4 h-4 shrink-0 ${activeTab === 'clients' ? 'text-emerald-500' : ''}`} aria-hidden="true" />
            <span>{t('Clientes', 'Clients')}</span>
          </span>
          <span className="text-[11px] font-bold text-muted tabular-nums">{clients.length}</span>
        </SidebarNavButton>

        <div className="pt-2">
          <button
            type="button"
            onClick={onOpenPlanBuilder}
            className="w-full h-9 px-3 rounded-lg bg-emerald-500 hover:bg-emerald-400 active:scale-[0.98] text-slate-950 font-black text-xs flex items-center justify-center gap-1.5 transition-[background-color,transform] duration-150 cursor-pointer"
          >
            <Plus className="w-4 h-4 stroke-[2.75]" aria-hidden="true" />
            <span>{t('Nuevo Plan', 'New Plan')}</span>
          </button>
        </div>
      </div>

      <div className="flex-1 min-h-0 flex flex-col p-3">
        <div className="flex items-center justify-between mb-2 px-1">
          <span className="text-[10px] font-bold uppercase tracking-wider text-muted">
            {t('Atletas activos', 'Active athletes')}
          </span>
          <button
            type="button"
            onClick={onOpenNewClient}
            aria-label={t('Agregar nuevo cliente', 'Add new client')}
            title={t('Agregar nuevo cliente', 'Add new client')}
            className="h-6 px-2 rounded-md text-[11px] font-bold text-emerald-500 hover:bg-emerald-500/10 flex items-center gap-1 transition-colors cursor-pointer"
          >
            <Plus className="w-3 h-3 stroke-[2.5]" aria-hidden="true" />
            <span>{t('Nuevo', 'New')}</span>
          </button>
        </div>

        <ClientRoster
          clients={clients}
          selectedClientId={selectedClient?.id}
          onSelect={(c) => {
            onSelectClient(c);
            if (activeTab !== 'workout') onSelectTab('workout');
          }}
        />
      </div>

      {currentTrainer && (
        <div className="p-3 border-t border-border flex items-center justify-between gap-2 shrink-0">
          <div className="min-w-0">
            <div className="text-xs font-bold text-foreground truncate">
              {currentTrainer.name || currentTrainer.email.split('@')[0]}
            </div>
            <div className="text-[10px] text-muted truncate">{currentTrainer.email}</div>
          </div>
          <SignOutButton trainerLabel={currentTrainer.name || currentTrainer.email} variant="sidebar" />
        </div>
      )}
    </aside>
  );
}
