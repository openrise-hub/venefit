import {
  LB_PER_KG,
  type EquipmentModality,
  type MuscleGroupCategory,
  type TrainingTechnique,
  type WeightUnit
} from './domain.ts';

export interface BlueprintExercise {
  exercise_id: string;
  name: string;
  primary_muscle?: MuscleGroupCategory;
  muscle_groups: string[];
  modality?: EquipmentModality;
  group_tag: string;
  technique: TrainingTechnique;
  notes: string;
  target_sets: number;
  target_reps: string;
  target_rir: number;
  target_rest_sec: number;
  target_weight: number;
  weight_unit: WeightUnit;
}

export interface BlueprintDayConfig {
  routineName: string;
  muscleGroups: string[];
  exercises: BlueprintExercise[];
}

export interface ProgramBlueprint {
  name: string;
  selectedDaysOfWeek: number[];
  dayRoutinesConfig: Record<number, BlueprintDayConfig>;
}

export function isSafeVideoUrl(raw: string): boolean {
  const clean = raw.trim();
  if (!clean) return true;
  try {
    const parsed = new URL(clean);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function normalizeVideoUrl(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const clean = raw.trim();
  return isSafeVideoUrl(clean) ? clean : '';
}

function roundHalf(value: number): number {
  return Math.round(value * 2) / 2;
}

export function applyBlueprintProgression(
  blueprint: ProgramBlueprint,
  options: { weightDeltaKg?: number; setDelta?: number; nameOverride?: string }
): ProgramBlueprint {
  const weightDeltaKg = Number.isFinite(options.weightDeltaKg) ? (options.weightDeltaKg ?? 0) : 0;
  const setDelta = Number.isFinite(options.setDelta) ? Math.trunc(options.setDelta ?? 0) : 0;
  const nextConfigs: Record<number, BlueprintDayConfig> = {};

  for (const dayId of blueprint.selectedDaysOfWeek) {
    const cfg = blueprint.dayRoutinesConfig[dayId];
    if (!cfg) continue;
    nextConfigs[dayId] = {
      routineName: cfg.routineName,
      muscleGroups: [...cfg.muscleGroups],
      exercises: cfg.exercises.map((ex) => {
        const deltaInUnit = ex.weight_unit === 'lb' ? weightDeltaKg * LB_PER_KG : weightDeltaKg;
        const nextWeight =
          ex.target_weight > 0 || deltaInUnit > 0
            ? Math.max(0, roundHalf(ex.target_weight + deltaInUnit))
            : 0;
        const nextSets = Math.max(1, Math.min(12, ex.target_sets + setDelta));
        return {
          ...ex,
          muscle_groups: [...ex.muscle_groups],
          target_weight: nextWeight,
          target_sets: nextSets
        };
      })
    };
  }

  return {
    name: options.nameOverride?.trim() || blueprint.name,
    selectedDaysOfWeek: [...blueprint.selectedDaysOfWeek],
    dayRoutinesConfig: nextConfigs
  };
}
