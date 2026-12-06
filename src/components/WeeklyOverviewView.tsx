import React from 'react';
import { Calendar, Coffee, ArrowRight, Plus, CheckCircle2 } from 'lucide-react';
import { useWeekRoutinesList } from '../lib/useWorkoutData';
import { getWeekDates, formatDateISO } from '../lib/utils';

interface WeeklyOverviewViewProps {
  clientId: string;
  selectedDateStr: string;
  onSelectDate: (dateStr: string) => void;
  onSwitchToDailyView: () => void;
  onOpenPlanBuilder: () => void;
}

export default function WeeklyOverviewView({
  clientId,
  selectedDateStr,
  onSelectDate,
  onSwitchToDailyView,
  onOpenPlanBuilder
}: WeeklyOverviewViewProps) {
  const currentWeekDays = getWeekDates(selectedDateStr);
  const weekDateStrings = currentWeekDays.map((d) => d.dateStr);
  const { weekData } = useWeekRoutinesList(clientId, weekDateStrings);
  const todayStr = formatDateISO(new Date());

  const totalRoutinesInWeek = Object.values(weekData).filter((d) => d && d.routine).length;
  const monthName = new Date(selectedDateStr + 'T00:00:00').toLocaleDateString('es-ES', {
    month: 'long',
    year: 'numeric'
  });

  return (
    <div className="space-y-3">
      {/* Compact Weekly Header Strip */}
      <section
        aria-label="Resumen semanal"
        className="rounded-xl border border-border bg-surface px-3.5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-lg bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-500 shrink-0">
            <Calendar className="w-4 h-4" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-sm sm:text-base font-black font-heading text-foreground">
                Resumen Semanal
              </h2>
              <span className="h-5 px-2 rounded-md bg-emerald-500 text-slate-950 text-[10px] font-black uppercase tracking-wider inline-flex items-center tabular-nums">
                {totalRoutinesInWeek} {totalRoutinesInWeek === 1 ? 'día activo' : 'días activos'}
              </span>
            </div>
            <p className="text-xs text-muted mt-0.5 truncate">
              Semana del {currentWeekDays[0]?.dayNum} al {currentWeekDays[6]?.dayNum} de {monthName}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onOpenPlanBuilder}
          aria-label="Crear o modificar plan de entrenamiento"
          className="h-8 px-3 rounded-lg border border-emerald-500/35 bg-emerald-500/10 hover:bg-emerald-500/18 text-emerald-500 font-bold text-xs inline-flex items-center justify-center gap-1.5 shrink-0 transition-colors cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5 stroke-[2.5]" aria-hidden="true" />
          <span>Nuevo Plan</span>
        </button>
      </section>

      {/* 7-Day Grid (Flat crisp cards, zero glow, no nested interactive controls) */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
        {currentWeekDays.map((day) => {
          const isSelected = day.dateStr === selectedDateStr;
          const isToday = day.dateStr === todayStr;
          const dayWorkout = weekData[day.dateStr];
          const hasRoutine = Boolean(dayWorkout && dayWorkout.routine);
          const exercises = dayWorkout?.exercises || [];

          let totalSets = 0;
          let doneSets = 0;
          exercises.forEach((ex) => {
            const count = ex.target_sets || 3;
            totalSets += count;
            if (ex.setResults) {
              Object.values(ex.setResults).forEach((sr) => {
                if (sr?.completed) doneSets++;
              });
            }
          });
          const dayDone = totalSets > 0 && doneSets >= totalSets;

          return (
            <article
              key={day.dateStr}
              className={`rounded-xl border bg-surface p-3.5 flex flex-col justify-between gap-3 transition-colors ${
                isSelected
                  ? 'border-emerald-500'
                  : isToday
                  ? 'border-emerald-500/45'
                  : 'border-border hover:border-foreground/25'
              }`}
            >
              {/* Day Header */}
              <div className="flex items-center justify-between border-b border-border/70 pb-2">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-black uppercase tracking-wider text-muted">
                    {day.dayName}
                  </span>
                  <span className="text-base font-black text-foreground tabular-nums">
                    {day.dayNum}
                  </span>
                </div>

                <div className="flex items-center gap-1.5">
                  {hasRoutine && totalSets > 0 && (
                    <span
                      className={`text-[10px] font-bold px-1.5 py-0.5 rounded tabular-nums inline-flex items-center gap-1 ${
                        dayDone
                          ? 'bg-emerald-500 text-slate-950 font-black'
                          : 'bg-surface-secondary text-muted'
                      }`}
                    >
                      {dayDone && <CheckCircle2 className="w-3 h-3 stroke-[2.75]" aria-hidden="true" />}
                      {doneSets}/{totalSets}
                    </span>
                  )}
                  {isToday && (
                    <span className="text-[10px] font-black uppercase px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-500 border border-emerald-500/30">
                      Hoy
                    </span>
                  )}
                </div>
              </div>

              {/* Day Body */}
              {hasRoutine && dayWorkout ? (
                <div className="space-y-2 flex-1">
                  <div>
                    <h3 className="text-sm font-extrabold text-foreground line-clamp-1">
                      {dayWorkout.routine.routine_name}
                    </h3>
                    {dayWorkout.routine.muscle_groups && dayWorkout.routine.muscle_groups.length > 0 && (
                      <p className="text-[11px] text-muted truncate mt-0.5">
                        {dayWorkout.routine.muscle_groups.join(', ')}
                      </p>
                    )}
                  </div>

                  {/* Exercise Preview List */}
                  <div className="space-y-1 pt-1">
                    {exercises.slice(0, 4).map((ex, i) => {
                      const exName =
                        ex.custom_name ||
                        ex.expandedExercise?.name ||
                        (typeof ex.exercise === 'object' ? (ex.exercise as any).name : 'Ejercicio');
                      return (
                        <div
                          key={ex.id || i}
                          className="text-xs text-foreground/85 flex items-center justify-between gap-2"
                        >
                          <span className="truncate">{exName}</span>
                          <span className="text-[11px] font-bold text-muted shrink-0 tabular-nums">
                            {ex.target_sets}×{ex.target_reps}
                          </span>
                        </div>
                      );
                    })}
                    {exercises.length > 4 && (
                      <span className="text-[11px] text-emerald-500 font-bold block pt-0.5">
                        +{exercises.length - 4} más
                      </span>
                    )}
                  </div>
                </div>
              ) : (
                <div className="flex-1 flex flex-col items-center justify-center text-center py-5 text-muted">
                  <Coffee className="w-5 h-5 mb-1.5 opacity-60" aria-hidden="true" />
                  <span className="text-xs font-bold text-foreground/80">Día de descanso</span>
                </div>
              )}

              {/* Explicit Footer Action Button */}
              <div className="pt-2 border-t border-border/70">
                {hasRoutine ? (
                  <button
                    type="button"
                    onClick={() => {
                      onSelectDate(day.dateStr);
                      onSwitchToDailyView();
                    }}
                    aria-label={`Abrir rutina de ${day.dayName} ${day.dayNum}`}
                    className="w-full h-9 px-3 rounded-lg bg-surface-secondary hover:bg-emerald-500 hover:text-slate-950 border border-border hover:border-emerald-500 text-xs font-bold text-foreground flex items-center justify-between transition-colors cursor-pointer"
                  >
                    <span>Abrir Sesión</span>
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      onSelectDate(day.dateStr);
                      onSwitchToDailyView();
                    }}
                    aria-label={`Ir a ${day.dayName} ${day.dayNum} para asignar o iniciar sesión`}
                    className="w-full h-9 px-3 rounded-lg border border-dashed border-border hover:border-emerald-500/50 text-xs font-bold text-muted hover:text-emerald-500 flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Programar o iniciar</span>
                  </button>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
