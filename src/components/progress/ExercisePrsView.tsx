import { useMemo, useState } from 'react';
import useSWR from 'swr';
import { AlertCircle, ChevronRight, RotateCcw, Search, Trophy } from 'lucide-react';
import { getClientPrs } from '../../lib/api';
import { getIntlLocale, useT, type Locale } from '../../lib/i18n';
import { translateExerciseName, translateMuscle } from '../../lib/i18nCatalog';
import type { ExercisePrEntry } from '../../types';
import ExerciseHistoryModal from '../ExerciseHistoryModal';

function formatPrDate(dateStr: string, locale: Locale): string {
  const parsed = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return dateStr;
  return parsed.toLocaleDateString(getIntlLocale(locale), { day: 'numeric', month: 'short', year: 'numeric' });
}

function PrExerciseRow({
  entry,
  onSelect
}: {
  entry: ExercisePrEntry;
  onSelect: () => void;
}) {
  const { locale, t } = useT();
  const displayName = translateExerciseName(entry.exercise_name, locale, entry.exercise_id);
  const muscle = entry.primary_muscle ? translateMuscle(entry.primary_muscle, locale) : '';
  const { heaviestLoad, bestE1rm } = entry.prs;

  return (
    <button
      type="button"
      onClick={onSelect}
      className="w-full text-left px-3.5 py-3 flex items-center justify-between gap-3 hover:bg-surface-secondary/50 transition-colors cursor-pointer"
    >
      <div className="min-w-0 flex-1">
        <div className="text-xs sm:text-sm font-bold text-foreground truncate">{displayName}</div>
        <div className="text-[11px] text-muted mt-0.5 flex items-center gap-1.5 flex-wrap">
          {muscle && <span className="text-emerald-500 font-medium">{muscle}</span>}
          {muscle && <span aria-hidden="true">·</span>}
          <span className="tabular-nums">
            {entry.sessions_count} {entry.sessions_count === 1 ? t('sesión', 'session') : t('sesiones', 'sessions')}
          </span>
        </div>
      </div>

      <div className="flex items-center gap-4 shrink-0 text-right tabular-nums">
        {heaviestLoad && (
          <div>
            <div className="text-xs font-bold text-foreground">
              {heaviestLoad.weightKg} kg × {heaviestLoad.reps}
            </div>
            <div className="text-[10px] text-muted">{formatPrDate(heaviestLoad.date, locale)}</div>
          </div>
        )}
        {bestE1rm && (
          <div className="hidden sm:block">
            <div className="text-xs font-bold text-emerald-500">e1RM {bestE1rm.e1rmKg} kg</div>
            <div className="text-[10px] text-muted">{formatPrDate(bestE1rm.date, locale)}</div>
          </div>
        )}
        <ChevronRight className="w-4 h-4 text-muted shrink-0" aria-hidden="true" />
      </div>
    </button>
  );
}

export default function ExercisePrsView({ clientId }: { clientId: string }) {
  const { locale, t } = useT();
  const { data: entries = [], error, isLoading, mutate } = useSWR<ExercisePrEntry[]>(
    ['client_prs', clientId],
    () => getClientPrs(clientId),
    { revalidateOnFocus: false }
  );
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<{ id: string; name: string } | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return entries;
    return entries.filter((entry) => {
      const localName = translateExerciseName(entry.exercise_name, locale, entry.exercise_id).toLowerCase();
      return localName.includes(q) || entry.exercise_name.toLowerCase().includes(q);
    });
  }, [entries, query, locale]);

  if (isLoading && entries.length === 0) {
    return (
      <div role="status" aria-busy="true" className="space-y-2.5">
        <div className="skeleton-block h-10 w-full" />
        <div className="skeleton-block h-44 w-full" />
      </div>
    );
  }

  if (error && entries.length === 0) {
    return (
      <div role="alert" className="rounded-xl border border-rose-500/35 bg-surface p-6 text-center space-y-3">
        <AlertCircle className="w-6 h-6 text-rose-500 mx-auto" aria-hidden="true" />
        <p className="text-xs text-muted">{t('No se pudieron cargar los récords.', 'Could not load personal records.')}</p>
        <button
          type="button"
          onClick={() => void mutate()}
          className="h-9 px-3.5 rounded-lg border border-border bg-surface-secondary text-xs font-semibold text-foreground inline-flex items-center gap-1.5 cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{t('Reintentar', 'Retry')}</span>
        </button>
      </div>
    );
  }

  if (entries.length === 0) {
    return (
      <div className="rounded-xl border border-border bg-surface p-8 text-center">
        <Trophy className="w-6 h-6 text-muted mx-auto mb-2.5" aria-hidden="true" />
        <h3 className="text-sm font-bold text-foreground mb-1">
          {t('Sin récords personales todavía', 'No personal records yet')}
        </h3>
        <p className="text-xs text-muted max-w-sm mx-auto">
          {t(
            'Completa series en los entrenamientos diarios para ver automáticamente cargas máximas, 1RM estimado e historial por ejercicio.',
            'Complete sets during daily sessions to automatically track max loads, estimated 1RM, and exercise history.'
          )}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="relative max-w-xs">
        <Search className="w-4 h-4 text-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t('Filtrar ejercicio…', 'Filter exercise…')}
          aria-label={t('Filtrar ejercicios con récords', 'Filter exercise PRs')}
          className="w-full h-9 pl-9 pr-3 rounded-lg border border-border bg-surface text-xs text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/50"
        />
      </div>

      <div className="rounded-xl border border-border bg-surface divide-y divide-border overflow-hidden">
        {filtered.map((entry) => (
          <PrExerciseRow
            key={entry.exercise_id}
            entry={entry}
            onSelect={() => setSelected({ id: entry.exercise_id, name: entry.exercise_name })}
          />
        ))}
      </div>

      {selected && (
        <ExerciseHistoryModal
          isOpen
          onClose={() => setSelected(null)}
          clientId={clientId}
          exerciseId={selected.id}
          fallbackName={selected.name}
        />
      )}
    </div>
  );
}
