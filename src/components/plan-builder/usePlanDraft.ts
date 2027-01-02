import type React from 'react';
import { useCallback, useState } from 'react';
import { applyBlueprintProgression } from '../../../shared/blueprint';
import type { BlueprintDayConfig, DayRoutineConfig, Exercise, PlanExerciseDraft, ProgramBlueprint } from '../../types';
import { getLocale, pickText, type Locale } from '../../lib/i18n';
import { formatDateISO } from '../../lib/utils';
import { showToast } from '../../lib/toastStore';

function defaultRoutineName(locale: Locale): string {
  return locale === 'es' ? 'Empuje (Pecho, Hombro, Tríceps)' : 'Push (Chest, Shoulders, Triceps)';
}

function buildInitialConfigs(locale: Locale): Record<number, DayRoutineConfig> {
  if (locale === 'en') {
    return {
      1: { routineName: 'Push (Chest, Shoulders, Triceps)', muscleGroups: ['Pectoral', 'Hombro', 'Tríceps'], exercises: [] },
      3: { routineName: 'Pull (Back, Biceps)', muscleGroups: ['Espalda', 'Bíceps'], exercises: [] },
      5: { routineName: 'Legs (Quads, Hamstrings, Glutes)', muscleGroups: ['Cuádriceps', 'Isquiotibiales', 'Glúteo'], exercises: [] }
    };
  }
  return {
    1: { routineName: 'Empuje (Pecho, Hombro, Tríceps)', muscleGroups: ['Pectoral', 'Hombro', 'Tríceps'], exercises: [] },
    3: { routineName: 'Tracción (Espalda, Bíceps)', muscleGroups: ['Espalda', 'Bíceps'], exercises: [] },
    5: { routineName: 'Pierna (Cuádriceps, Isquios, Glúteos)', muscleGroups: ['Cuádriceps', 'Isquiotibiales', 'Glúteo'], exercises: [] }
  };
}

function defaultEndDate(): string {
  const end = new Date();
  end.setDate(end.getDate() + 20);
  return formatDateISO(end);
}

function toDraft(ex: Exercise): PlanExerciseDraft {
  return {
    draftId: crypto.randomUUID(),
    exercise_id: ex.id,
    name: ex.name,
    primary_muscle: ex.primary_muscle,
    muscle_groups: ex.muscle_groups,
    modality: ex.modality,
    group_tag: '',
    technique: 'straight',
    notes: '',
    target_sets: 3,
    target_reps: '10-12',
    target_rir: 2,
    target_rest_sec: 90,
    target_weight: 0,
    weight_unit: 'kg'
  };
}

function deriveMuscles(exercises: PlanExerciseDraft[], fallback: string[]): string[] {
  const unique = Array.from(
    new Set(exercises.map((e) => e.primary_muscle).filter((m): m is NonNullable<typeof m> => Boolean(m)))
  );
  return unique.length > 0 ? unique : fallback;
}

function blueprintToConfigs(bp: ProgramBlueprint): Record<number, DayRoutineConfig> {
  const out: Record<number, DayRoutineConfig> = {};
  for (const dayId of bp.selectedDaysOfWeek) {
    const cfg = bp.dayRoutinesConfig[dayId];
    if (!cfg) continue;
    out[dayId] = {
      routineName: cfg.routineName,
      muscleGroups: [...cfg.muscleGroups],
      exercises: cfg.exercises.map((ex) => ({
        ...ex,
        draftId: crypto.randomUUID(),
        muscle_groups: [...ex.muscle_groups]
      }))
    };
  }
  return out;
}

function configsToBlueprint(
  name: string,
  selectedDaysOfWeek: readonly number[],
  dayRoutinesConfig: Record<number, DayRoutineConfig>
): ProgramBlueprint {
  const dayConfigs: Record<number, BlueprintDayConfig> = {};
  for (const dayId of selectedDaysOfWeek) {
    const cfg = dayRoutinesConfig[dayId];
    if (!cfg) continue;
    dayConfigs[dayId] = {
      routineName: cfg.routineName,
      muscleGroups: [...cfg.muscleGroups],
      exercises: cfg.exercises.map(({ draftId: _draftId, ...rest }) => ({
        ...rest,
        muscle_groups: [...rest.muscle_groups]
      }))
    };
  }
  return { name, selectedDaysOfWeek: [...selectedDaysOfWeek], dayRoutinesConfig: dayConfigs };
}

export function usePlanDraft(initialName?: string, initialBlueprint?: ProgramBlueprint) {
  const initialDays =
    initialBlueprint && initialBlueprint.selectedDaysOfWeek.length > 0
      ? [...initialBlueprint.selectedDaysOfWeek]
      : [1, 3, 5];

  const [planName, setPlanName] = useState(
    () => initialBlueprint?.name ?? initialName ?? pickText('Plan de Entrenamiento', 'Training Program')
  );
  const [startDateStr, setStartDateStr] = useState(() => formatDateISO(new Date()));
  const [endDateStr, setEndDateStr] = useState(defaultEndDate);
  const [selectedDaysOfWeek, setSelectedDaysOfWeek] = useState<number[]>(initialDays);
  const [activeDayTab, setActiveDayTab] = useState<number>(initialDays[0] ?? 1);
  const [dayRoutinesConfig, setDayRoutinesConfig] = useState<Record<number, DayRoutineConfig>>(() =>
    initialBlueprint ? blueprintToConfigs(initialBlueprint) : buildInitialConfigs(getLocale())
  );

  const toggleDay = useCallback(
    (dayId: number) => {
      setSelectedDaysOfWeek((prev) => {
        const isRemoving = prev.includes(dayId);
        if (isRemoving && prev.length === 1) {
          showToast(pickText('Selecciona al menos un día de entrenamiento', 'Select at least one training day'), 'info');
          return prev;
        }
        const next = isRemoving ? prev.filter((d) => d !== dayId) : [...prev, dayId];
        const sorted = next.toSorted((a, b) => (a === 0 ? 7 : a) - (b === 0 ? 7 : b));
        const firstDay = sorted[0];
        if (!sorted.includes(activeDayTab) && firstDay !== undefined) {
          setActiveDayTab(firstDay);
        } else if (!isRemoving) {
          setActiveDayTab(dayId);
        }
        return sorted;
      });

      setDayRoutinesConfig((prev) =>
        prev[dayId]
          ? prev
          : { ...prev, [dayId]: { routineName: defaultRoutineName(getLocale()), muscleGroups: [], exercises: [] } }
      );
    },
    [activeDayTab]
  );

  const setRoutineName = useCallback((dayId: number, routineName: string) => {
    setDayRoutinesConfig((prev) => {
      const current = prev[dayId] ?? { routineName: defaultRoutineName(getLocale()), muscleGroups: [], exercises: [] };
      return { ...prev, [dayId]: { ...current, routineName } };
    });
  }, []);

  const addExercises = useCallback(
    (selected: Exercise[]) => {
      setDayRoutinesConfig((prev) => {
        const current = prev[activeDayTab] ?? {
          routineName: defaultRoutineName(getLocale()),
          muscleGroups: [],
          exercises: []
        };
        const exercises = [...current.exercises, ...selected.map(toDraft)];
        return {
          ...prev,
          [activeDayTab]: { ...current, exercises, muscleGroups: deriveMuscles(exercises, current.muscleGroups) }
        };
      });
    },
    [activeDayTab]
  );

  const updateExerciseParam = useCallback(
    <K extends keyof PlanExerciseDraft>(dayId: number, index: number, key: K, value: PlanExerciseDraft[K]) => {
      setDayRoutinesConfig((prev) => {
        const current = prev[dayId];
        if (!current) return prev;
        const target = current.exercises[index];
        if (!target) return prev;
        const exercises = current.exercises.map((item, idx) => (idx === index ? { ...item, [key]: value } : item));
        return { ...prev, [dayId]: { ...current, exercises } };
      });
    },
    []
  );

  const removeExercise = useCallback((dayId: number, index: number) => {
    setDayRoutinesConfig((prev) => {
      const current = prev[dayId];
      if (!current) return prev;
      const exercises = current.exercises.filter((_, i) => i !== index);
      return { ...prev, [dayId]: { ...current, exercises, muscleGroups: deriveMuscles(exercises, []) } };
    });
  }, []);

  const moveExercise = useCallback((dayId: number, fromIndex: number, toIndex: number) => {
    setDayRoutinesConfig((prev) => {
      const current = prev[dayId];
      if (!current || toIndex < 0 || toIndex >= current.exercises.length) return prev;
      const exercises = [...current.exercises];
      const [moved] = exercises.splice(fromIndex, 1);
      if (!moved) return prev;
      exercises.splice(toIndex, 0, moved);
      return { ...prev, [dayId]: { ...current, exercises } };
    });
  }, []);

  const handleDragStart = useCallback((e: React.DragEvent, index: number) => {
    e.dataTransfer.setData('text/plain', String(index));
  }, []);

  const handleDrop = useCallback(
    (e: React.DragEvent, toIndex: number) => {
      e.preventDefault();
      const fromIndex = parseInt(e.dataTransfer.getData('text/plain'), 10);
      if (!Number.isNaN(fromIndex)) moveExercise(activeDayTab, fromIndex, toIndex);
    },
    [activeDayTab, moveExercise]
  );

  const applyBlueprint = useCallback(
    (blueprint: ProgramBlueprint, opts?: { weightDeltaKg?: number; setDelta?: number; nameOverride?: string }) => {
      const resolved = opts ? applyBlueprintProgression(blueprint, opts) : blueprint;
      const days =
        resolved.selectedDaysOfWeek.length > 0
          ? resolved.selectedDaysOfWeek.toSorted((a, b) => (a === 0 ? 7 : a) - (b === 0 ? 7 : b))
          : [1, 3, 5];
      setSelectedDaysOfWeek(days);
      setActiveDayTab(days[0] ?? 1);
      setDayRoutinesConfig(blueprintToConfigs(resolved));
      if (opts?.nameOverride) setPlanName(opts.nameOverride);
    },
    []
  );

  const toBlueprint = useCallback(
    () => configsToBlueprint(planName, selectedDaysOfWeek, dayRoutinesConfig),
    [planName, selectedDaysOfWeek, dayRoutinesConfig]
  );

  const bumpDraftProgression = useCallback(
    (opts: { weightDeltaKg?: number; setDelta?: number }) => {
      const current = configsToBlueprint(planName, selectedDaysOfWeek, dayRoutinesConfig);
      const next = applyBlueprintProgression(current, opts);
      setDayRoutinesConfig(blueprintToConfigs(next));
    },
    [planName, selectedDaysOfWeek, dayRoutinesConfig]
  );

  const activeConfig: DayRoutineConfig = dayRoutinesConfig[activeDayTab] ?? {
    routineName: defaultRoutineName(getLocale()),
    muscleGroups: [],
    exercises: []
  };

  return {
    planName,
    setPlanName,
    startDateStr,
    setStartDateStr,
    endDateStr,
    setEndDateStr,
    selectedDaysOfWeek,
    activeDayTab,
    setActiveDayTab,
    dayRoutinesConfig,
    activeConfig,
    toggleDay,
    setRoutineName,
    addExercises,
    updateExerciseParam,
    removeExercise,
    moveExercise,
    handleDragStart,
    handleDrop,
    applyBlueprint,
    toBlueprint,
    bumpDraftProgression
  };
}
