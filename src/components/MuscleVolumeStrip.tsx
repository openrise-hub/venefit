import { BarChart3 } from 'lucide-react';
import { useT } from '../lib/i18n';
import { translateMuscle } from '../lib/i18nCatalog';
import type { MuscleVolumeItem } from '../types';

interface MuscleVolumeStripProps {
  items: readonly MuscleVolumeItem[];
  mode: 'progress' | 'planned';
  title?: string;
}

function resolveVolumeBarRatio(item: MuscleVolumeItem, mode: 'progress' | 'planned', maxPlanned: number): number {
  if (mode === 'planned') return Math.min(1, item.plannedSets / maxPlanned);
  if (item.plannedSets <= 0) return 0;
  return Math.min(1, item.completedSets / item.plannedSets);
}

export default function MuscleVolumeStrip({ items, mode, title }: MuscleVolumeStripProps) {
  const { locale, t } = useT();
  if (items.length === 0) return null;

  const totalPlanned = items.reduce((sum, item) => sum + item.plannedSets, 0);
  const totalCompleted = items.reduce((sum, item) => sum + item.completedSets, 0);
  const maxPlanned = Math.max(1, ...items.map((item) => item.plannedSets));

  const heading =
    title ??
    (mode === 'progress'
      ? t('Volumen semanal por grupo muscular', 'Weekly volume by muscle group')
      : t('Series semanales planificadas', 'Planned weekly sets by muscle'));

  return (
    <section
      aria-label={heading}
      className="rounded-xl border border-border bg-surface p-3 sm:p-3.5 space-y-2.5"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <BarChart3 className="w-3.5 h-3.5 text-emerald-500 shrink-0" aria-hidden="true" />
          <h3 className="text-xs font-bold text-foreground truncate">{heading}</h3>
        </div>
        <span className="text-[11px] font-semibold text-muted tabular-nums shrink-0">
          {mode === 'progress'
            ? `${totalCompleted}/${totalPlanned} ${t('series', 'sets')}`
            : `${totalPlanned} ${t('series/sem', 'sets/wk')}`}
        </span>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
        {items.map((item) => {
          const ratio = resolveVolumeBarRatio(item, mode, maxPlanned);
          const isComplete = mode === 'progress' && item.plannedSets > 0 && item.completedSets >= item.plannedSets;

          return (
            <div key={item.muscle} className="rounded-lg border border-border/70 bg-background/60 px-2.5 py-2 space-y-1.5">
              <div className="flex items-center justify-between gap-1.5">
                <span className="text-[11px] font-semibold text-foreground truncate">
                  {translateMuscle(item.muscle, locale)}
                </span>
                <span className={`text-[11px] font-bold tabular-nums shrink-0 ${isComplete ? 'text-emerald-500' : 'text-muted'}`}>
                  {mode === 'progress' ? `${item.completedSets}/${item.plannedSets}` : `${item.plannedSets}`}
                </span>
              </div>
              <div className="h-1 w-full rounded-full bg-surface-secondary overflow-hidden">
                <div
                  className="h-full w-full bg-emerald-500 origin-left transition-transform duration-200 ease-out"
                  style={{ transform: `scaleX(${Math.max(0, Math.min(1, ratio))})` }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
