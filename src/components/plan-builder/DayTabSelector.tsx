import { memo, useMemo } from 'react';

export const DAYS_OF_WEEK = [
  { id: 1, name: 'Lunes', short: 'Lun' },
  { id: 2, name: 'Martes', short: 'Mar' },
  { id: 3, name: 'Miércoles', short: 'Mié' },
  { id: 4, name: 'Jueves', short: 'Jue' },
  { id: 5, name: 'Viernes', short: 'Vie' },
  { id: 6, name: 'Sábado', short: 'Sáb' },
  { id: 0, name: 'Domingo', short: 'Dom' }
];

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
  const sortedDays = useMemo(
    () => selectedDaysOfWeek.toSorted((a, b) => (a === 0 ? 7 : a) - (b === 0 ? 7 : b)),
    [selectedDaysOfWeek]
  );

  return (
    <div className="space-y-3">
      <div>
        <span className="text-xs font-bold text-foreground block mb-2">
          Días de la semana a entrenar
        </span>
        <div
          role="group"
          aria-label="Días de la semana a entrenar"
          className="grid grid-cols-7 gap-1.5 max-w-md"
        >
          {DAYS_OF_WEEK.map((d) => {
            const isSelected = selectedDaysOfWeek.includes(d.id);
            return (
              <button
                key={d.id}
                type="button"
                aria-pressed={isSelected}
                aria-label={`Entrenar los ${d.name}s`}
                onClick={() => onToggleDay(d.id)}
                className={`w-full h-10 rounded-lg text-xs font-black border transition-colors cursor-pointer flex items-center justify-center active:scale-95 ${
                  isSelected
                    ? 'bg-emerald-500 border-emerald-500 text-slate-950'
                    : 'bg-background border-border text-muted hover:text-foreground hover:border-foreground/30'
                }`}
              >
                {d.short}
              </button>
            );
          })}
        </div>
      </div>

      {!hideActiveTabs && onSelectActiveTab && sortedDays.length > 0 && (
        <div
          role="tablist"
          aria-label="Pestañas de días de rutina seleccionados"
          className="flex flex-wrap items-center gap-1 p-1 rounded-lg border border-border bg-surface-secondary/50 max-w-fit"
        >
          {sortedDays.map((dayId) => {
            const dayObj = DAYS_OF_WEEK.find((d) => d.id === dayId);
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
                <span>{dayObj ? dayObj.name : `Día ${dayId}`}</span>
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
      )}
    </div>
  );
}

export default memo(DayTabSelector);
