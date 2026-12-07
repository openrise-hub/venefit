import { useState, useEffect, useCallback } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  CalendarDays,
  LayoutGrid
} from 'lucide-react';
import { getWeekDates, formatDateISO } from '../lib/utils';

interface WeekStripProps {
  selectedDateStr: string;
  onSelectDate: (dateStr: string) => void;
  viewMode?: 'daily' | 'weekly';
  onToggleViewMode?: (mode: 'daily' | 'weekly') => void;
  activeDates?: Record<string, boolean>;
}

const EMPTY_ACTIVE_DATES: Record<string, boolean> = {};

export default function WeekStrip({
  selectedDateStr,
  onSelectDate,
  viewMode = 'daily',
  onToggleViewMode,
  activeDates = EMPTY_ACTIVE_DATES
}: WeekStripProps) {
  const [todayStr] = useState(() => formatDateISO(new Date()));
  const currentWeek = getWeekDates(selectedDateStr);

  const shiftDate = useCallback(
    (daysDelta: number) => {
      const current = new Date(selectedDateStr + 'T00:00:00');
      current.setDate(current.getDate() + daysDelta);
      onSelectDate(formatDateISO(current));
    },
    [selectedDateStr, onSelectDate]
  );

  // Unobtrusive PC keyboard shortcuts: [ / ] or Alt+Arrows to step days, T for today
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.metaKey || e.ctrlKey) return;

      if (e.key === '[' || (e.altKey && e.key === 'ArrowLeft')) {
        e.preventDefault();
        shiftDate(-1);
      } else if (e.key === ']' || (e.altKey && e.key === 'ArrowRight')) {
        e.preventDefault();
        shiftDate(1);
      } else if ((e.key === 't' || e.key === 'T') && !e.altKey) {
        e.preventDefault();
        onSelectDate(formatDateISO(new Date()));
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [shiftDate, onSelectDate]);

  const selectedDateObj = new Date(selectedDateStr + 'T00:00:00');
  const rawMonthName = selectedDateObj.toLocaleDateString('es-ES', {
    month: 'long',
    year: 'numeric'
  });
  const monthName = rawMonthName.charAt(0).toUpperCase() + rawMonthName.slice(1);

  return (
    <section
      aria-label="Selector de fecha y semana"
      className="mb-3 rounded-xl border border-border bg-surface p-2.5 sm:p-3 space-y-2.5"
    >
      {/* Row 1: Month + Quick Navigation + Inline View Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-xs sm:text-sm font-black tracking-tight text-foreground truncate font-heading">
            {monthName}
          </span>

          {selectedDateStr !== todayStr && (
            <button
              type="button"
              onClick={() => onSelectDate(todayStr)}
              aria-label="Ir al día de hoy"
              title="Volver a hoy (tecla T)"
              className="h-7 px-2 rounded-md border border-emerald-500/35 bg-emerald-500/10 hover:bg-emerald-500/18 text-emerald-500 text-[11px] font-bold flex items-center gap-1 transition-colors cursor-pointer shrink-0"
            >
              <RotateCcw className="w-3 h-3" aria-hidden="true" />
              <span>Hoy</span>
            </button>
          )}
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          <label htmlFor="weekstrip-date" className="sr-only">
            Seleccionar fecha
          </label>
          <input
            id="weekstrip-date"
            type="date"
            aria-label="Seleccionar fecha"
            value={selectedDateStr}
            onChange={(e) => {
              if (e.target.value) onSelectDate(e.target.value);
            }}
            className="h-8 text-xs font-bold rounded-lg px-2 cursor-pointer border border-border bg-background text-foreground focus:outline-none focus:border-emerald-500 w-[124px] sm:w-auto tabular-nums"
          />

          <div className="flex items-center border border-border rounded-lg bg-background overflow-hidden">
            <button
              type="button"
              onClick={() => shiftDate(-7)}
              aria-label="Semana anterior"
              title="Semana anterior"
              className="w-8 h-8 flex items-center justify-center text-muted hover:text-foreground hover:bg-surface-secondary transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => shiftDate(7)}
              aria-label="Semana siguiente"
              title="Semana siguiente"
              className="w-8 h-8 flex items-center justify-center border-l border-border text-muted hover:text-foreground hover:bg-surface-secondary transition-colors cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          {onToggleViewMode && (
            <div
              role="group"
              aria-label="Modo de vista"
              className="inline-flex items-center rounded-lg border border-border bg-background p-0.5 h-8"
            >
              <button
                type="button"
                onClick={() => onToggleViewMode('daily')}
                aria-pressed={viewMode === 'daily'}
                className={`h-full px-2.5 rounded-md text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer ${
                  viewMode === 'daily'
                    ? 'bg-emerald-500 text-slate-950 font-black'
                    : 'text-muted hover:text-foreground'
                }`}
              >
                <CalendarDays className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Día</span>
              </button>
              <button
                type="button"
                onClick={() => onToggleViewMode('weekly')}
                aria-pressed={viewMode === 'weekly'}
                className={`h-full px-2.5 rounded-md text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer ${
                  viewMode === 'weekly'
                    ? 'bg-emerald-500 text-slate-950 font-black'
                    : 'text-muted hover:text-foreground'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Semana</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Row 2: 7-Day Strip with crisp workout dot indicators (zero glow) */}
      <div
        role="region"
        aria-label="Días de la semana"
        className="grid grid-cols-7 gap-1"
      >
        {currentWeek.map((day) => {
          const isSelected = day.dateStr === selectedDateStr;
          const isToday = day.dateStr === todayStr;
          const hasWorkout = Boolean(activeDates[day.dateStr]);

          return (
            <button
              key={day.dateStr}
              type="button"
              onClick={() => onSelectDate(day.dateStr)}
              aria-current={isSelected ? 'date' : undefined}
              aria-label={`${day.dayName} ${day.dayNum} de ${monthName}${isToday ? ', Hoy' : ''}${hasWorkout ? ', con rutina programada' : ''}${isSelected ? ', seleccionado' : ''}`}
              className={`w-full min-h-[54px] flex flex-col items-center justify-center py-1.5 px-0.5 rounded-lg border transition-colors active:scale-95 cursor-pointer text-center ${
                isSelected
                  ? 'bg-emerald-500 border-emerald-500 text-slate-950 font-black'
                  : isToday
                  ? 'bg-emerald-500/10 border-emerald-500/45 text-emerald-500 font-bold hover:bg-emerald-500/18'
                  : 'bg-surface-secondary/50 border-transparent hover:border-border hover:bg-surface-secondary text-foreground/85'
              }`}
            >
              <span className="text-[10px] font-bold uppercase tracking-wider opacity-80 leading-none">
                {day.dayName}
              </span>
              <span className="text-sm font-black mt-1 leading-none tabular-nums">
                {day.dayNum}
              </span>
              <span className="mt-1.5 h-1.5 flex items-center justify-center" aria-hidden="true">
                {hasWorkout && (
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      isSelected ? 'bg-slate-950' : 'bg-emerald-500'
                    }`}
                  />
                )}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
