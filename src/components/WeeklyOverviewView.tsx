import { useState } from 'react';
import { ArrowRight, Calendar, CheckCircle2, Coffee, Plus } from 'lucide-react';
import { getIntlLocale, useT } from '../lib/i18n';
import { translateExerciseName, translateMuscle } from '../lib/i18nCatalog';
import { useWeekRoutinesList } from '../lib/useWorkoutData';
import { formatDateISO, getWeekDates } from '../lib/utils';
import type { DayWorkout, RoutineExercise } from '../types';

interface WeeklyOverviewViewProps {
  clientId: string;
  selectedDateStr: string;
  onSelectDate: (dateStr: string) => void;
  onSwitchToDailyView: () => void;
  onOpenPlanBuilder: () => void;
}

function summarizeDaySets(exercises: readonly RoutineExercise[]): { totalSets: number; doneSets: number } {
  let totalSets = 0;
  let doneSets = 0;
  for (const ex of exercises) {
    totalSets += ex.target_sets || 3;
    for (const sr of Object.values(ex.setResults ?? {})) {
      if (sr?.completed) doneSets++;
    }
  }
  return { totalSets, doneSets };
}

function resolveDayBorder(isSelected: boolean, isToday: boolean): string {
  if (isSelected) return 'border-emerald-500';
  return isToday ? 'border-emerald-500/45' : 'border-border hover:border-foreground/25';
}

function WeekDayBody({ dayWorkout }: { dayWorkout: DayWorkout | null | undefined }) {
  const { locale, t } = useT();
  if (!dayWorkout?.routine) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center text-center py-5 text-muted">
        <Coffee className="w-5 h-5 mb-1.5 opacity-60" aria-hidden="true" />
        <span className="text-xs font-bold text-foreground/80">{t('Día de descanso', 'Rest day')}</span>
      </div>
    );
  }
  const { routine, exercises } = dayWorkout;
  const translatedMuscles = routine.muscle_groups.map((m) => translateMuscle(m, locale));

  return (
    <div className="space-y-2 flex-1">
      <div>
        <h3 className="text-sm font-extrabold text-foreground line-clamp-1">{routine.routine_name}</h3>
        {translatedMuscles.length > 0 && (
          <p className="text-[11px] text-muted truncate mt-0.5">{translatedMuscles.join(', ')}</p>
        )}
      </div>
      <div className="space-y-1 pt-1">
        {exercises.slice(0, 4).map((ex) => {
          const rawName = ex.custom_name || ex.expandedExercise?.name || t('Ejercicio', 'Exercise');
          const label = translateExerciseName(rawName, locale, ex.exercise_id);
          return (
            <div key={ex.id} className="text-xs text-foreground/85 flex items-center justify-between gap-2">
              <span className="truncate">{label}</span>
              <span className="text-[11px] font-bold text-muted shrink-0 tabular-nums">
                {ex.target_sets}×{ex.target_reps}
              </span>
            </div>
          );
        })}
        {exercises.length > 4 && (
          <span className="text-[11px] text-emerald-500 font-bold block pt-0.5">
            +{exercises.length - 4} {t('más', 'more')}
          </span>
        )}
      </div>
    </div>
  );
}

function WeekDayFooterButton({
  hasRoutine,
  day,
  onOpenDay
}: {
  hasRoutine: boolean;
  day: { dayName: string; dayNum: number };
  onOpenDay: () => void;
}) {
  const { t } = useT();
  if (hasRoutine) {
    return (
      <button
        type="button"
        onClick={onOpenDay}
        aria-label={t(`Abrir rutina de ${day.dayName} ${day.dayNum}`, `Open workout for ${day.dayName} ${day.dayNum}`)}
        className="w-full h-9 px-3 rounded-lg bg-surface-secondary hover:bg-emerald-500 hover:text-slate-950 border border-border hover:border-emerald-500 text-xs font-bold text-foreground flex items-center justify-between transition-colors cursor-pointer"
      >
        <span>{t('Abrir Sesión', 'Open Session')}</span>
        <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
      </button>
    );
  }
  return (
    <button
      type="button"
      onClick={onOpenDay}
      aria-label={t(
        `Ir a ${day.dayName} ${day.dayNum} para asignar o iniciar sesión`,
        `Go to ${day.dayName} ${day.dayNum} to assign or start session`
      )}
      className="w-full h-9 px-3 rounded-lg border border-dashed border-border hover:border-emerald-500/50 text-xs font-bold text-muted hover:text-emerald-500 flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
    >
      <Plus className="w-3.5 h-3.5" aria-hidden="true" />
      <span>{t('Programar o iniciar', 'Schedule or start')}</span>
    </button>
  );
}

function WeekDayCard({
  day,
  dayWorkout,
  isSelected,
  isToday,
  onOpenDay
}: {
  day: { dateStr: string; dayName: string; dayNum: number };
  dayWorkout: DayWorkout | null | undefined;
  isSelected: boolean;
  isToday: boolean;
  onOpenDay: () => void;
}) {
  const { t } = useT();
  const hasRoutine = Boolean(dayWorkout?.routine);
  const { totalSets, doneSets } = summarizeDaySets(dayWorkout?.exercises ?? []);
  const dayDone = totalSets > 0 && doneSets >= totalSets;

  return (
    <article className={`rounded-xl border bg-surface p-3.5 flex flex-col justify-between gap-3 transition-colors ${resolveDayBorder(isSelected, isToday)}`}>
      <div className="flex items-center justify-between border-b border-border/70 pb-2">
        <div className="flex items-center gap-2">
          <span className="text-xs font-black uppercase tracking-wider text-muted">{day.dayName}</span>
          <span className="text-base font-black text-foreground tabular-nums">{day.dayNum}</span>
        </div>

        <div className="flex items-center gap-1.5">
          {hasRoutine && totalSets > 0 && (
            <span
              className={`text-[10px] font-bold px-1.5 py-0.5 rounded tabular-nums inline-flex items-center gap-1 ${
                dayDone ? 'bg-emerald-500 text-slate-950 font-black' : 'bg-surface-secondary text-muted'
              }`}
            >
              {dayDone && <CheckCircle2 className="w-3 h-3 stroke-[2.75]" aria-hidden="true" />}
              {doneSets}/{totalSets}
            </span>
          )}
          {isToday && (
            <span className="text-[10px] font-black uppercase px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-500 border border-emerald-500/30">
              {t('Hoy', 'Today')}
            </span>
          )}
        </div>
      </div>

      <WeekDayBody dayWorkout={dayWorkout} />

      <div className="pt-2 border-t border-border/70">
        <WeekDayFooterButton hasRoutine={hasRoutine} day={day} onOpenDay={onOpenDay} />
      </div>
    </article>
  );
}

export default function WeeklyOverviewView({
  clientId,
  selectedDateStr,
  onSelectDate,
  onSwitchToDailyView,
  onOpenPlanBuilder
}: WeeklyOverviewViewProps) {
  const { locale, t } = useT();
  const currentWeekDays = getWeekDates(selectedDateStr, locale);
  const { weekData } = useWeekRoutinesList(clientId, currentWeekDays.map((d) => d.dateStr));
  const [todayStr] = useState(() => formatDateISO(new Date()));

  const totalRoutinesInWeek = Object.values(weekData).filter((d) => Boolean(d?.routine)).length;
  const monthName = new Date(`${selectedDateStr}T00:00:00`).toLocaleDateString(getIntlLocale(locale), {
    month: 'long',
    year: 'numeric'
  });
  const activeDayLabel =
    totalRoutinesInWeek === 1 ? t('día activo', 'active day') : t('días activos', 'active days');

  return (
    <div className="space-y-3">
      <section
        aria-label={t('Resumen semanal', 'Weekly overview')}
        className="rounded-xl border border-border bg-surface px-3.5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-lg bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-500 shrink-0">
            <Calendar className="w-4 h-4" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-sm sm:text-base font-black font-heading text-foreground">
                {t('Resumen Semanal', 'Weekly Overview')}
              </h2>
              <span className="h-5 px-2 rounded-md bg-emerald-500 text-slate-950 text-[10px] font-black uppercase tracking-wider inline-flex items-center tabular-nums">
                {totalRoutinesInWeek} {activeDayLabel}
              </span>
            </div>
            <p className="text-xs text-muted mt-0.5 truncate">
              {t(
                `Semana del ${currentWeekDays[0]?.dayNum} al ${currentWeekDays[6]?.dayNum} de ${monthName}`,
                `Week of ${currentWeekDays[0]?.dayNum}-${currentWeekDays[6]?.dayNum}, ${monthName}`
              )}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onOpenPlanBuilder}
          aria-label={t('Crear o modificar plan de entrenamiento', 'Create or edit training plan')}
          className="h-8 px-3 rounded-lg border border-emerald-500/35 bg-emerald-500/10 hover:bg-emerald-500/18 text-emerald-500 font-bold text-xs inline-flex items-center justify-center gap-1.5 shrink-0 transition-colors cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5 stroke-[2.5]" aria-hidden="true" />
          <span>{t('Nuevo Plan', 'New Plan')}</span>
        </button>
      </section>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
        {currentWeekDays.map((day) => (
          <WeekDayCard
            key={day.dateStr}
            day={day}
            dayWorkout={weekData[day.dateStr]}
            isSelected={day.dateStr === selectedDateStr}
            isToday={day.dateStr === todayStr}
            onOpenDay={() => {
              onSelectDate(day.dateStr);
              onSwitchToDailyView();
            }}
          />
        ))}
      </div>
    </div>
  );
}
