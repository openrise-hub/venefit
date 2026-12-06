import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { Plus, CalendarX, Timer, Play, CheckCircle2 } from 'lucide-react';
import {
  saveSetResult,
  updateExerciseSortOrder,
  updateRoutineExercise,
  addExerciseToRoutine,
  deleteRoutineExercise,
  createAdHocDayRoutine
} from '../lib/api';
import { useRoutineForDay } from '../lib/useWorkoutData';
import { convertWeight } from '../lib/utils';
import RestTimer from './RestTimer';
import ExerciseCard from './ExerciseCard';
import ExerciseSelectorModal from './ExerciseSelectorModal';
import { RoutineExercise } from '../types';

const AUTO_REST_KEY = 'venefit_auto_rest_timer';

interface DailyWorkoutViewProps {
  clientId: string;
  dateStr: string;
  onOpenPlanBuilder: () => void;
  onRoutineMutated?: () => void;
}

function parseFirstRepTarget(targetReps?: string): string {
  if (!targetReps) return '';
  const match = String(targetReps).match(/\d+/);
  return match ? match[0] : '';
}

export default function DailyWorkoutView({
  clientId,
  dateStr,
  onOpenPlanBuilder,
  onRoutineMutated
}: DailyWorkoutViewProps) {
  const { routineData, exercisesList: fetchedExercises, isLoading, mutate } = useRoutineForDay(clientId, dateStr);
  const [exercisesList, setExercisesList] = useState<RoutineExercise[]>([]);
  const [setsState, setSetsState] = useState<Record<string, any>>({});
  const [activeTimer, setActiveTimer] = useState<{ seconds: number; label?: string; triggerId: number } | null>(null);
  const [isExerciseSelectorOpen, setIsExerciseSelectorOpen] = useState(false);
  const [startingSession, setStartingSession] = useState(false);
  const [autoRestEnabled, setAutoRestEnabled] = useState<boolean>(() => {
    try {
      return localStorage.getItem(AUTO_REST_KEY) === 'true';
    } catch {
      return false;
    }
  });

  const lastSyncSignatureRef = useRef<string>('');
  const setsStateRef = useRef<Record<string, any>>({});
  const debounceTimersRef = useRef<Record<string, ReturnType<typeof setTimeout>>>({});

  useEffect(() => {
    return () => {
      Object.values(debounceTimersRef.current).forEach((t) => clearTimeout(t));
    };
  }, []);

  const toggleAutoRest = useCallback(() => {
    setAutoRestEnabled((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(AUTO_REST_KEY, String(next));
      } catch {}
      return next;
    });
  }, []);

  useEffect(() => {
    if (fetchedExercises && fetchedExercises.length > 0) {
      const currentSignature = `${dateStr}_${routineData?.id || ''}_${fetchedExercises
        .map((e) => `${e.id}_${e.custom_name || ''}_${e.target_sets}_${e.target_weight}_${e.target_reps}_${e.target_rir}_${e.notes || ''}`)
        .join('|')}`;

      if (lastSyncSignatureRef.current !== currentSignature) {
        lastSyncSignatureRef.current = currentSignature;
        setExercisesList(fetchedExercises);

        setSetsState((prevSets) => {
          const newSets: Record<string, any> = { ...prevSets };
          fetchedExercises.forEach((ex) => {
            if (!newSets[ex.id]) {
              newSets[ex.id] = {};
            }
            const numSets = ex.target_sets || 3;
            for (let s = 1; s <= numSets; s++) {
              const existing = ex.setResults ? ex.setResults[s] : null;
              if (!newSets[ex.id][s]) {
                const prevSet = s > 1 ? newSets[ex.id][s - 1] : null;
                const resolvedRir = existing
                  ? (existing.actual_rir ?? existing.rir ?? ex.target_rir ?? 2)
                  : (ex.target_rir ?? 2);
                newSets[ex.id][s] = {
                  reps: existing ? existing.completed_reps : '',
                  weight: existing
                    ? existing.weight_used
                    : prevSet?.weight !== '' && prevSet?.weight != null
                    ? prevSet.weight
                    : ex.target_weight || '',
                  unit: existing ? existing.weight_unit : prevSet?.unit || ex.weight_unit || 'kg',
                  rir: resolvedRir,
                  actual_rir: resolvedRir,
                  set_type: existing
                    ? existing.set_type
                    : ex.technique === 'dropset' && s === numSets
                    ? 'dropset'
                    : 'normal',
                  completed: existing ? existing.completed : false
                };
              }
            }
          });
          setsStateRef.current = newSets;
          return newSets;
        });
      }
    } else if (!isLoading && fetchedExercises && fetchedExercises.length === 0) {
      if (lastSyncSignatureRef.current !== 'empty') {
        lastSyncSignatureRef.current = 'empty';
        setExercisesList([]);
        setSetsState({});
        setsStateRef.current = {};
      }
    }
  }, [fetchedExercises, routineData, isLoading, dateStr]);

  const persistSetResult = useCallback(
    async (routineExId: string, date: string, setNum: number, setData: any) => {
      if (!setData) return;
      try {
        await saveSetResult({
          routine_exercise_id: routineExId,
          date,
          set_number: setNum,
          set_type: setData.set_type || 'normal',
          completed_reps: setData.reps,
          weight_used: setData.weight,
          weight_unit: setData.unit,
          actual_rir: setData.rir,
          completed: setData.completed === true
        });
        mutate();
      } catch (e) {
        console.error('[DailyWorkoutView:persistSetResult]', e);
      }
    },
    [mutate]
  );

  const handleStartRestTimer = useCallback((seconds: number, label?: string) => {
    setActiveTimer({ seconds, label, triggerId: Date.now() });
  }, []);

  const handleSetChange = useCallback(
    (routineExId: string, setNum: number, key: string, value: any) => {
      const prevAll = setsStateRef.current;
      const currentExSets = prevAll[routineExId] || {};
      const currentSet = currentExSets[setNum] || {};
      const exMeta = exercisesList.find((e) => e.id === routineExId);

      let updatedSet: any;
      if (key === 'rir') {
        const parsedRir = value === '' || value == null ? 2 : parseInt(String(value), 10);
        const safeRir = Number.isNaN(parsedRir) ? 2 : parsedRir;
        updatedSet = { ...currentSet, rir: safeRir, actual_rir: safeRir };
      } else if (key === 'completed' && value === true) {
        // One-tap smart prefill: if trainer marks set complete without typing reps, prefill from previous set or prescribed target
        let nextReps = currentSet.reps;
        if (nextReps === '' || nextReps == null) {
          const prevSetReps = setNum > 1 ? currentExSets[setNum - 1]?.reps : '';
          nextReps =
            prevSetReps !== '' && prevSetReps != null
              ? prevSetReps
              : parseFirstRepTarget(exMeta?.target_reps);
        }
        updatedSet = { ...currentSet, reps: nextReps, completed: true };
      } else {
        updatedSet = { ...currentSet, [key]: value };
      }

      const nextAll = {
        ...prevAll,
        [routineExId]: {
          ...currentExSets,
          [setNum]: updatedSet
        }
      };

      setsStateRef.current = nextAll;
      setSetsState(nextAll);

      const timerKey = `${routineExId}_${setNum}`;

      if (key === 'completed') {
        if (debounceTimersRef.current[timerKey]) {
          clearTimeout(debounceTimersRef.current[timerKey]);
          delete debounceTimersRef.current[timerKey];
        }
        persistSetResult(routineExId, dateStr, setNum, updatedSet);

        if (value === true && autoRestEnabled && exMeta) {
          const label = exMeta.custom_name || exMeta.expandedExercise?.name || 'Descanso';
          handleStartRestTimer(exMeta.target_rest_sec || 90, label);
        }
        return;
      }

      if (key === 'rir') {
        if (debounceTimersRef.current[timerKey]) {
          clearTimeout(debounceTimersRef.current[timerKey]);
          delete debounceTimersRef.current[timerKey];
        }
        persistSetResult(routineExId, dateStr, setNum, updatedSet);
        return;
      }

      if (key === 'weight' || key === 'reps') {
        if (debounceTimersRef.current[timerKey]) {
          clearTimeout(debounceTimersRef.current[timerKey]);
        }
        debounceTimersRef.current[timerKey] = setTimeout(() => {
          const latestSet = setsStateRef.current[routineExId]?.[setNum];
          if (latestSet) {
            persistSetResult(routineExId, dateStr, setNum, latestSet);
          }
          delete debounceTimersRef.current[timerKey];
        }, 650);
      }
    },
    [dateStr, persistSetResult, exercisesList, autoRestEnabled, handleStartRestTimer]
  );

  const handleSetBlur = useCallback(
    (routineExId: string, setNum: number) => {
      const timerKey = `${routineExId}_${setNum}`;
      if (debounceTimersRef.current[timerKey]) {
        clearTimeout(debounceTimersRef.current[timerKey]);
        delete debounceTimersRef.current[timerKey];
      }
      const currentSet = setsStateRef.current[routineExId]?.[setNum];
      if (currentSet) {
        persistSetResult(routineExId, dateStr, setNum, currentSet);
      }
    },
    [dateStr, persistSetResult]
  );

  const toggleUnitForSet = useCallback(
    (routineExId: string, setNum: number) => {
      const prevAll = setsStateRef.current;
      const currentSet = prevAll[routineExId]?.[setNum];
      if (!currentSet) return;

      const newUnit = currentSet.unit === 'kg' ? 'lb' : 'kg';
      const convertedWeight = convertWeight(currentSet.weight, currentSet.unit, newUnit);

      const updatedSet = {
        ...currentSet,
        unit: newUnit,
        weight: convertedWeight
      };

      const nextAll = {
        ...prevAll,
        [routineExId]: {
          ...prevAll[routineExId],
          [setNum]: updatedSet
        }
      };

      setsStateRef.current = nextAll;
      setSetsState(nextAll);

      const timerKey = `${routineExId}_${setNum}`;
      if (debounceTimersRef.current[timerKey]) {
        clearTimeout(debounceTimersRef.current[timerKey]);
        delete debounceTimersRef.current[timerKey];
      }

      persistSetResult(routineExId, dateStr, setNum, updatedSet);
    },
    [dateStr, persistSetResult]
  );

  const handleUpdateExerciseTarget = useCallback(
    async (routineExId: string, updates: Partial<RoutineExercise>, options?: { silent?: boolean }) => {
      await updateRoutineExercise(routineExId, updates, options);
      lastSyncSignatureRef.current = '';
      mutate();
    },
    [mutate]
  );

  const moveExercise = useCallback(
    async (fromIndex: number, toIndex: number) => {
      if (toIndex < 0 || toIndex >= exercisesList.length) return;
      const newList = [...exercisesList];
      const moved = newList.splice(fromIndex, 1)[0];
      newList.splice(toIndex, 0, moved);

      setExercisesList(newList);

      if (routineData) {
        try {
          await updateExerciseSortOrder(routineData.id, newList);
          mutate();
        } catch (e) {
          console.error(e);
        }
      }
    },
    [exercisesList, routineData, mutate]
  );

  const handleStartAdHocSession = useCallback(async () => {
    try {
      setStartingSession(true);
      const created = await createAdHocDayRoutine(clientId, dateStr, 'Sesión Libre');
      if (created) {
        lastSyncSignatureRef.current = '';
        await mutate();
        onRoutineMutated?.();
        setIsExerciseSelectorOpen(true);
      }
    } finally {
      setStartingSession(false);
    }
  }, [clientId, dateStr, mutate, onRoutineMutated]);

  const handleAddExercisesToRoutine = useCallback(
    async (selectedExercises: any[]) => {
      if (selectedExercises.length === 0) return;
      try {
        let targetRoutineId = routineData?.id;
        if (!targetRoutineId) {
          const created = await createAdHocDayRoutine(clientId, dateStr, 'Sesión Libre');
          targetRoutineId = created?.id;
        }
        if (!targetRoutineId) return;

        for (const ex of selectedExercises) {
          await addExerciseToRoutine(targetRoutineId, ex.id);
        }
        lastSyncSignatureRef.current = '';
        mutate();
        onRoutineMutated?.();
      } catch (err) {
        console.error('[DailyWorkoutView:handleAddExercises]', err);
      }
    },
    [routineData, clientId, dateStr, mutate, onRoutineMutated]
  );

  const handleRemoveExercise = useCallback(
    async (routineExId: string) => {
      try {
        await deleteRoutineExercise(routineExId);
        lastSyncSignatureRef.current = '';
        mutate();
        onRoutineMutated?.();
      } catch (err) {
        console.error('[DailyWorkoutView:handleRemoveExercise]', err);
      }
    },
    [mutate, onRoutineMutated]
  );

  const handleDragStart = useCallback((e: React.DragEvent, index: number) => {
    e.dataTransfer.setData('text/plain', index.toString());
  }, []);

  const handleDrop = useCallback(
    (e: React.DragEvent, toIndex: number) => {
      e.preventDefault();
      const fromIndex = parseInt(e.dataTransfer.getData('text/plain'), 10);
      if (!isNaN(fromIndex)) {
        moveExercise(fromIndex, toIndex);
      }
    },
    [moveExercise]
  );

  // Compute group sub-indexes (e.g. A1, A2, B1...)
  const exerciseGroupLabels = useMemo(() => {
    const groupCounters: Record<string, number> = {};
    const labels: Record<string, string> = {};

    exercisesList.forEach((ex) => {
      if (ex.group_tag) {
        const tag = ex.group_tag.toUpperCase();
        groupCounters[tag] = (groupCounters[tag] || 0) + 1;
        labels[ex.id] = `${tag}${groupCounters[tag]}`;
      }
    });

    return labels;
  }, [exercisesList]);

  // Live session completion and tonnage stats
  const sessionStats = useMemo(() => {
    let totalSets = 0;
    let completedSets = 0;
    let totalVolumeKg = 0;

    exercisesList.forEach((ex) => {
      const count = ex.target_sets || 3;
      totalSets += count;
      const exSets = setsState[ex.id] || {};
      for (let s = 1; s <= count; s++) {
        const row = exSets[s];
        if (row?.completed) {
          completedSets++;
          const weight = parseFloat(String(row.weight ?? 0)) || 0;
          const reps = parseInt(String(row.reps ?? 0), 10) || 0;
          const weightInKg = row.unit === 'lb' ? weight / 2.20462 : weight;
          totalVolumeKg += weightInKg * reps;
        }
      }
    });

    const pct = totalSets > 0 ? Math.round((completedSets / totalSets) * 100) : 0;
    return {
      totalSets,
      completedSets,
      pct,
      totalVolumeKg: Math.round(totalVolumeKg)
    };
  }, [exercisesList, setsState]);

  if (isLoading && exercisesList.length === 0) {
    return (
      <div className="space-y-3" role="status" aria-busy="true" aria-label="Cargando entrenamiento">
        <div className="h-16 rounded-xl border border-border bg-surface animate-pulse" />
        <div className="h-52 rounded-xl border border-border bg-surface animate-pulse" />
        <div className="h-52 rounded-xl border border-border bg-surface animate-pulse" />
      </div>
    );
  }

  if (!routineData || exercisesList.length === 0) {
    return (
      <>
        <section
          aria-label="Sin rutina programada"
          className="rounded-xl border border-border bg-surface p-7 sm:p-9 text-center"
        >
          <div className="w-11 h-11 rounded-xl border border-border bg-surface-secondary flex items-center justify-center text-emerald-500 mx-auto mb-3">
            <CalendarX className="w-5 h-5" aria-hidden="true" />
          </div>
          <h2 className="text-base font-black text-foreground mb-1 font-heading">
            {routineData ? 'Sesión sin ejercicios' : 'Día sin rutina asignada'}
          </h2>
          <p className="text-xs max-w-sm mx-auto mb-5 text-muted leading-relaxed">
            {routineData
              ? 'Agrega ejercicios al instante para registrar esta sesión hoy.'
              : 'Inicia una sesión libre solo para hoy o crea un mesociclo replicado.'}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2">
            {routineData ? (
              <button
                type="button"
                onClick={() => setIsExerciseSelectorOpen(true)}
                className="h-10 px-4 rounded-lg bg-emerald-500 hover:bg-emerald-400 active:scale-95 text-slate-950 font-black text-xs inline-flex items-center gap-1.5 transition-transform cursor-pointer"
              >
                <Plus className="w-4 h-4 stroke-[2.75]" aria-hidden="true" />
                <span>Agregar Ejercicios Hoy</span>
              </button>
            ) : (
              <button
                type="button"
                disabled={startingSession}
                onClick={handleStartAdHocSession}
                className="h-10 px-4 rounded-lg bg-emerald-500 hover:bg-emerald-400 active:scale-95 disabled:opacity-60 text-slate-950 font-black text-xs inline-flex items-center gap-1.5 transition-transform cursor-pointer"
              >
                <Play className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                <span>{startingSession ? 'Iniciando...' : 'Iniciar Sesión Hoy'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={onOpenPlanBuilder}
              className="h-10 px-4 rounded-lg border border-border bg-surface-secondary hover:border-foreground/30 text-foreground font-bold text-xs inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>Crear Mesociclo</span>
            </button>
          </div>
        </section>

        {isExerciseSelectorOpen && (
          <ExerciseSelectorModal
            isOpen={isExerciseSelectorOpen}
            onClose={() => setIsExerciseSelectorOpen(false)}
            onAddExercises={handleAddExercisesToRoutine}
          />
        )}
      </>
    );
  }

  const isSessionComplete = sessionStats.totalSets > 0 && sessionStats.completedSets === sessionStats.totalSets;

  return (
    <div className="space-y-3">
      {/* Compact Session Progress Header (Zero Glow) */}
      <section
        aria-label="Resumen de la sesión de hoy"
        className="rounded-xl border border-border bg-surface overflow-hidden"
      >
        {/* Crisp 2px progress hairline */}
        <div className="h-1 w-full bg-surface-secondary">
          <div
            className="h-full bg-emerald-500 transition-[width] duration-300"
            style={{ width: `${sessionStats.pct}%` }}
          />
        </div>

        <div className="px-3.5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-base sm:text-lg font-black tracking-tight font-heading text-foreground truncate">
                {routineData.routine_name}
              </h2>
              {isSessionComplete && (
                <span className="inline-flex items-center gap-1 h-5 px-2 rounded-md bg-emerald-500 text-slate-950 text-[10px] font-black uppercase tracking-wider">
                  <CheckCircle2 className="w-3 h-3 stroke-[2.75]" aria-hidden="true" />
                  <span>Completa</span>
                </span>
              )}
            </div>
            <div className="flex items-center flex-wrap gap-x-2 gap-y-0.5 mt-0.5 text-[11px] sm:text-xs text-muted">
              <span className="font-semibold text-foreground/90 tabular-nums">
                {sessionStats.completedSets}/{sessionStats.totalSets} series ({sessionStats.pct}%)
              </span>
              {sessionStats.totalVolumeKg > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums font-semibold text-emerald-500">
                    {sessionStats.totalVolumeKg.toLocaleString('es-ES')} kg vol.
                  </span>
                </>
              )}
              {routineData.muscle_groups && routineData.muscle_groups.length > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="truncate">{routineData.muscle_groups.join(', ')}</span>
                </>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              role="switch"
              aria-checked={autoRestEnabled}
              onClick={toggleAutoRest}
              title="Iniciar temporizador automáticamente al completar una serie"
              className={`h-8 px-2.5 rounded-lg border text-[11px] font-bold flex items-center gap-1.5 transition-colors cursor-pointer ${
                autoRestEnabled
                  ? 'bg-emerald-500/12 border-emerald-500/40 text-emerald-500'
                  : 'bg-surface-secondary border-border text-muted hover:text-foreground'
              }`}
            >
              <Timer className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Auto-descanso</span>
            </button>

            <button
              type="button"
              onClick={() => setIsExerciseSelectorOpen(true)}
              aria-label="Agregar ejercicio a esta rutina"
              className="h-8 px-3 rounded-lg bg-emerald-500 hover:bg-emerald-400 active:scale-95 text-slate-950 font-black text-xs flex items-center gap-1 transition-transform cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5 stroke-[2.75]" aria-hidden="true" />
              <span>Ejercicio</span>
            </button>
          </div>
        </div>
      </section>

      {/* Exercises Stack */}
      <div className="space-y-3">
        {exercisesList.map((exItem, exIdx) => (
          <ExerciseCard
            key={exItem.id}
            exItem={exItem}
            exIdx={exIdx}
            exSets={setsState[exItem.id] || {}}
            totalExercises={exercisesList.length}
            groupLabel={exerciseGroupLabels[exItem.id]}
            onSetChange={handleSetChange}
            onSetBlur={handleSetBlur}
            onToggleUnit={toggleUnitForSet}
            onStartRestTimer={handleStartRestTimer}
            onMoveExercise={moveExercise}
            onDragStart={handleDragStart}
            onDrop={handleDrop}
            onUpdateTarget={handleUpdateExerciseTarget}
            onRemoveExercise={handleRemoveExercise}
          />
        ))}

        {/* Quick Add Exercise Footer */}
        <button
          type="button"
          onClick={() => setIsExerciseSelectorOpen(true)}
          aria-label="Agregar ejercicio a la rutina de hoy"
          className="w-full h-11 rounded-xl border border-dashed border-border hover:border-emerald-500/60 hover:bg-surface text-muted hover:text-emerald-500 font-bold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          <span>Agregar ejercicio solo para hoy</span>
        </button>
      </div>

      {isExerciseSelectorOpen && (
        <ExerciseSelectorModal
          isOpen={isExerciseSelectorOpen}
          onClose={() => setIsExerciseSelectorOpen(false)}
          onAddExercises={handleAddExercisesToRoutine}
        />
      )}

      {activeTimer && (
        <RestTimer
          initialSeconds={activeTimer.seconds}
          exerciseLabel={activeTimer.label}
          triggerId={activeTimer.triggerId}
          onClose={() => setActiveTimer(null)}
        />
      )}
    </div>
  );
}
