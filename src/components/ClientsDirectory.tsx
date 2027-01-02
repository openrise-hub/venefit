import { useMemo, useState } from 'react';
import { ChevronRight, Edit3, Plus, Search, Users, X } from 'lucide-react';
import { getIntlLocale, useT, type Locale } from '../lib/i18n';
import type { Client } from '../types';

function formatRosterLastTrained(dateStr: string | null | undefined, locale: Locale): string {
  if (!dateStr) return '--';
  const parsed = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return dateStr;
  return parsed.toLocaleDateString(getIntlLocale(locale), { day: 'numeric', month: 'short' });
}

interface ClientsDirectoryProps {
  clients: Client[];
  selectedClientId?: string | null;
  onSelectClient: (client: Client) => void;
  onEditClient: (client: Client) => void;
  onOpenNewClient: () => void;
}

function ClientRosterRow({
  client,
  isSelected,
  onSelect,
  onEdit
}: {
  client: Client;
  isSelected: boolean;
  onSelect: () => void;
  onEdit: () => void;
}) {
  const { locale, t } = useT();
  const weightText = client.current_weight > 0 ? `${client.current_weight} kg` : '--';
  const goalText = client.goal || t('Sin objetivo registrado', 'No goal set');
  const lastTrainedText = formatRosterLastTrained(client.last_trained_date, locale);
  const adherenceText =
    typeof client.adherence_30d_pct === 'number' ? `${client.adherence_30d_pct}%` : '--';

  return (
    <div
      className={`flex items-stretch transition-colors ${
        isSelected ? 'bg-emerald-500/[0.06]' : 'bg-surface'
      }`}
    >
      <button
        type="button"
        onClick={onSelect}
        aria-current={isSelected ? 'true' : undefined}
        aria-label={t(`Abrir rutinas de ${client.name}`, `Open ${client.name} workouts`)}
        className="group flex-1 min-w-0 min-h-[56px] px-3.5 py-2.5 text-left flex items-center gap-3 hover:bg-surface-secondary/50 transition-colors cursor-pointer"
      >
        <div
          className={`w-9 h-9 rounded-lg font-bold flex items-center justify-center text-sm shrink-0 border ${
            isSelected
              ? 'bg-emerald-500 text-slate-950 border-emerald-500'
              : 'bg-surface-secondary text-foreground border-border'
          }`}
        >
          {client.name.charAt(0).toUpperCase()}
        </div>

        <div className="min-w-0 flex-1 grid grid-cols-1 md:grid-cols-[minmax(0,1.2fr)_minmax(0,1.2fr)_4.75rem_5.5rem_4.5rem] md:items-center md:gap-4">
          <div className="min-w-0">
            <div className="text-sm font-bold text-foreground truncate [overflow-wrap:anywhere]">
              {client.name}
            </div>
            <div className="md:hidden text-xs text-muted truncate [overflow-wrap:anywhere] mt-0.5">
              {goalText}
            </div>
            <div className="md:hidden text-[11px] text-muted tabular-nums mt-0.5">
              {weightText} · {t('Últ.', 'Last')}: {lastTrainedText} · {adherenceText}
            </div>
          </div>

          <div className="hidden md:block min-w-0 text-xs text-muted truncate [overflow-wrap:anywhere]">
            {goalText}
          </div>

          <div className="hidden md:block text-xs font-semibold text-foreground tabular-nums text-right">
            {weightText}
          </div>

          <div className="hidden md:block text-xs font-medium text-muted tabular-nums text-right">
            {lastTrainedText}
          </div>

          <div
            className={`hidden md:block text-xs font-bold tabular-nums text-right ${
              typeof client.adherence_30d_pct === 'number' && client.adherence_30d_pct >= 75
                ? 'text-emerald-500'
                : 'text-foreground'
            }`}
          >
            {adherenceText}
          </div>
        </div>

        <ChevronRight
          className="w-4 h-4 text-muted group-hover:text-foreground shrink-0 transition-colors"
          aria-hidden="true"
        />
      </button>

      <div className="shrink-0 flex items-center pr-2.5 sm:pr-3.5 pl-1">
        <button
          type="button"
          onClick={onEdit}
          aria-label={t(`Editar datos de ${client.name}`, `Edit ${client.name} profile`)}
          title={t('Editar perfil', 'Edit profile')}
          className="h-9 px-2.5 rounded-lg border border-border bg-background hover:border-foreground/30 text-xs font-semibold text-muted hover:text-foreground inline-flex items-center gap-1.5 transition-colors cursor-pointer"
        >
          <Edit3 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span className="hidden sm:inline">{t('Editar', 'Edit')}</span>
        </button>
      </div>
    </div>
  );
}

export default function ClientsDirectory({
  clients,
  selectedClientId,
  onSelectClient,
  onEditClient,
  onOpenNewClient
}: ClientsDirectoryProps) {
  const { t } = useT();
  const [query, setQuery] = useState('');

  const filteredClients = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return clients;
    return clients.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        (c.goal && c.goal.toLowerCase().includes(q)) ||
        (c.notes && c.notes.toLowerCase().includes(q))
    );
  }, [clients, query]);

  return (
    <section aria-label={t('Directorio de Clientes', 'Client Directory')} className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <h1 className="text-lg sm:text-xl font-bold tracking-tight text-foreground font-heading">
            {t('Clientes', 'Clients')}
          </h1>
          <span className="h-6 px-2 rounded-md border border-border bg-surface text-xs font-bold text-muted flex items-center tabular-nums">
            {clients.length}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <div className="relative flex-1 sm:w-64">
            <Search
              className="w-4 h-4 text-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t('Buscar por nombre u objetivo…', 'Search by name or goal…')}
              aria-label={t('Buscar clientes', 'Search clients')}
              className="w-full h-10 sm:h-9 pl-9 pr-8 rounded-lg border border-border bg-surface text-foreground text-sm sm:text-xs font-medium placeholder:text-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/50 focus-visible:border-emerald-500"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label={t('Limpiar búsqueda', 'Clear search')}
                className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-muted hover:text-foreground cursor-pointer"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={onOpenNewClient}
            aria-label={t('Crear nuevo cliente', 'Create new client')}
            className="h-10 sm:h-9 px-3.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 active:scale-95 text-slate-950 font-bold text-xs flex items-center gap-1.5 shrink-0 transition-transform cursor-pointer"
          >
            <Plus className="w-4 h-4 stroke-[2.5]" aria-hidden="true" />
            <span>{t('Nuevo cliente', 'New client')}</span>
          </button>
        </div>
      </div>

      {clients.length === 0 && (
        <div className="rounded-xl border border-border bg-surface p-8 text-center">
          <Users className="w-6 h-6 text-emerald-500 mx-auto mb-2.5" aria-hidden="true" />
          <h2 className="text-base font-bold text-foreground mb-1">
            {t('Sin clientes registrados', 'No clients registered yet')}
          </h2>
          <p className="text-xs text-muted max-w-sm mx-auto mb-4">
            {t(
              'Agrega tu primer atleta para diseñar su mesociclo y registrar entrenamientos diarios.',
              'Add your first athlete to build their mesocycle and log daily sessions.'
            )}
          </p>
          <button
            type="button"
            onClick={onOpenNewClient}
            className="h-10 px-4 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4 stroke-[2.5]" aria-hidden="true" />
            <span>{t('Agregar cliente', 'Add client')}</span>
          </button>
        </div>
      )}

      {clients.length > 0 && filteredClients.length === 0 && (
        <div className="rounded-xl border border-border bg-surface p-8 text-center">
          <p className="text-xs text-muted">
            {t(
              `No se encontraron clientes que coincidan con "${query}".`,
              `No clients matched "${query}".`
            )}
          </p>
        </div>
      )}

      {filteredClients.length > 0 && (
        <div className="rounded-xl border border-border bg-surface overflow-hidden">
          <div
            aria-hidden="true"
            className="hidden md:flex items-center border-b border-border bg-surface-secondary/40 text-xs font-semibold text-muted"
          >
            <div className="flex-1 min-w-0 px-3.5 py-2 flex items-center gap-3">
              <span className="w-9 shrink-0" />
              <div className="flex-1 min-w-0 grid grid-cols-[minmax(0,1.2fr)_minmax(0,1.2fr)_4.75rem_5.5rem_4.5rem] gap-4">
                <span>{t('Atleta', 'Athlete')}</span>
                <span>{t('Objetivo', 'Goal')}</span>
                <span className="text-right">{t('Peso', 'Weight')}</span>
                <span className="text-right">{t('Últ. sesión', 'Last trained')}</span>
                <span className="text-right">{t('30 días', '30d')}</span>
              </div>
              <span className="w-4 shrink-0" />
            </div>
            <div className="w-[92px] shrink-0 pr-3.5 text-right">{t('Perfil', 'Profile')}</div>
          </div>

          <div className="divide-y divide-border">
            {filteredClients.map((client) => (
              <ClientRosterRow
                key={client.id}
                client={client}
                isSelected={client.id === selectedClientId}
                onSelect={() => onSelectClient(client)}
                onEdit={() => onEditClient(client)}
              />
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
