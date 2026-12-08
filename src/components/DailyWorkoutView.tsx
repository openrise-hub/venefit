import type React from 'react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
import { readString, writeString } from '../lib/storage';
import { useRoutineForDay } from '../lib/useWorkoutData';
import { convertWeight } from '../lib/utils';
import {
  applySetUpdate,
  buildEffectiveSets,
  computeGroupLabels,
  computeSessionStats,
  fallbackSetRow,
  type SetRowDraft,
  type SetsMap
} from '../lib/workoutSets';
import type { DayRoutine, DayWorkoutState, Exercise, RoutineExercise, SetFieldUpdate, TitleEditState, WeightUnit } from '../types';
import ExerciseCard from './ExerciseCard';
import ExerciseSelectorModal from './ExerciseSelectorModal';
import RestTimer from './RestTimer';

const IMMEDIATE_SET_FIELDS = new Set<SetFieldUpdate['field']>(['completed', 'rir', 'prefill']);

function resolveRestLabel(exMeta: RoutineExercise): string {
  return exMeta.custom_name || exMeta.expandedExercise?.name || 'Descanso';
}

const AUTO_REST_KEY = 'venefit_auto_rest_timer';

interface DailyWorkoutViewProps {
  clientId: string;
  dateStr: string;
  onOpenPlanBuilder: () => void;
  onRoutineMutated?: () => void;
}

function resolveViewState(
  isLoading: boolean,
  routineData: DayRoutine | null,
  exercisesList: RoutineExercise[]
): DayWorkoutState {
  if (isLoading && exercisesList.length === 0) return { status: 'loading' };
  if (!routineData || exercisesList.length === 0) return { status: 'empty', routine: routineData };
  return { status: 'active', routine: routineData, exercises: exercisesList };
}

function EmptyWorkoutCard({
  hasRoutine,
  startingSession,
  onStartAdHoc,
  onOpenSelector,
  onOpenPlanBuilder
}: {
  hasRoutine: boolean;
  startingSession: boolean;
  onStartAdHoc: () => void;
  onOpenSelector: () => void;
  onOpenPlanBuilder: () => void;
}) {
  return (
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
          <button
            type="button"
            onClick={onOpenSelector}
            className="h-10 px-4 rounded-lg bg-emerald-500 hover:bg-emerald-400 active:scale-95 text-slate-950 font-black text-xs inline-flex items-center gap-1.5 transition-transform cursor-pointer"
          >
            <Plus className="w-4 h-4 stroke-[2.75]" aria-hidden="true" />
            <span>Agregar Ejercicios Hoy</span>
          </button>
        ) : (
          <button
            type="button"
            disabled={startingSession}
            onClick={onStartAdHoc}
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
  );
}

function SessionSummaryHeader({
  routine,
  stats,
  autoRestEnabled,
  onToggleAutoRest,
  onOpenSelector,
  onRename
}: {
  routine: DayRoutine;
  stats: ReturnType<typeof computeSessionStats>;
  autoRestEnabled: boolean;
  onToggleAutoRest: () => void;
  onOpenSelector: () => void;
  onRename: (nextName: string) => Promise<void>;
}) {
  const [titleEdit, setTitleEdit] = useState<TitleEditState>({ kind: 'idle' });
  const isSessionComplete = stats.totalSets > 0 && stats.completedSets === stats.totalSets;

  const submitTitle = (e: React.FormEvent) => {
    e.preventDefault();
    if (titleEdit.kind !== 'editing') return;
    const clean = titleEdit.draft.trim();
    setTitleEdit({ kind: 'idle' });
    if (clean && clean !== routine.routine_name) void onRename(clean);
  };

  return (
    <section aria-label="Resumen de la sesión de hoy" className="rounded-xl border border-border bg-surface overflow-hidden">
      <div className="h-1 w-full bg-surface-secondary">
        <div className="h-full bg-emerald-500 transition-[width] duration-300" style={{ width: `${stats.pct}%` }} />
      </div>

      <div className="px-3.5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            {titleEdit.kind === 'editing' ? (
              <form onSubmit={submitTitle} className="flex items-center gap-1.5 min-w-0">
                <input
                  type="text"
                  autoFocus
                  value={titleEdit.draft}
                  onChange={(e) => setTitleEdit({ kind: 'editing', draft: e.target.value })}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape') setTitleEdit({ kind: 'idle' });
                  }}
                  aria-label="Nombre de la sesión"
                  className="h-8 px-2.5 rounded-lg border border-emerald-500 bg-background text-sm font-bold text-foreground focus:outline-none w-52 sm:w-64"
                />
                <button type="submit" aria-label="Guardar nombre de sesión" className="w-8 h-8 rounded-lg bg-emerald-500 text-slate-950 flex items-center justify-center cursor-pointer">
                  <Check className="w-4 h-4 stroke-[2.75]" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => setTitleEdit({ kind: 'idle' })}
                  aria-label="Cancelar edición de nombre"
                  className="w-8 h-8 rounded-lg border border-border bg-surface-secondary text-muted hover:text-foreground flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </form>
            ) : (
              <button
                type="button"
                onClick={() => setTitleEdit({ kind: 'editing', draft: routine.routine_name })}
                aria-label={`Renombrar sesión: ${routine.routine_name}`}
                title="Toca para renombrar esta sesión"
                className="group inline-flex items-center gap-1.5 min-w-0 max-w-full min-h-[36px] -ml-1.5 px-1.5 py-1 rounded-lg hover:bg-surface-secondary active:bg-surface-secondary transition-colors cursor-pointer text-left"
              >
                <h2 className="text-base sm:text-lg font-black tracking-tight font-heading text-foreground truncate">
                  {routine.routine_name}
                </h2>
                <span
                  className="w-6 h-6 rounded-md border border-border/80 bg-surface-secondary/70 group-hover:border-emerald-500/50 group-hover:text-emerald-500 text-muted flex items-center justify-center transition-colors shrink-0"
                  aria-hidden="true"
                >
                  <Edit3 className="w-3 h-3" />
                </span>
              </button>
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
            {routine.muscle_groups.length > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="truncate">{routine.muscle_groups.join(', ')}</span>
              </>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            role="switch"
            aria-checked={autoRestEnabled}
            onClick={onToggleAutoRest}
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
            onClick={onOpenSelector}
            aria-label="Agregar ejercicio a esta rutina"
            className="h-8 px-3 rounded-lg bg-emerald-500 hover:bg-emerald-400 active:scale-95 text-slate-950 font-black text-xs flex items-center gap-1 transition-transform cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5 stroke-[2.75]" aria-hidden="true" />
            <span>Ejercicio</span>
          </button>
        </div>
      </div>
    </section>
  );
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
  const [autoRestEnabled, setAutoRestEnabled] = useState(() => readString(AUTO_REST_KEY) === 'true');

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
      writeString(AUTO_REST_KEY, String(next));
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

  const scheduleOrPersist = useCallback(
    (routineExId: string, setNum: number, nextRow: SetRowDraft, immediate: boolean) => {
      const timerKey = `${routineExId}_${setNum}`;
      clearDebounce(timerKey);
      if (immediate) {
        void persistSet(routineExId, setNum, nextRow);
        return;
      }
      timersRef.current[timerKey] = setTimeout(() => {
        const latest = setsRef.current[routineExId]?.[setNum];
        if (latest) void persistSet(routineExId, setNum, latest);
        delete timersRef.current[timerKey];
      }, 650);
    },
    [clearDebounce, persistSet]
  );

  const handleSetChange = useCallback(
    (routineExId: string, setNum: number, update: SetFieldUpdate) => {
      const exSets = setsRef.current[routineExId] ?? {};
      const exMeta = exercisesList.find((e) => e.id === routineExId);
      const current = exSets[setNum] ?? fallbackSetRow(exMeta);
      const nextRow = applySetUpdate(current, exSets, exMeta, setNum, update);
      commitSetRow(routineExId, setNum, nextRow);
      scheduleOrPersist(routineExId, setNum, nextRow, IMMEDIATE_SET_FIELDS.has(update.field));

      if (autoRestEnabled && exMeta && update.field === 'completed' && update.value) {
        startRest(exMeta.target_rest_sec || 90, resolveRestLabel(exMeta));
      }
    },
    [autoRestEnabled, commitSetRow, exercisesList, scheduleOrPersist, startRest]
  );

  const handleSetBlur = useCallback(
    (routineExId: string, setNum: number) => {
      clearDebounce(`${routineExId}_${setNum}`);
      const row = setsRef.current[routineExId]?.[setNum];
      if (row) void persistSet(routineExId, setNum, row);
    },
    [clearDebounce, persistSet]
  );

  const handleChangeUnit = useCallback(
    (routineExId: string, setNum: number, nextUnit: WeightUnit) => {
      const row = setsRef.current[routineExId]?.[setNum];
      if (!row || row.unit === nextUnit) return;
      const updated: SetRowDraft = { ...row, unit: nextUnit, weight: convertWeight(row.weight, row.unit, nextUnit) };
      commitSetRow(routineExId, setNum, updated);
      scheduleOrPersist(routineExId, setNum, updated, true);
    },
    [commitSetRow, scheduleOrPersist]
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

  const handleRenameRoutine = useCallback(
    async (nextName: string) => {
      if (!routineData) return;
      await renameRoutine(routineData.id, nextName);
      void mutate();
      onRoutineMutated?.();
    },
    [routineData, mutate, onRoutineMutated]
  );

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
      const fromIndex = Number.parseInt(e.dataTransfer.getData('text/plain'), 10);
      if (!Number.isNaN(fromIndex)) void moveExercise(fromIndex, toIndex);
    },
    [moveExercise]
  );

  const groupLabels = useMemo(() => computeGroupLabels(exercisesList), [exercisesList]);
  const stats = useMemo(() => computeSessionStats(exercisesList, setsState), [exercisesList, setsState]);
  const viewState = resolveViewState(isLoading, routineData, exercisesList);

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
    return (
      <>
        <EmptyWorkoutCard
          hasRoutine={Boolean(viewState.routine)}
          startingSession={startingSession}
          onStartAdHoc={() => void handleStartAdHoc()}
          onOpenSelector={() => setIsSelectorOpen(true)}
          onOpenPlanBuilder={onOpenPlanBuilder}
        />
        {isSelectorOpen && (
          <ExerciseSelectorModal isOpen={isSelectorOpen} onClose={() => setIsSelectorOpen(false)} onAddExercises={handleAddExercises} />
        )}
      </>
    );
  }

  return (
    <div className="space-y-3">
      <SessionSummaryHeader
        routine={viewState.routine}
        stats={stats}
        autoRestEnabled={autoRestEnabled}
        onToggleAutoRest={toggleAutoRest}
        onOpenSelector={() => setIsSelectorOpen(true)}
        onRename={handleRenameRoutine}
      />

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
            onChangeUnit={handleChangeUnit}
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
