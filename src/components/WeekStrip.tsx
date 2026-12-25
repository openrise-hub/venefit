import { useCallback, useEffect, useState } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight, LayoutGrid, RotateCcw } from 'lucide-react';
import { getIntlLocale, useT } from '../lib/i18n';
import { formatDateISO, getWeekDates } from '../lib/utils';

interface WeekStripProps {
  selectedDateStr: string;
  onSelectDate: (dateStr: string) => void;
  viewMode?: 'daily' | 'weekly';
  onToggleViewMode?: (mode: 'daily' | 'weekly') => void;
  activeDates?: Record<string, boolean>;
}

const EMPTY_ACTIVE_DATES: Record<string, boolean> = {};
const EDITABLE_TAGS = new Set(['INPUT', 'TEXTAREA', 'SELECT']);

function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return EDITABLE_TAGS.has(target.tagName) || target.isContentEditable;
}

const DIRECT_SHORTCUTS: Record<string, 'prev' | 'next' | 'today'> = {
  '[': 'prev',
  ']': 'next',
  t: 'today',
  T: 'today'
};

const ALT_SHORTCUTS: Record<string, 'prev' | 'next'> = {
  ArrowLeft: 'prev',
  ArrowRight: 'next'
};

function resolveDateShortcut(e: KeyboardEvent): 'prev' | 'next' | 'today' | null {
  if (e.metaKey || e.ctrlKey) return null;
  if (e.altKey) return ALT_SHORTCUTS[e.key] ?? null;
  return DIRECT_SHORTCUTS[e.key] ?? null;
}

function resolveDayButtonClass(isSelected: boolean, isToday: boolean): string {
  if (isSelected) return 'bg-emerald-500 border-emerald-500 text-slate-950 font-bold';
  if (isToday) return 'bg-emerald-500/10 border-emerald-500/45 text-emerald-500 font-bold hover:bg-emerald-500/18';
  return 'bg-surface-secondary/50 border-transparent hover:border-border hover:bg-surface-secondary text-foreground/85';
}

export default function WeekStrip({
  selectedDateStr,
  onSelectDate,
  viewMode = 'daily',
  onToggleViewMode,
  activeDates = EMPTY_ACTIVE_DATES
}: WeekStripProps) {
  const { locale, t } = useT();
  const [todayStr] = useState(() => formatDateISO(new Date()));
  const currentWeek = getWeekDates(selectedDateStr, locale);

  const shiftDate = useCallback(
    (daysDelta: number) => {
      const current = new Date(`${selectedDateStr}T00:00:00`);
      current.setDate(current.getDate() + daysDelta);
      onSelectDate(formatDateISO(current));
    },
    [selectedDateStr, onSelectDate]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (isEditableElement(e.target)) return;
      const action = resolveDateShortcut(e);
      if (!action) return;
      e.preventDefault();
      if (action === 'prev') shiftDate(-1);
      else if (action === 'next') shiftDate(1);
      else onSelectDate(formatDateISO(new Date()));
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [shiftDate, onSelectDate]);

  const rawMonthName = new Date(`${selectedDateStr}T00:00:00`).toLocaleDateString(getIntlLocale(locale), {
    month: 'long',
    year: 'numeric'
  });
  const monthName = rawMonthName.charAt(0).toUpperCase() + rawMonthName.slice(1);

  return (
    <section aria-label={t('Selector de fecha y semana', 'Date and week selector')} className="mb-3 rounded-xl border border-border bg-surface p-2.5 sm:p-3 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-xs sm:text-sm font-bold tracking-tight text-foreground truncate font-heading">
            {monthName}
          </span>

          {selectedDateStr !== todayStr && (
            <button
              type="button"
              onClick={() => onSelectDate(todayStr)}
              aria-label={t('Ir al día de hoy', 'Jump to today')}
              title={t('Volver a hoy (tecla T)', 'Back to today (press T)')}
              className="h-7 px-2 rounded-md border border-emerald-500/35 bg-emerald-500/10 hover:bg-emerald-500/18 text-emerald-500 text-[11px] font-bold flex items-center gap-1 transition-colors cursor-pointer shrink-0"
            >
              <RotateCcw className="w-3 h-3" aria-hidden="true" />
              <span>{t('Hoy', 'Today')}</span>
            </button>
          )}
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          <label htmlFor="weekstrip-date" className="sr-only">
            {t('Seleccionar fecha', 'Select date')}
          </label>
          <input
            id="weekstrip-date"
            type="date"
            aria-label={t('Seleccionar fecha', 'Select date')}
            value={selectedDateStr}
            onChange={(e) => {
              if (e.target.value) onSelectDate(e.target.value);
            }}
            className="h-8 text-xs font-bold rounded-lg px-2 cursor-pointer border border-border bg-background text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/50 focus-visible:border-emerald-500 w-[124px] sm:w-auto tabular-nums"
          />

          <div className="flex items-center border border-border rounded-lg bg-background overflow-hidden">
            <button
              type="button"
              onClick={() => shiftDate(-7)}
              aria-label={t('Semana anterior', 'Previous week')}
              title={t('Semana anterior', 'Previous week')}
              className="w-8 h-8 flex items-center justify-center text-muted hover:text-foreground hover:bg-surface-secondary transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => shiftDate(7)}
              aria-label={t('Semana siguiente', 'Next week')}
              title={t('Semana siguiente', 'Next week')}
              className="w-8 h-8 flex items-center justify-center border-l border-border text-muted hover:text-foreground hover:bg-surface-secondary transition-colors cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          {onToggleViewMode && (
            <div role="group" aria-label={t('Modo de vista', 'View mode')} className="inline-flex items-center rounded-lg border border-border bg-background p-0.5 h-8">
              <button
                type="button"
                onClick={() => onToggleViewMode('daily')}
                aria-pressed={viewMode === 'daily'}
                className={`h-full px-2.5 rounded-md text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer ${
                  viewMode === 'daily' ? 'bg-emerald-500 text-slate-950 font-bold' : 'text-muted hover:text-foreground'
                }`}
              >
                <CalendarDays className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t('Día', 'Day')}</span>
              </button>
              <button
                type="button"
                onClick={() => onToggleViewMode('weekly')}
                aria-pressed={viewMode === 'weekly'}
                className={`h-full px-2.5 rounded-md text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer ${
                  viewMode === 'weekly' ? 'bg-emerald-500 text-slate-950 font-bold' : 'text-muted hover:text-foreground'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t('Semana', 'Week')}</span>
              </button>
            </div>
          )}
        </div>
      </div>

      <div role="region" aria-label={t('Días de la semana', 'Days of the week')} className="grid grid-cols-7 gap-1">
        {currentWeek.map((day) => {
          const isSelected = day.dateStr === selectedDateStr;
          const isToday = day.dateStr === todayStr;
          const hasWorkout = Boolean(activeDates[day.dateStr]);
          const todaySuffix = isToday ? t(', Hoy', ', Today') : '';
          const workoutSuffix = hasWorkout ? t(', con rutina programada', ', workout scheduled') : '';
          const selectedSuffix = isSelected ? t(', seleccionado', ', selected') : '';

          return (
            <button
              key={day.dateStr}
              type="button"
              onClick={() => onSelectDate(day.dateStr)}
              aria-current={isSelected ? 'date' : undefined}
              aria-label={`${day.dayName} ${day.dayNum} ${monthName}${todaySuffix}${workoutSuffix}${selectedSuffix}`}
              className={`w-full min-h-[54px] flex flex-col items-center justify-center py-1.5 px-0.5 rounded-lg border transition-colors active:scale-95 cursor-pointer text-center ${resolveDayButtonClass(isSelected, isToday)}`}
            >
              <span className="text-[11px] font-medium opacity-85 leading-none">{day.dayName}</span>
              <span className="text-sm font-bold mt-1 leading-none tabular-nums">{day.dayNum}</span>
              <span className="mt-1.5 h-1 flex items-center justify-center" aria-hidden="true">
                {hasWorkout && <span className={`w-4 h-0.5 rounded-full ${isSelected ? 'bg-slate-950' : 'bg-emerald-500'}`} />}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
