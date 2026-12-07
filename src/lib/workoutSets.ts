import { assertNever, toKg } from '../../shared/domain.ts';
import type { PreviousSetSnapshot, RoutineExercise, SetFieldUpdate, SetType, WeightUnit } from '../types';

export interface SetRowDraft {
  weight: string;
  reps: string;
  unit: WeightUnit;
  rir: number;
  set_type: SetType;
  completed: boolean;
}

export type SetsMap = Record<string, Record<number, SetRowDraft>>;

export function parseFirstRepTarget(targetReps?: string): string {
  const match = targetReps?.match(/\d+/);
  return match?.[0] ?? '';
}

function resolveInitialWeight(
  savedWeight: number | undefined,
  prevRowWeight: string | undefined,
  targetWeight: number
): string {
  if (savedWeight !== undefined) return String(savedWeight);
  if (prevRowWeight) return prevRowWeight;
  return targetWeight > 0 ? String(targetWeight) : '';
}

function buildRowForSet(ex: RoutineExercise, setNum: number, numSets: number, prevRow?: SetRowDraft): SetRowDraft {
  const saved = ex.setResults?.[setNum];
  if (saved) {
    return {
      reps: String(saved.completed_reps),
      weight: String(saved.weight_used),
      unit: saved.weight_unit,
      rir: saved.actual_rir,
      set_type: saved.set_type,
      completed: saved.completed
    };
  }
  const defaultType: SetType = ex.technique === 'dropset' && setNum === numSets ? 'dropset' : 'normal';
  return {
    reps: '',
    weight: resolveInitialWeight(undefined, prevRow?.weight, ex.target_weight),
    unit: prevRow?.unit ?? ex.weight_unit,
    rir: ex.target_rir,
    set_type: defaultType,
    completed: false
  };
}

export function buildEffectiveSets(exercises: readonly RoutineExercise[], overrides: SetsMap): SetsMap {
  const result: SetsMap = {};
  for (const ex of exercises) {
    const bucket: Record<number, SetRowDraft> = {};
    const numSets = ex.target_sets || 3;
    for (let s = 1; s <= numSets; s++) {
      bucket[s] = overrides[ex.id]?.[s] ?? buildRowForSet(ex, s, numSets, s > 1 ? bucket[s - 1] : undefined);
    }
    result[ex.id] = bucket;
  }
  return result;
}

export function fallbackSetRow(exMeta?: RoutineExercise): SetRowDraft {
  return {
    weight: exMeta?.target_weight ? String(exMeta.target_weight) : '',
    reps: '',
    unit: exMeta?.weight_unit ?? 'kg',
    rir: exMeta?.target_rir ?? 2,
    set_type: 'normal',
    completed: false
  };
}

function resolveCompletedReps(
  currentReps: string,
  completed: boolean,
  prevReps: string | undefined,
  targetReps: string | undefined
): string {
  if (!completed || currentReps) return currentReps;
  return prevReps || parseFirstRepTarget(targetReps);
}

export function applySetUpdate(
  current: SetRowDraft,
  exSets: Record<number, SetRowDraft>,
  exMeta: RoutineExercise | undefined,
  setNum: number,
  update: SetFieldUpdate
): SetRowDraft {
  switch (update.field) {
    case 'weight':
      return { ...current, weight: update.value };
    case 'reps':
      return { ...current, reps: update.value };
    case 'rir':
      return { ...current, rir: update.value };
    case 'completed':
      return {
        ...current,
        reps: resolveCompletedReps(current.reps, update.value, exSets[setNum - 1]?.reps, exMeta?.target_reps),
        completed: update.value
      };
    case 'prefill':
      return {
        ...current,
        weight: update.weight,
        reps: update.reps,
        unit: update.unit,
        rir: update.rir
      };
    default:
      return assertNever(update);
  }
}

export function computeGroupLabels(exercises: readonly RoutineExercise[]): Record<string, string> {
  const counts: Record<string, number> = {};
  const labels: Record<string, string> = {};
  for (const ex of exercises) {
    if (!ex.group_tag) continue;
    const tag = ex.group_tag.toUpperCase();
    counts[tag] = (counts[tag] ?? 0) + 1;
    labels[ex.id] = `${tag}${counts[tag]}`;
  }
  return labels;
}

export function computeSessionStats(exercises: readonly RoutineExercise[], setsState: SetsMap) {
  let totalSets = 0;
  let completedSets = 0;
  let totalVolumeKg = 0;

  for (const ex of exercises) {
    const count = ex.target_sets || 3;
    totalSets += count;
    const bucket = setsState[ex.id];
    for (let s = 1; s <= count; s++) {
      const row = bucket?.[s];
      if (!row?.completed) continue;
      completedSets++;
      const weight = Number.parseFloat(row.weight) || 0;
      const reps = Number.parseInt(row.reps, 10) || 0;
      totalVolumeKg += toKg(weight, row.unit) * reps;
    }
  }
  return {
    totalSets,
    completedSets,
    pct: totalSets > 0 ? Math.round((completedSets / totalSets) * 100) : 0,
    totalVolumeKg: Math.round(totalVolumeKg)
  };
}

export function isProgressionOverPrev(
  row: SetRowDraft | undefined,
  prev: PreviousSetSnapshot | undefined
): boolean {
  if (!row?.completed || !prev) return false;
  const curVol = toKg(Number.parseFloat(row.weight) || 0, row.unit) * (Number.parseInt(row.reps, 10) || 0);
  const prevVol = toKg(prev.weight_used, prev.weight_unit) * prev.completed_reps;
  return curVol > prevVol && prevVol > 0;
}
