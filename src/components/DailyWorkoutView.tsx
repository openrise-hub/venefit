import type React from 'react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, CalendarX, Check, CheckCircle2, Copy, Edit3, GitMerge, Play, Plus, RotateCcw, Timer, X } from 'lucide-react';
import {
  addExerciseToRoutine,
  createAdHocDayRoutine,
  deleteRoutineExercise,
  renameRoutine,
  saveSetResult,
  updateExerciseSortOrder,
  updateRoutineExercise
} from '../lib/api';
import { getIntlLocale, pickText, useT } from '../lib/i18n';
import { translateExerciseName, translateMuscle } from '../lib/i18nCatalog';
import { formatDailySessionRecap } from '../lib/recapFormatter';
import { readString, writeString } from '../lib/storage';
import { showToast } from '../lib/toastStore';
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
import CombineDaysModal from './CombineDaysModal';
import ExerciseCard from './ExerciseCard';
import ExerciseHistoryModal from './ExerciseHistoryModal';
import ExerciseSelectorModal from './ExerciseSelectorModal';
import { DailyWorkoutSkeleton } from './LoadingSkeletons';
import RestTimer from './RestTimer';
import SessionReadinessStrip from './SessionReadinessStrip';

const IMMEDIATE_SET_FIELDS = new Set<SetFieldUpdate['field']>(['completed', 'rir', 'prefill']);

function resolveRestLabel(exMeta: RoutineExercise, locale: 'es' | 'en'): string {
  const raw = exMeta.custom_name || exMeta.expandedExercise?.name;
  if (!raw) return locale === 'es' ? 'Descanso' : 'Rest';
  return translateExerciseName(raw, locale, exMeta.exercise_id);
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
  isError: unknown,
  routineData: DayRoutine | null,
  exercisesList: RoutineExercise[],
  fallbackErrorMessage: string
): DayWorkoutState {
  if (isLoading && exercisesList.length === 0) return { status: 'loading' };
  if (isError && !routineData) {
    const message = isError instanceof Error && isError.message ? isError.message : fallbackErrorMessage;
    return { status: 'error', message };
  }
  if (!routineData || exercisesList.length === 0) return { status: 'empty', routine: routineData };
  return { status: 'active', routine: routineData, exercises: exercisesList };
}

function WorkoutErrorCard({ message, onRetry }: { message: string; onRetry: () => void }) {
  const { t } = useT();
  return (
    <section role="alert" className="rounded-xl border border-rose-500/35 bg-surface p-7 sm:p-9 text-center">
      <AlertCircle className="w-6 h-6 text-rose-500 mx-auto mb-2.5" aria-hidden="true" />
      <h2 className="text-base font-bold text-foreground mb-1 font-heading">
        {t('No se pudo cargar la sesión', 'Could not load this workout')}
      </h2>
      <p className="text-xs max-w-sm mx-auto mb-5 text-muted leading-relaxed">{message}</p>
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

function EmptyWorkoutCard({
  hasRoutine,
  startingSession,
  onStartAdHoc,
  onOpenSelector,
  onOpenCombine,
  onOpenPlanBuilder
}: {
  hasRoutine: boolean;
  startingSession: boolean;
  onStartAdHoc: () => void;
  onOpenSelector: () => void;
  onOpenCombine: () => void;
  onOpenPlanBuilder: () => void;
}) {
  const { t } = useT();
  return (
    <section aria-label={t('Sin rutina programada', 'No workout scheduled')} className="rounded-xl border border-border bg-surface p-7 sm:p-9 text-center">
      <CalendarX className="w-5 h-5 text-muted mx-auto mb-2.5" aria-hidden="true" />
      <h2 className="text-base font-bold text-foreground mb-1 font-heading">
        {hasRoutine ? t('Sesión sin ejercicios', 'Session has no exercises') : t('Día sin rutina asignada', 'No workout scheduled')}
      </h2>
      <p className="text-xs max-w-sm mx-auto mb-5 text-muted leading-relaxed">
        {hasRoutine
          ? t('Agrega ejercicios al instante para registrar esta sesión hoy.', 'Add exercises right away to log today’s session.')
          : t('Inicia una sesión libre solo para hoy, recupera un día perdido o crea un mesociclo.', 'Start a freestyle session for today, bring in a missed day, or build a training block.')}
      </p>
      <div className="flex flex-wrap items-center justify-center gap-2">
        {hasRoutine ? (
          <button
            type="button"
            onClick={onOpenSelector}
            className="h-10 px-4 rounded-lg bg-emerald-500 hover:bg-emerald-400 active:scale-95 text-slate-950 font-bold text-xs inline-flex items-center gap-1.5 transition-transform cursor-pointer"
          >
            <Plus className="w-4 h-4 stroke-[2.5]" aria-hidden="true" />
            <span>{t('Agregar ejercicios hoy', 'Add exercises today')}</span>
          </button>
        ) : (
          <button
            type="button"
            disabled={startingSession}
            onClick={onStartAdHoc}
            className="h-10 px-4 rounded-lg bg-emerald-500 hover:bg-emerald-400 active:scale-95 disabled:opacity-60 text-slate-950 font-bold text-xs inline-flex items-center gap-1.5 transition-transform cursor-pointer"
          >
            <Play className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
            <span>{startingSession ? t('Iniciando…', 'Starting…') : t('Iniciar sesión hoy', 'Start session today')}</span>
          </button>
        )}
        <button
          type="button"
          onClick={onOpenCombine}
          className="h-10 px-4 rounded-lg border border-border bg-surface-secondary hover:border-emerald-500/50 text-foreground font-bold text-xs inline-flex items-center gap-1.5 transition-colors cursor-pointer"
        >
          <GitMerge className="w-3.5 h-3.5 text-emerald-500" aria-hidden="true" />
          <span>{t('Combinar día perdido', 'Combine missed day')}</span>
        </button>
        <button
          type="button"
          onClick={onOpenPlanBuilder}
          className="h-10 px-4 rounded-lg border border-border bg-surface-secondary hover:border-foreground/30 text-foreground font-bold text-xs inline-flex items-center gap-1.5 transition-colors cursor-pointer"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          <span>{t('Crear mesociclo', 'Build program')}</span>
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
  onOpenCombine,
  onCopyRecap,
  onOpenSelector,
  onRename
}: {
  routine: DayRoutine;
  stats: ReturnType<typeof computeSessionStats>;
  autoRestEnabled: boolean;
  onToggleAutoRest: () => void;
  onOpenCombine: () => void;
  onCopyRecap: () => void;
  onOpenSelector: () => void;
  onRename: (nextName: string) => Promise<void>;
}) {
  const { locale, t } = useT();
  const [titleEdit, setTitleEdit] = useState<TitleEditState>({ kind: 'idle' });
  const isSessionComplete = stats.totalSets > 0 && stats.completedSets === stats.totalSets;
  const translatedMuscles = routine.muscle_groups.map((m) => translateMuscle(m, locale));

  const submitTitle = (e: React.FormEvent) => {
    e.preventDefault();
    if (titleEdit.kind !== 'editing') return;
    const clean = titleEdit.draft.trim();
    setTitleEdit({ kind: 'idle' });
    if (clean && clean !== routine.routine_name) void onRename(clean);
  };

  return (
    <section aria-label={t('Resumen de la sesión de hoy', 'Today’s session summary')} className="space-y-2.5 pb-1">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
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
                  aria-label={t('Nombre de la sesión', 'Session name')}
                  name="session-name"
                  className="h-8 px-2.5 rounded-lg border border-emerald-500 bg-background text-sm font-bold text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/60 focus-visible:border-emerald-500 w-52 sm:w-64"
                />
                <button type="submit" aria-label={t('Guardar nombre de sesión', 'Save session name')} className="w-8 h-8 rounded-lg bg-emerald-500 text-slate-950 flex items-center justify-center cursor-pointer">
                  <Check className="w-4 h-4 stroke-[2.75]" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => setTitleEdit({ kind: 'idle' })}
                  aria-label={t('Cancelar edición de nombre', 'Cancel rename')}
                  className="w-8 h-8 rounded-lg border border-border bg-surface-secondary text-muted hover:text-foreground flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </form>
            ) : (
              <button
                type="button"
                onClick={() => setTitleEdit({ kind: 'editing', draft: routine.routine_name })}
                aria-label={t(`Renombrar sesión: ${routine.routine_name}`, `Rename session: ${routine.routine_name}`)}
                title={t('Toca para renombrar esta sesión', 'Tap to rename this session')}
                className="group inline-flex items-center gap-1.5 min-w-0 max-w-full min-h-[36px] -ml-1.5 px-1.5 py-1 rounded-lg hover:bg-surface-secondary active:bg-surface-secondary transition-colors cursor-pointer text-left"
              >
                <h2 className="text-base sm:text-lg font-bold tracking-tight font-heading text-foreground truncate [overflow-wrap:anywhere]">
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
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-500">
                <CheckCircle2 className="w-3.5 h-3.5 stroke-[2.5]" aria-hidden="true" />
                <span>{t('Completa', 'Complete')}</span>
              </span>
            )}
          </div>
          <div className="flex items-center flex-wrap gap-x-2 gap-y-0.5 mt-0.5 text-[11px] sm:text-xs text-muted">
            <span className="font-semibold text-foreground/90 tabular-nums">
              {stats.completedSets}/{stats.totalSets} {t('series', 'sets')} ({stats.pct}%)
            </span>
            {stats.totalVolumeKg > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums font-semibold text-emerald-500">
                  {stats.totalVolumeKg.toLocaleString(getIntlLocale(locale))} kg vol.
                </span>
              </>
            )}
            {translatedMuscles.length > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="truncate">{translatedMuscles.join(', ')}</span>
              </>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
          <button
            type="button"
            onClick={onCopyRecap}
            title={t('Copiar resumen para WhatsApp', 'Copy WhatsApp-ready recap')}
            aria-label={t('Copiar resumen de sesión', 'Copy session recap')}
            className="h-8 w-8 rounded-lg border border-border bg-surface-secondary hover:border-emerald-500/40 text-muted hover:text-emerald-500 flex items-center justify-center transition-colors cursor-pointer"
          >
            <Copy className="w-3.5 h-3.5" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={onOpenCombine}
            title={t('Combinar otro día en esta fecha sin cambiar el mesociclo', 'Merge another day into this date without altering the mesocycle')}
            className="h-8 px-2.5 rounded-lg border border-border bg-surface-secondary hover:border-emerald-500/40 text-foreground/90 hover:text-emerald-500 text-[11px] font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <GitMerge className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{t('Combinar días', 'Combine days')}</span>
          </button>

          <button
            type="button"
            role="switch"
            aria-checked={autoRestEnabled}
            onClick={onToggleAutoRest}
            title={t('Iniciar temporizador automáticamente al completar una serie', 'Start rest timer automatically when checking a set')}
            className={`h-8 px-2.5 rounded-lg border text-[11px] font-bold flex items-center gap-1.5 transition-colors cursor-pointer ${
              autoRestEnabled
                ? 'bg-emerald-500/12 border-emerald-500/40 text-emerald-500'
                : 'bg-surface-secondary border-border text-muted hover:text-foreground'
            }`}
          >
            <Timer className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{t('Auto-descanso', 'Auto-rest')}</span>
          </button>

          <button
            type="button"
            onClick={onOpenSelector}
            aria-label={t('Agregar ejercicio a esta rutina', 'Add exercise to this workout')}
            className="h-8 px-3 rounded-lg bg-emerald-500 hover:bg-emerald-400 active:scale-95 text-slate-950 font-bold text-xs flex items-center gap-1 transition-transform cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5 stroke-[2.5]" aria-hidden="true" />
            <span>{t('Agregar ejercicio', 'Add exercise')}</span>
          </button>
        </div>
      </div>

      <div className="h-1 w-full rounded-full bg-surface-secondary overflow-hidden">
        <div
          className="h-full w-full bg-emerald-500 origin-left transition-transform duration-200 ease-out"
          style={{ transform: `scaleX(${Math.max(0, Math.min(1, stats.pct / 100))})` }}
        />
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
  const { locale, t } = useT();
  const { routineData, exercisesList: fetchedExercises, isLoading, isError, mutate } = useRoutineForDay(clientId, dateStr);
  const [reorderedIds, setReorderedIds] = useState<string[] | null>(null);
  const [localOverrides, setLocalOverrides] = useState<SetsMap>({});
  const [activeTimer, setActiveTimer] = useState<{ seconds: number; label?: string; triggerId: number } | null>(null);
  const [isSelectorOpen, setIsSelectorOpen] = useState(false);
  const [isCombineOpen, setIsCombineOpen] = useState(false);
  const [historyTarget, setHistoryTarget] = useState<{ id: string; name: string } | null>(null);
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
    const timer = timersRef.current[key];
    if (timer) {
      clearTimeout(timer);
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
        startRest(exMeta.target_rest_sec || 90, resolveRestLabel(exMeta, locale));
      }
    },
    [autoRestEnabled, commitSetRow, exercisesList, locale, scheduleOrPersist, startRest]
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
      const created = await createAdHocDayRoutine(clientId, dateStr, pickText('Sesión Libre', 'Freestyle Session'));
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
      const routineId =
        routineData?.id ?? (await createAdHocDayRoutine(clientId, dateStr, pickText('Sesión Libre', 'Freestyle Session')))?.id;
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
  const viewState = resolveViewState(
    isLoading,
    isError,
    routineData,
    exercisesList,
    t('Revisa tu conexión e intenta de nuevo.', 'Check your connection and try again.')
  );

  if (viewState.status === 'loading') {
    return <DailyWorkoutSkeleton />;
  }

  if (viewState.status === 'error') {
    return <WorkoutErrorCard message={viewState.message} onRetry={() => void mutate()} />;
  }

  if (viewState.status === 'empty') {
    return (
      <>
        <EmptyWorkoutCard
          hasRoutine={Boolean(viewState.routine)}
          startingSession={startingSession}
          onStartAdHoc={() => void handleStartAdHoc()}
          onOpenSelector={() => setIsSelectorOpen(true)}
          onOpenCombine={() => setIsCombineOpen(true)}
          onOpenPlanBuilder={onOpenPlanBuilder}
        />
        {isSelectorOpen && (
          <ExerciseSelectorModal isOpen={isSelectorOpen} onClose={() => setIsSelectorOpen(false)} onAddExercises={handleAddExercises} />
        )}
        {isCombineOpen && (
          <CombineDaysModal
            isOpen={isCombineOpen}
            onClose={() => setIsCombineOpen(false)}
            clientId={clientId}
            targetDateStr={dateStr}
            targetRoutine={viewState.routine}
            targetExercises={[]}
            onCombined={() => {
              void mutate();
              onRoutineMutated?.();
            }}
          />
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
        onOpenCombine={() => setIsCombineOpen(true)}
        onCopyRecap={() => {
          const text = formatDailySessionRecap({
            dateStr,
            routineName: viewState.routine.routine_name,
            exercises: viewState.exercises.map((ex) => ({
              name: resolveRestLabel(ex, locale),
              targetSets: ex.target_sets,
              targetReps: ex.target_reps,
              loggedSets: Object.values(setsState[ex.id] ?? {}).map((s) => ({
                weight: Number(s.weight) || 0,
                unit: s.unit,
                reps: Number(s.reps) || 0,
                completed: s.completed
              }))
            })),
            completedSets: stats.completedSets,
            totalSets: stats.totalSets,
            totalVolumeKg: stats.totalVolumeKg,
            locale
          });
          void navigator.clipboard.writeText(text).then(() => {
            showToast(t('Resumen copiado para compartir', 'Session recap copied'), 'success');
          });
        }}
        onOpenSelector={() => setIsSelectorOpen(true)}
        onRename={handleRenameRoutine}
      />

      <SessionReadinessStrip clientId={clientId} dateStr={dateStr} />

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
            onOpenHistory={(id, name) => setHistoryTarget({ id, name })}
          />
        ))}

        <button
          type="button"
          onClick={() => setIsSelectorOpen(true)}
          aria-label={t('Agregar ejercicio a la rutina de hoy', 'Add exercise to today’s workout')}
          className="w-full h-11 rounded-xl border border-dashed border-border hover:border-emerald-500/60 hover:bg-surface text-muted hover:text-emerald-500 font-bold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          <span>{t('Agregar ejercicio solo para hoy', 'Add exercise for today only')}</span>
        </button>
      </div>

      {isSelectorOpen && (
        <ExerciseSelectorModal isOpen={isSelectorOpen} onClose={() => setIsSelectorOpen(false)} onAddExercises={handleAddExercises} />
      )}

      {isCombineOpen && (
        <CombineDaysModal
          isOpen={isCombineOpen}
          onClose={() => setIsCombineOpen(false)}
          clientId={clientId}
          targetDateStr={dateStr}
          targetRoutine={viewState.routine}
          targetExercises={viewState.exercises}
          onCombined={() => {
            setReorderedIds(null);
            setLocalOverrides({});
            void mutate();
            onRoutineMutated?.();
          }}
        />
      )}

      {activeTimer && (
        <RestTimer
          key={activeTimer.triggerId}
          initialSeconds={activeTimer.seconds}
          exerciseLabel={activeTimer.label}
          onClose={() => setActiveTimer(null)}
        />
      )}

      {historyTarget && (
        <ExerciseHistoryModal
          isOpen
          onClose={() => setHistoryTarget(null)}
          clientId={clientId}
          exerciseId={historyTarget.id}
          fallbackName={historyTarget.name}
        />
      )}
    </div>
  );
}
