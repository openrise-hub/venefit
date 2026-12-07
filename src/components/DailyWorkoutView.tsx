import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CalendarX, Check, CheckCircle2, Edit3, Play, Plus, Timer, X } from 'lucide-react';
import {
  addExerciseToRoutine,
  createAdHocDayRoutine,
  deleteRoutineExercise,
  renameRoutine,
  saveSetResult,
  updateExerciseSortOrder,
  updateRoutineExercise
} from '../lib/api';
import { useRoutineForDay } from '../lib/useWorkoutData';
import { convertWeight } from '../lib/utils';
import RestTimer from './RestTimer';
import ExerciseCard, { SetRowDraft } from './ExerciseCard';
import ExerciseSelectorModal from './ExerciseSelectorModal';
import { DayWorkoutState, Exercise, RoutineExercise, SetFieldUpdate } from '../types';

const AUTO_REST_KEY = 'venefit_auto_rest_timer';

interface DailyWorkoutViewProps {
  clientId: string;
  dateStr: string;
  onOpenPlanBuilder: () => void;
  onRoutineMutated?: () => void;
}

type SetsMap = Record<string, Record<number, SetRowDraft>>;

function parseFirstRepTarget(targetReps?: string): string {
  const match = targetReps?.match(/\d+/);
  return match?.[0] ?? '';
}

function buildEffectiveSets(exercises: RoutineExercise[], overrides: SetsMap): SetsMap {
  const result: SetsMap = {};
  for (const ex of exercises) {
    const bucket: Record<number, SetRowDraft> = {};
    const numSets = ex.target_sets || 3;
    for (let s = 1; s <= numSets; s++) {
      const override = overrides[ex.id]?.[s];
      if (override) {
        bucket[s] = override;
        continue;
      }
      const saved = ex.setResults?.[s];
      const prevRow = s > 1 ? bucket[s - 1] : undefined;
      bucket[s] = {
        reps: saved ? String(saved.completed_reps) : '',
        weight: saved
          ? String(saved.weight_used)
          : prevRow?.weight
          ? prevRow.weight
          : ex.target_weight > 0
          ? String(ex.target_weight)
          : '',
        unit: saved?.weight_unit ?? prevRow?.unit ?? ex.weight_unit,
        rir: saved?.actual_rir ?? ex.target_rir,
        set_type: saved?.set_type ?? (ex.technique === 'dropset' && s === numSets ? 'dropset' : 'normal'),
        completed: saved?.completed ?? false
      };
    }
    result[ex.id] = bucket;
  }
  return result;
}

export default function DailyWorkoutView({
  clientId,
  dateStr,
  onOpenPlanBuilder,
  onRoutineMutated
}: DailyWorkoutViewProps) {
  const { routineData, exercisesList: fetchedExercises, isLoading, mutate } = useRoutineForDay(clientId, dateStr);
  const [reorderedIds, setReorderedIds] = useState<string[] | null>(null);
  const [localOverrides, setLocalOverrides] = useState<SetsMap>({});
  const [activeTimer, setActiveTimer] = useState<{ seconds: number; label?: string; triggerId: number } | null>(null);
  const [isSelectorOpen, setIsSelectorOpen] = useState(false);
  const [startingSession, setStartingSession] = useState(false);
  const [editingTitle, setEditingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState('');
  const [autoRestEnabled, setAutoRestEnabled] = useState<boolean>(() => {
    try {
      return localStorage.getItem(AUTO_REST_KEY) === 'true';
    } catch {
      return false;
    }
  });

  const exercisesList = useMemo(() => {
    if (!reorderedIds) return fetchedExercises;
    const byId = new Map(fetchedExercises.map((e) => [e.id, e]));
    const ordered = reorderedIds.map((id) => byId.get(id)).filter((e): e is RoutineExercise => Boolean(e));
    return ordered.length === fetchedExercises.length ? ordered : fetchedExercises;
  }, [fetchedExercises, reorderedIds]);

  const setsState = useMemo(() => buildEffectiveSets(exercisesList, localOverrides), [exercisesList, localOverrides]);
  const setsRef = useRef<SetsMap>(setsState);
  const timersRef = useRef<Record<string, ReturnType<typeof setTimeout>>>({});

  useEffect(() => {
    setsRef.current = setsState;
  }, [setsState]);

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      Object.values(timers).forEach(clearTimeout);
    };
  }, []);

  const clearDebounce = useCallback((key: string) => {
    const t = timersRef.current[key];
    if (t) {
      clearTimeout(t);
      delete timersRef.current[key];
    }
  }, []);

  const toggleAutoRest = useCallback(() => {
    setAutoRestEnabled((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(AUTO_REST_KEY, String(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }, []);

  const persistSet = useCallback(
    async (routineExId: string, setNum: number, row: SetRowDraft) => {
      try {
        await saveSetResult({
          routine_exercise_id: routineExId,
          date: dateStr,
          set_number: setNum,
          set_type: row.set_type,
          completed_reps: row.reps,
          weight_used: row.weight,
          weight_unit: row.unit,
          actual_rir: row.rir,
          completed: row.completed
        });
        void mutate();
      } catch (e) {
        console.error('[DailyWorkoutView:persistSet]', e);
      }
    },
    [dateStr, mutate]
  );

  const startRest = useCallback((seconds: number, label?: string) => {
    setActiveTimer({ seconds, label, triggerId: Date.now() });
  }, []);

  const commitSetRow = useCallback((routineExId: string, setNum: number, row: SetRowDraft) => {
    setsRef.current = {
      ...setsRef.current,
      [routineExId]: { ...setsRef.current[routineExId], [setNum]: row }
    };
    setLocalOverrides((prev) => ({
      ...prev,
      [routineExId]: { ...prev[routineExId], [setNum]: row }
    }));
  }, []);

  const handleSetChange = useCallback(
    (routineExId: string, setNum: number, update: SetFieldUpdate) => {
      const exSets = setsRef.current[routineExId] ?? {};
      const exMeta = exercisesList.find((e) => e.id === routineExId);
      const current: SetRowDraft = exSets[setNum] ?? {
        weight: exMeta?.target_weight ? String(exMeta.target_weight) : '',
        reps: '',
        unit: exMeta?.weight_unit ?? 'kg',
        rir: exMeta?.target_rir ?? 2,
        set_type: 'normal',
        completed: false
      };

      let nextRow: SetRowDraft;
      switch (update.field) {
        case 'weight':
          nextRow = { ...current, weight: update.value };
          break;
        case 'reps':
          nextRow = { ...current, reps: update.value };
          break;
        case 'rir':
          nextRow = { ...current, rir: update.value };
          break;
        case 'completed': {
          const prevReps = setNum > 1 ? exSets[setNum - 1]?.reps : '';
          const reps = update.value && !current.reps ? (prevReps || parseFirstRepTarget(exMeta?.target_reps)) : current.reps;
          nextRow = { ...current, reps, completed: update.value };
          break;
        }
        case 'prefill':
          nextRow = {
            ...current,
            weight: update.weight,
            reps: update.reps,
            unit: update.unit,
            rir: update.rir
          };
          break;
      }

      commitSetRow(routineExId, setNum, nextRow);
      const timerKey = `${routineExId}_${setNum}`;

      if (update.field === 'completed' || update.field === 'rir' || update.field === 'prefill') {
        clearDebounce(timerKey);
        void persistSet(routineExId, setNum, nextRow);
        if (update.field === 'completed' && update.value && autoRestEnabled && exMeta) {
          startRest(exMeta.target_rest_sec || 90, exMeta.custom_name || exMeta.expandedExercise?.name || 'Descanso');
        }
        return;
      }

      clearDebounce(timerKey);
      timersRef.current[timerKey] = setTimeout(() => {
        const latest = setsRef.current[routineExId]?.[setNum];
        if (latest) void persistSet(routineExId, setNum, latest);
        delete timersRef.current[timerKey];
      }, 650);
    },
    [autoRestEnabled, clearDebounce, commitSetRow, exercisesList, persistSet, startRest]
  );

  const handleSetBlur = useCallback(
    (routineExId: string, setNum: number) => {
      clearDebounce(`${routineExId}_${setNum}`);
      const row = setsRef.current[routineExId]?.[setNum];
      if (row) void persistSet(routineExId, setNum, row);
    },
    [clearDebounce, persistSet]
  );

  const handleToggleUnit = useCallback(
    (routineExId: string, setNum: number) => {
      const row = setsRef.current[routineExId]?.[setNum];
      if (!row) return;
      const nextUnit = row.unit === 'kg' ? 'lb' : 'kg';
      const updated: SetRowDraft = { ...row, unit: nextUnit, weight: convertWeight(row.weight, row.unit, nextUnit) };
      commitSetRow(routineExId, setNum, updated);
      clearDebounce(`${routineExId}_${setNum}`);
      void persistSet(routineExId, setNum, updated);
    },
    [clearDebounce, commitSetRow, persistSet]
  );

  const handleUpdateTarget = useCallback(
    async (routineExId: string, updates: Partial<RoutineExercise>, options?: { silent?: boolean }) => {
      await updateRoutineExercise(routineExId, updates, options);
      void mutate();
    },
    [mutate]
  );

  const moveExercise = useCallback(
    async (fromIndex: number, toIndex: number) => {
      if (toIndex < 0 || toIndex >= exercisesList.length) return;
      const nextList = [...exercisesList];
      const [moved] = nextList.splice(fromIndex, 1);
      if (!moved) return;
      nextList.splice(toIndex, 0, moved);
      setReorderedIds(nextList.map((e) => e.id));
      if (routineData) {
        await updateExerciseSortOrder(routineData.id, nextList);
        await mutate();
        setReorderedIds(null);
      }
    },
    [exercisesList, routineData, mutate]
  );

  const handleStartAdHoc = useCallback(async () => {
    try {
      setStartingSession(true);
      const created = await createAdHocDayRoutine(clientId, dateStr, 'Sesión Libre');
      if (created) {
        await mutate();
        onRoutineMutated?.();
        setIsSelectorOpen(true);
      }
    } finally {
      setStartingSession(false);
    }
  }, [clientId, dateStr, mutate, onRoutineMutated]);

  const handleAddExercises = useCallback(
    async (selected: Exercise[]) => {
      if (selected.length === 0) return;
      const routineId = routineData?.id ?? (await createAdHocDayRoutine(clientId, dateStr, 'Sesión Libre'))?.id;
      if (!routineId) return;
      await Promise.all(selected.map((ex) => addExerciseToRoutine(routineId, ex.id)));
      void mutate();
      onRoutineMutated?.();
    },
    [routineData, clientId, dateStr, mutate, onRoutineMutated]
  );

  const handleSaveTitle = useCallback(async () => {
    if (!routineData) return;
    const clean = titleDraft.trim();
    setEditingTitle(false);
    if (!clean || clean === routineData.routine_name) return;
    await renameRoutine(routineData.id, clean);
    void mutate();
    onRoutineMutated?.();
  }, [routineData, titleDraft, mutate, onRoutineMutated]);

  const handleRemoveExercise = useCallback(
    async (routineExId: string) => {
      await deleteRoutineExercise(routineExId);
      void mutate();
      onRoutineMutated?.();
    },
    [mutate, onRoutineMutated]
  );

  const handleDragStart = useCallback((e: React.DragEvent, index: number) => {
    e.dataTransfer.setData('text/plain', String(index));
  }, []);

  const handleDrop = useCallback(
    (e: React.DragEvent, toIndex: number) => {
      e.preventDefault();
      const fromIndex = parseInt(e.dataTransfer.getData('text/plain'), 10);
      if (!Number.isNaN(fromIndex)) void moveExercise(fromIndex, toIndex);
    },
    [moveExercise]
  );

  const groupLabels = useMemo(() => {
    const counts: Record<string, number> = {};
    const labels: Record<string, string> = {};
    for (const ex of exercisesList) {
      if (!ex.group_tag) continue;
      const tag = ex.group_tag.toUpperCase();
      counts[tag] = (counts[tag] ?? 0) + 1;
      labels[ex.id] = `${tag}${counts[tag]}`;
    }
    return labels;
  }, [exercisesList]);

  const stats = useMemo(() => {
    let totalSets = 0;
    let completedSets = 0;
    let totalVolumeKg = 0;
    for (const ex of exercisesList) {
      const count = ex.target_sets || 3;
      totalSets += count;
      const bucket = setsState[ex.id];
      for (let s = 1; s <= count; s++) {
        const row = bucket?.[s];
        if (!row?.completed) continue;
        completedSets++;
        const weight = parseFloat(row.weight) || 0;
        const reps = parseInt(row.reps, 10) || 0;
        totalVolumeKg += (row.unit === 'lb' ? weight / 2.20462 : weight) * reps;
      }
    }
    return {
      totalSets,
      completedSets,
      pct: totalSets > 0 ? Math.round((completedSets / totalSets) * 100) : 0,
      totalVolumeKg: Math.round(totalVolumeKg)
    };
  }, [exercisesList, setsState]);

  const viewState: DayWorkoutState =
    isLoading && exercisesList.length === 0
      ? { status: 'loading' }
      : !routineData || exercisesList.length === 0
      ? { status: 'empty', routine: routineData }
      : { status: 'active', routine: routineData, exercises: exercisesList };

  if (viewState.status === 'loading') {
    return (
      <div className="space-y-3" role="status" aria-busy="true" aria-label="Cargando entrenamiento">
        <div className="h-16 rounded-xl border border-border bg-surface animate-pulse" />
        <div className="h-52 rounded-xl border border-border bg-surface animate-pulse" />
        <div className="h-52 rounded-xl border border-border bg-surface animate-pulse" />
      </div>
    );
  }

  if (viewState.status === 'empty') {
    const hasRoutine = Boolean(viewState.routine);
    return (
      <>
        <section aria-label="Sin rutina programada" className="rounded-xl border border-border bg-surface p-7 sm:p-9 text-center">
          <div className="w-11 h-11 rounded-xl border border-border bg-surface-secondary flex items-center justify-center text-emerald-500 mx-auto mb-3">
            <CalendarX className="w-5 h-5" aria-hidden="true" />
          </div>
          <h2 className="text-base font-black text-foreground mb-1 font-heading">
            {hasRoutine ? 'Sesión sin ejercicios' : 'Día sin rutina asignada'}
          </h2>
          <p className="text-xs max-w-sm mx-auto mb-5 text-muted leading-relaxed">
            {hasRoutine
              ? 'Agrega ejercicios al instante para registrar esta sesión hoy.'
              : 'Inicia una sesión libre solo para hoy o crea un mesociclo replicado.'}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2">
            {hasRoutine ? (
              <button type="button" onClick={() => setIsSelectorOpen(true)} className="h-10 px-4 rounded-lg bg-emerald-500 hover:bg-emerald-400 active:scale-95 text-slate-950 font-black text-xs inline-flex items-center gap-1.5 transition-transform cursor-pointer">
                <Plus className="w-4 h-4 stroke-[2.75]" aria-hidden="true" />
                <span>Agregar Ejercicios Hoy</span>
              </button>
            ) : (
              <button type="button" disabled={startingSession} onClick={handleStartAdHoc} className="h-10 px-4 rounded-lg bg-emerald-500 hover:bg-emerald-400 active:scale-95 disabled:opacity-60 text-slate-950 font-black text-xs inline-flex items-center gap-1.5 transition-transform cursor-pointer">
                <Play className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                <span>{startingSession ? 'Iniciando...' : 'Iniciar Sesión Hoy'}</span>
              </button>
            )}
            <button type="button" onClick={onOpenPlanBuilder} className="h-10 px-4 rounded-lg border border-border bg-surface-secondary hover:border-foreground/30 text-foreground font-bold text-xs inline-flex items-center gap-1.5 transition-colors cursor-pointer">
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>Crear Mesociclo</span>
            </button>
          </div>
        </section>

        {isSelectorOpen && (
          <ExerciseSelectorModal isOpen={isSelectorOpen} onClose={() => setIsSelectorOpen(false)} onAddExercises={handleAddExercises} />
        )}
      </>
    );
  }

  const isSessionComplete = stats.totalSets > 0 && stats.completedSets === stats.totalSets;

  return (
    <div className="space-y-3">
      <section aria-label="Resumen de la sesión de hoy" className="rounded-xl border border-border bg-surface overflow-hidden">
        <div className="h-1 w-full bg-surface-secondary">
          <div className="h-full bg-emerald-500 transition-[width] duration-300" style={{ width: `${stats.pct}%` }} />
        </div>

        <div className="px-3.5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              {editingTitle ? (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void handleSaveTitle();
                  }}
                  className="flex items-center gap-1.5 min-w-0"
                >
                  <input
                    type="text"
                    autoFocus
                    value={titleDraft}
                    onChange={(e) => setTitleDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Escape') setEditingTitle(false);
                    }}
                    aria-label="Nombre de la sesión"
                    className="h-8 px-2.5 rounded-lg border border-emerald-500 bg-background text-sm font-bold text-foreground focus:outline-none w-52 sm:w-64"
                  />
                  <button
                    type="submit"
                    aria-label="Guardar nombre de sesión"
                    className="w-8 h-8 rounded-lg bg-emerald-500 text-slate-950 flex items-center justify-center cursor-pointer"
                  >
                    <Check className="w-4 h-4 stroke-[2.75]" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingTitle(false)}
                    aria-label="Cancelar edición de nombre"
                    className="w-8 h-8 rounded-lg border border-border bg-surface-secondary text-muted hover:text-foreground flex items-center justify-center cursor-pointer"
                  >
                    <X className="w-4 h-4" aria-hidden="true" />
                  </button>
                </form>
              ) : (
                <>
                  <h2 className="text-base sm:text-lg font-black tracking-tight font-heading text-foreground truncate">
                    {viewState.routine.routine_name}
                  </h2>
                  <button
                    type="button"
                    onClick={() => {
                      setTitleDraft(viewState.routine.routine_name);
                      setEditingTitle(true);
                    }}
                    aria-label="Renombrar esta sesión"
                    title="Renombrar sesión"
                    className="w-6 h-6 rounded-md text-muted hover:text-foreground hover:bg-surface-secondary flex items-center justify-center transition-colors cursor-pointer shrink-0"
                  >
                    <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </>
              )}
              {isSessionComplete && (
                <span className="inline-flex items-center gap-1 h-5 px-2 rounded-md bg-emerald-500 text-slate-950 text-[10px] font-black uppercase tracking-wider">
                  <CheckCircle2 className="w-3 h-3 stroke-[2.75]" aria-hidden="true" />
                  <span>Completa</span>
                </span>
              )}
            </div>
            <div className="flex items-center flex-wrap gap-x-2 gap-y-0.5 mt-0.5 text-[11px] sm:text-xs text-muted">
              <span className="font-semibold text-foreground/90 tabular-nums">
                {stats.completedSets}/{stats.totalSets} series ({stats.pct}%)
              </span>
              {stats.totalVolumeKg > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums font-semibold text-emerald-500">
                    {stats.totalVolumeKg.toLocaleString('es-ES')} kg vol.
                  </span>
                </>
              )}
              {viewState.routine.muscle_groups.length > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="truncate">{viewState.routine.muscle_groups.join(', ')}</span>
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
              onClick={() => setIsSelectorOpen(true)}
              aria-label="Agregar ejercicio a esta rutina"
              className="h-8 px-3 rounded-lg bg-emerald-500 hover:bg-emerald-400 active:scale-95 text-slate-950 font-black text-xs flex items-center gap-1 transition-transform cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5 stroke-[2.75]" aria-hidden="true" />
              <span>Ejercicio</span>
            </button>
          </div>
        </div>
      </section>

      <div className="space-y-3">
        {viewState.exercises.map((exItem, exIdx) => (
          <ExerciseCard
            key={exItem.id}
            exItem={exItem}
            exIdx={exIdx}
            exSets={setsState[exItem.id] ?? {}}
            totalExercises={viewState.exercises.length}
            groupLabel={groupLabels[exItem.id]}
            onSetChange={handleSetChange}
            onSetBlur={handleSetBlur}
            onToggleUnit={handleToggleUnit}
            onStartRestTimer={startRest}
            onMoveExercise={moveExercise}
            onDragStart={handleDragStart}
            onDrop={handleDrop}
            onUpdateTarget={handleUpdateTarget}
            onRemoveExercise={handleRemoveExercise}
          />
        ))}

        <button
          type="button"
          onClick={() => setIsSelectorOpen(true)}
          aria-label="Agregar ejercicio a la rutina de hoy"
          className="w-full h-11 rounded-xl border border-dashed border-border hover:border-emerald-500/60 hover:bg-surface text-muted hover:text-emerald-500 font-bold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          <span>Agregar ejercicio solo para hoy</span>
        </button>
      </div>

      {isSelectorOpen && (
        <ExerciseSelectorModal isOpen={isSelectorOpen} onClose={() => setIsSelectorOpen(false)} onAddExercises={handleAddExercises} />
      )}

      {activeTimer && (
        <RestTimer
          key={activeTimer.triggerId}
          initialSeconds={activeTimer.seconds}
          exerciseLabel={activeTimer.label}
          onClose={() => setActiveTimer(null)}
        />
      )}
    </div>
  );
}
