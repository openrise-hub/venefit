import { useT } from '../lib/i18n';

const WEEK_DAY_KEYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] as const;
const SET_ROW_KEYS = ['s1', 's2', 's3'] as const;

function SkeletonExerciseShell() {
  return (
    <div className="rounded-xl border border-border bg-surface overflow-hidden">
      <div className="px-3 py-2.5 sm:px-4 sm:py-3 border-b border-border flex items-center justify-between gap-3">
        <div className="space-y-1.5 min-w-0 flex-1">
          <div className="skeleton-block h-4 w-44 max-w-[70%]" />
          <div className="skeleton-block h-3 w-32 max-w-[50%]" />
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <div className="skeleton-block h-8 w-14" />
          <div className="skeleton-block h-8 w-8" />
        </div>
      </div>
      <div className="divide-y divide-border/70">
        {SET_ROW_KEYS.map((rowKey) => (
          <div key={rowKey} className="px-3 py-2.5 sm:px-4 flex items-center justify-between gap-3">
            <div className="skeleton-block h-4 w-5" />
            <div className="skeleton-block h-9 w-24 sm:w-28" />
            <div className="skeleton-block h-9 w-12 sm:w-14" />
            <div className="skeleton-block h-9 w-14 sm:w-20" />
            <div className="skeleton-block h-9 w-9" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function WorkspaceSkeleton() {
  const { t } = useT();
  return (
    <div role="status" aria-busy="true" aria-label={t('Cargando clientes', 'Loading clients')} className="space-y-3">
      <div className="rounded-xl border border-border bg-surface px-3 py-2.5 sm:px-4 sm:py-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0 flex-1">
          <div className="skeleton-block w-9 h-9 shrink-0" />
          <div className="space-y-1.5 min-w-0 flex-1">
            <div className="skeleton-block h-4 w-36 max-w-[60%]" />
            <div className="skeleton-block h-3 w-48 max-w-[80%]" />
          </div>
        </div>
        <div className="skeleton-block h-8 w-28 hidden sm:block shrink-0" />
      </div>

      <div className="rounded-xl border border-border bg-surface p-2.5 sm:p-3 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="skeleton-block h-4 w-28" />
          <div className="skeleton-block h-8 w-44 max-w-[55%]" />
        </div>
        <div className="grid grid-cols-7 gap-1">
          {WEEK_DAY_KEYS.map((dayKey) => (
            <div key={dayKey} className="skeleton-block h-[54px] w-full" />
          ))}
        </div>
      </div>

      <SkeletonExerciseShell />
    </div>
  );
}

export function DailyWorkoutSkeleton() {
  const { t } = useT();
  return (
    <div role="status" aria-busy="true" aria-label={t('Cargando entrenamiento', 'Loading workout')} className="space-y-3">
      <div className="rounded-xl border border-border bg-surface overflow-hidden">
        <div className="h-1 w-full bg-surface-secondary" />
        <div className="px-3.5 py-3 flex items-center justify-between gap-3">
          <div className="space-y-1.5 min-w-0 flex-1">
            <div className="skeleton-block h-5 w-44 max-w-[70%]" />
            <div className="skeleton-block h-3 w-52 max-w-[85%]" />
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <div className="skeleton-block h-8 w-24 hidden sm:block" />
            <div className="skeleton-block h-8 w-24" />
          </div>
        </div>
      </div>

      <SkeletonExerciseShell />
      <SkeletonExerciseShell />
    </div>
  );
}

export function WeeklyOverviewSkeleton() {
  const { t } = useT();
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label={t('Cargando resumen semanal', 'Loading weekly overview')}
      className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3"
    >
      {WEEK_DAY_KEYS.map((dayKey) => (
        <div key={dayKey} className="rounded-xl border border-border bg-surface p-3.5 space-y-3">
          <div className="flex items-center justify-between border-b border-border/70 pb-2">
            <div className="skeleton-block h-4 w-16" />
            <div className="skeleton-block h-5 w-12" />
          </div>
          <div className="space-y-2 py-2">
            <div className="skeleton-block h-4 w-3/4" />
            <div className="skeleton-block h-3 w-full" />
            <div className="skeleton-block h-3 w-5/6" />
          </div>
          <div className="pt-2 border-t border-border/70">
            <div className="skeleton-block h-4 w-24" />
          </div>
        </div>
      ))}
    </div>
  );
}
