import { useState, useMemo } from 'react';
import { Users, Plus, Search, Edit3, ArrowRight, X, Weight, Ruler } from 'lucide-react';
import { useT } from '../lib/i18n';
import type { Client } from '../types';

interface ClientsDirectoryProps {
  clients: Client[];
  selectedClientId?: string | null;
  onSelectClient: (client: Client) => void;
  onEditClient: (client: Client) => void;
  onOpenNewClient: () => void;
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
          <h1 className="text-lg sm:text-xl font-black tracking-tight text-foreground font-heading">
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
              placeholder={t('Buscar por nombre u objetivo...', 'Search by name or goal...')}
              aria-label={t('Buscar clientes', 'Search clients')}
              className="w-full h-10 sm:h-9 pl-9 pr-8 rounded-lg border border-border bg-surface text-foreground text-sm sm:text-xs font-medium placeholder:text-muted focus:outline-none focus:border-emerald-500"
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
            className="h-10 sm:h-9 px-3.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 active:scale-95 text-slate-950 font-black text-xs flex items-center gap-1.5 shrink-0 transition-transform cursor-pointer"
          >
            <Plus className="w-4 h-4 stroke-[2.75]" aria-hidden="true" />
            <span>{t('Nuevo', 'New')}</span>
          </button>
        </div>
      </div>

      {clients.length === 0 && (
        <div className="rounded-xl border border-border bg-surface p-8 text-center">
          <div className="w-12 h-12 mx-auto rounded-xl border border-emerald-500/30 bg-emerald-500/10 flex items-center justify-center text-emerald-500 mb-3">
            <Users className="w-6 h-6" aria-hidden="true" />
          </div>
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
            className="h-10 px-4 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4 stroke-[2.75]" aria-hidden="true" />
            <span>{t('Agregar Primer Cliente', 'Add First Client')}</span>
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
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
          {filteredClients.map((c) => {
            const isSelected = c.id === selectedClientId;
            return (
              <article
                key={c.id}
                className={`rounded-xl border bg-surface p-3.5 flex flex-col justify-between gap-3 transition-colors ${
                  isSelected
                    ? 'border-emerald-500/60'
                    : 'border-border hover:border-foreground/25'
                }`}
              >
                {/* Top clickable identity area (no nested buttons!) */}
                <div className="flex items-start gap-3">
                  <div
                    className={`w-10 h-10 rounded-lg font-black flex items-center justify-center text-base shrink-0 border ${
                      isSelected
                        ? 'bg-emerald-500 text-slate-950 border-emerald-500'
                        : 'bg-emerald-500/10 text-emerald-500 border-emerald-500/25'
                    }`}
                  >
                    {c.name.charAt(0).toUpperCase()}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <h2 className="text-sm font-extrabold text-foreground truncate">
                        {c.name}
                      </h2>
                      {isSelected && (
                        <span className="text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-emerald-500/12 text-emerald-500 shrink-0">
                          {t('Activo', 'Active')}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-muted mt-0.5 truncate">
                      {c.goal || t('Sin objetivo registrado', 'No goal set')}
                    </p>
                  </div>
                </div>

                {/* Metrics Row */}
                <div className="flex items-center gap-3 text-xs text-muted pt-2.5 border-t border-border/70">
                  <span className="inline-flex items-center gap-1 tabular-nums">
                    <Weight className="w-3.5 h-3.5 text-emerald-500" aria-hidden="true" />
                    <strong className="text-foreground font-bold">
                      {c.current_weight && c.current_weight > 0 ? `${c.current_weight} kg` : '--'}
                    </strong>
                  </span>
                  <span className="inline-flex items-center gap-1 tabular-nums">
                    <Ruler className="w-3.5 h-3.5 text-emerald-500" aria-hidden="true" />
                    <strong className="text-foreground font-bold">
                      {c.height && c.height > 0 ? `${c.height} cm` : '--'}
                    </strong>
                  </span>
                </div>

                {/* Explicit Sibling Action Buttons (accessible, zero event bubbling conflict) */}
                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => onSelectClient(c)}
                    aria-label={t(`Abrir rutinas de ${c.name}`, `Open ${c.name} workouts`)}
                    className="flex-1 h-9 px-3 rounded-lg bg-surface-secondary hover:bg-emerald-500 hover:text-slate-950 border border-border hover:border-emerald-500 text-xs font-bold text-foreground flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <span>{t('Ver Rutinas', 'View Workouts')}</span>
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onEditClient(c)}
                    aria-label={t(`Editar datos de ${c.name}`, `Edit ${c.name} profile`)}
                    className="h-9 px-3 rounded-lg border border-border bg-background hover:border-foreground/30 text-xs font-semibold text-muted hover:text-foreground flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{t('Editar', 'Edit')}</span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
