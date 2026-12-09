import { memo, useMemo } from 'react';
import { Check } from 'lucide-react';
import { getWeekdayLabel, getWeekdayOptions, useT } from '../../lib/i18n';

interface DayTabSelectorProps {
  selectedDaysOfWeek: number[];
  activeDayTab?: number;
  exerciseCounts?: Record<number, number>;
  onToggleDay: (dayId: number) => void;
  onSelectActiveTab?: (dayId: number) => void;
  hideActiveTabs?: boolean;
}

function DayTabSelector({
  selectedDaysOfWeek,
  activeDayTab,
  exerciseCounts,
  onToggleDay,
  onSelectActiveTab,
  hideActiveTabs = false
}: DayTabSelectorProps) {
  const { locale, t } = useT();
  const weekdays = getWeekdayOptions(locale);

  const sortedDays = useMemo(
    () => selectedDaysOfWeek.toSorted((a, b) => (a === 0 ? 7 : a) - (b === 0 ? 7 : b)),
    [selectedDaysOfWeek]
  );

  return (
    <div className="space-y-3.5">
      <div>
        <div className="flex items-baseline justify-between gap-2 mb-2">
          <span className="text-xs font-bold text-foreground">{t('Días de entrenamiento', 'Training days')}</span>
          <span className="text-[11px] text-muted">{t('Activa o desactiva días', 'Toggle active days')}</span>
        </div>
        <div role="group" aria-label={t('Días de la semana a entrenar', 'Weekly training days')} className="grid grid-cols-7 gap-1.5 max-w-md">
          {weekdays.map((d) => {
            const isSelected = selectedDaysOfWeek.includes(d.id);
            return (
              <button
                key={d.id}
                type="button"
                role="checkbox"
                aria-checked={isSelected}
                aria-label={t(`Entrenar los ${d.full}s`, `Train on ${d.full}s`)}
                onClick={() => onToggleDay(d.id)}
                className={`w-full h-11 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer flex flex-col items-center justify-center gap-0.5 active:scale-95 ${
                  isSelected
                    ? 'bg-emerald-500/15 border-emerald-500/60 text-emerald-600 dark:text-emerald-400 font-extrabold'
                    : 'bg-background border-border text-muted hover:text-foreground hover:border-foreground/30'
                }`}
              >
                <span>{d.short}</span>
                <span
                  className={`w-3.5 h-3.5 rounded flex items-center justify-center ${
                    isSelected ? 'bg-emerald-500 text-slate-950' : 'border border-border/80 bg-surface-secondary'
                  }`}
                  aria-hidden="true"
                >
                  {isSelected && <Check className="w-2.5 h-2.5 stroke-[3.5]" />}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {!hideActiveTabs && onSelectActiveTab && sortedDays.length > 0 && (
        <div className="space-y-1.5">
          <span className="text-xs font-bold text-foreground block">
            {t('Editando rutina del día:', 'Editing workout for:')}
          </span>
          <div
            role="tablist"
            aria-label={t('Pestañas de días de rutina seleccionados', 'Selected workout day tabs')}
            className="flex flex-wrap items-center gap-1 p-1 rounded-lg border border-border bg-surface-secondary/60 max-w-fit"
          >
            {sortedDays.map((dayId) => {
              const dayName = getWeekdayLabel(dayId, locale, true) || `${t('Día', 'Day')} ${dayId}`;
              const isActive = activeDayTab === dayId;
              const count = exerciseCounts?.[dayId];
              return (
                <button
                  key={dayId}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => onSelectActiveTab(dayId)}
                  className={`shrink-0 font-bold text-xs h-8 px-3 rounded-md transition-colors cursor-pointer flex items-center gap-1.5 ${
                    isActive
                      ? 'bg-emerald-500 text-slate-950 font-black'
                      : 'text-muted hover:text-foreground hover:bg-surface'
                  }`}
                >
                  <span>{dayName}</span>
                  {count !== undefined && (
                    <span
                      className={`text-[10px] font-black px-1.5 py-0.5 rounded tabular-nums leading-none ${
                        isActive ? 'bg-slate-950/15 text-slate-950' : 'bg-background text-muted'
                      }`}
                    >
                      {count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

export default memo(DayTabSelector);
