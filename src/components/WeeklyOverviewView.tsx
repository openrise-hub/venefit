import { useMemo, useState } from 'react';
import { AlertCircle, Calendar, CheckCircle2, ChevronRight, Coffee, Copy, Plus, RotateCcw } from 'lucide-react';
import { computeWeeklyMuscleVolume } from '../../shared/analytics';
import { formatPlural, getIntlLocale, useT } from '../lib/i18n';
import { translateExerciseName, translateMuscle } from '../lib/i18nCatalog';
import { formatWeeklyPlanRecap } from '../lib/recapFormatter';
import { showToast } from '../lib/toastStore';
import { useWeekRoutinesList } from '../lib/useWorkoutData';
import { formatDateISO, getWeekDates } from '../lib/utils';
import type { DayWorkout, RoutineExercise } from '../types';
import { WeeklyOverviewSkeleton } from './LoadingSkeletons';
import MuscleVolumeStrip from './MuscleVolumeStrip';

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
        <h3 className="text-sm font-extrabold text-foreground line-clamp-1 [overflow-wrap:anywhere]">{routine.routine_name}</h3>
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

function WeekDayHeader({
  day,
  hasRoutine,
  totalSets,
  doneSets,
  isToday
}: {
  day: { dayName: string; dayNum: number };
  hasRoutine: boolean;
  totalSets: number;
  doneSets: number;
  isToday: boolean;
}) {
  const { t } = useT();
  const dayDone = totalSets > 0 && doneSets >= totalSets;
  return (
    <div className="w-full flex items-center justify-between border-b border-border/70 pb-2">
      <div className="flex items-center gap-2">
        <span className="text-xs font-semibold text-muted">{day.dayName}</span>
        <span className="text-base font-bold text-foreground tabular-nums">{day.dayNum}</span>
      </div>

      <div className="flex items-center gap-1.5">
        {hasRoutine && totalSets > 0 && (
          <span
            className={`text-[11px] font-semibold px-1.5 py-0.5 rounded tabular-nums inline-flex items-center gap-1 ${
              dayDone ? 'bg-emerald-500 text-slate-950 font-bold' : 'bg-surface-secondary text-muted'
            }`}
          >
            {dayDone && <CheckCircle2 className="w-3 h-3 stroke-[2.5]" aria-hidden="true" />}
            {doneSets}/{totalSets}
          </span>
        )}
        {isToday && (
          <span className="text-[11px] font-semibold px-1.5 py-0.5 rounded bg-emerald-500/12 text-emerald-500 border border-emerald-500/30">
            {t('Hoy', 'Today')}
          </span>
        )}
      </div>
    </div>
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
  const ariaLabel = hasRoutine
    ? t(`Abrir rutina de ${day.dayName} ${day.dayNum}`, `Open workout for ${day.dayName} ${day.dayNum}`)
    : t(
        `Ir a ${day.dayName} ${day.dayNum} para asignar o iniciar sesión`,
        `Go to ${day.dayName} ${day.dayNum} to assign or start session`
      );

  return (
    <button
      type="button"
      onClick={onOpenDay}
      aria-label={ariaLabel}
      className={`group w-full min-h-[44px] text-left rounded-xl border bg-surface p-3.5 flex flex-col justify-between gap-3 transition-colors hover:bg-surface-secondary/35 cursor-pointer ${resolveDayBorder(isSelected, isToday)}`}
    >
      <WeekDayHeader
        day={day}
        hasRoutine={hasRoutine}
        totalSets={totalSets}
        doneSets={doneSets}
        isToday={isToday}
      />

      <WeekDayBody dayWorkout={dayWorkout} />

      <div className="w-full pt-2 border-t border-border/70 flex items-center justify-between text-xs font-semibold">
        <span className={hasRoutine ? 'text-foreground group-hover:text-emerald-500 transition-colors' : 'text-muted group-hover:text-emerald-500 transition-colors'}>
          {hasRoutine ? t('Abrir sesión', 'Open session') : t('Programar o iniciar', 'Schedule or start')}
        </span>
        <ChevronRight className="w-4 h-4 text-muted group-hover:text-foreground shrink-0 transition-colors" aria-hidden="true" />
      </div>
    </button>
  );
}

function WeeklyErrorState({ message, onRetry }: { message: string; onRetry: () => void }) {
  const { t } = useT();
  return (
    <section role="alert" className="rounded-xl border border-rose-500/35 bg-surface p-7 text-center">
      <AlertCircle className="w-6 h-6 text-rose-500 mx-auto mb-2.5" aria-hidden="true" />
      <h3 className="text-base font-bold text-foreground mb-1 font-heading">
        {t('No se pudo cargar la semana', 'Could not load this week')}
      </h3>
      <p className="text-xs text-muted max-w-sm mx-auto mb-4 leading-relaxed">{message}</p>
      <button
        type="button"
        onClick={onRetry}
        className="h-10 px-4 rounded-lg border border-border bg-surface-secondary hover:border-foreground/30 text-foreground font-semibold text-xs inline-flex items-center gap-1.5 transition-colors cursor-pointer"
      >
        <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
        <span>{t('Reintentar', 'Retry')}</span>
      </button>
    </section>
  );
}

function resolveWeeklyErrorMessage(isError: unknown, fallback: string): string {
  return isError instanceof Error && isError.message ? isError.message : fallback;
}

function WeeklyOverviewHeader({
  totalRoutinesInWeek,
  dateRangeLabel,
  onCopyWeek,
  onOpenPlanBuilder
}: {
  totalRoutinesInWeek: number;
  dateRangeLabel: string;
  onCopyWeek: () => void;
  onOpenPlanBuilder: () => void;
}) {
  const { locale, t } = useT();
  const activeDayLabel = formatPlural(
    totalRoutinesInWeek,
    { es: ['día activo', 'días activos'], en: ['active day', 'active days'] },
    locale
  );

  return (
    <section
      aria-label={t('Resumen semanal', 'Weekly overview')}
      className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-1"
    >
      <div className="flex items-center gap-2.5 min-w-0">
        <Calendar className="w-4 h-4 text-emerald-500 shrink-0" aria-hidden="true" />
        <div className="min-w-0">
          <h2 className="text-sm sm:text-base font-bold font-heading text-foreground">
            {t('Resumen semanal', 'Weekly overview')}
          </h2>
          <p className="text-xs text-muted mt-0.5 truncate tabular-nums">
            {dateRangeLabel} · {activeDayLabel}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        {totalRoutinesInWeek > 0 && (
          <button
            type="button"
            onClick={onCopyWeek}
            aria-label={t('Copiar resumen semanal para WhatsApp', 'Copy weekly plan recap')}
            className="h-8 px-2.5 rounded-lg border border-border bg-surface-secondary hover:border-emerald-500/40 text-foreground/85 hover:text-emerald-500 font-semibold text-xs inline-flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Copy className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{t('Copiar semana', 'Copy week')}</span>
          </button>
        )}

        <button
          type="button"
          onClick={onOpenPlanBuilder}
          aria-label={t('Crear o modificar plan de entrenamiento', 'Create or edit training plan')}
          className="h-8 px-3 rounded-lg border border-emerald-500/35 bg-emerald-500/10 hover:bg-emerald-500/18 text-emerald-500 font-semibold text-xs inline-flex items-center justify-center gap-1.5 shrink-0 transition-colors cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5 stroke-[2.25]" aria-hidden="true" />
          <span>{t('Nuevo plan', 'New plan')}</span>
        </button>
      </div>
    </section>
  );
}

function WeeklyOverviewBody({
  isLoading,
  isError,
  weekData,
  currentWeekDays,
  selectedDateStr,
  todayStr,
  onSelectDate,
  onSwitchToDailyView,
  onRetry
}: {
  isLoading: boolean;
  isError: unknown;
  weekData: Record<string, DayWorkout | null>;
  currentWeekDays: ReturnType<typeof getWeekDates>;
  selectedDateStr: string;
  todayStr: string;
  onSelectDate: (dateStr: string) => void;
  onSwitchToDailyView: () => void;
  onRetry: () => void;
}) {
  const { t } = useT();
  const hasNoWeekData = Object.keys(weekData).length === 0;
  if (isLoading && hasNoWeekData) return <WeeklyOverviewSkeleton />;
  if (isError && hasNoWeekData) {
    const message = resolveWeeklyErrorMessage(
      isError,
      t('Revisa tu conexión e intenta de nuevo.', 'Check your connection and try again.')
    );
    return <WeeklyErrorState message={message} onRetry={onRetry} />;
  }
  return (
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
  const { weekData, isLoading, isError, mutateWeek } = useWeekRoutinesList(clientId, currentWeekDays.map((d) => d.dateStr));
  const [todayStr] = useState(() => formatDateISO(new Date()));

  const totalRoutinesInWeek = Object.values(weekData).filter((d) => Boolean(d?.routine)).length;
  const weeklyVolume = useMemo(() => {
    const items = Object.values(weekData).flatMap((day) =>
      (day?.exercises ?? []).map((ex) => ({
        primaryMuscle: ex.expandedExercise?.primary_muscle,
        plannedSets: ex.target_sets || 3,
        completedSets: Object.values(ex.setResults ?? {}).filter((sr) => sr?.completed).length
      }))
    );
    return computeWeeklyMuscleVolume(items);
  }, [weekData]);
  const monthName = new Date(`${selectedDateStr}T00:00:00`).toLocaleDateString(getIntlLocale(locale), {
    month: 'long',
    year: 'numeric'
  });
  const dateRangeLabel = t(
    `Semana del ${currentWeekDays[0]?.dayNum} al ${currentWeekDays[6]?.dayNum} de ${monthName}`,
    `Week of ${currentWeekDays[0]?.dayNum}-${currentWeekDays[6]?.dayNum}, ${monthName}`
  );

  return (
    <div className="space-y-3">
      <WeeklyOverviewHeader
        totalRoutinesInWeek={totalRoutinesInWeek}
        dateRangeLabel={dateRangeLabel}
        onCopyWeek={() => {
          const text = formatWeeklyPlanRecap({
            days: currentWeekDays.map((day) => {
              const w = weekData[day.dateStr];
              return {
                dateStr: day.dateStr,
                dayName: day.dayName,
                routineName: w?.routine.routine_name ?? null,
                exercises: (w?.exercises ?? []).map((ex) => ({
                  name: translateExerciseName(
                    ex.custom_name || ex.expandedExercise?.name || ex.exercise_id,
                    locale,
                    ex.exercise_id
                  ),
                  targetSets: ex.target_sets,
                  targetReps: ex.target_reps
                }))
              };
            }),
            locale
          });
          void navigator.clipboard.writeText(text).then(() => {
            showToast(t('Plan semanal copiado', 'Weekly plan copied'), 'success');
          });
        }}
        onOpenPlanBuilder={onOpenPlanBuilder}
      />

      <MuscleVolumeStrip items={weeklyVolume} mode="progress" />

      <WeeklyOverviewBody
        isLoading={isLoading}
        isError={isError}
        weekData={weekData}
        currentWeekDays={currentWeekDays}
        selectedDateStr={selectedDateStr}
        todayStr={todayStr}
        onSelectDate={onSelectDate}
        onSwitchToDailyView={onSwitchToDailyView}
        onRetry={() => void mutateWeek()}
      />
    </div>
  );
}
