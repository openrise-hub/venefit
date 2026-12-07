/// <reference types="vite/client" />

export type MuscleGroupCategory =
  | 'Pectoral'
  | 'Hombro'
  | 'Espalda'
  | 'Bíceps'
  | 'Tríceps'
  | 'Abdomen'
  | 'Cuádriceps'
  | 'Isquiotibiales'
  | 'Aductores'
  | 'Glúteo'
  | 'Gemelos'
  | 'Antebrazo';

export type EquipmentModality = 'Peso Libre' | 'Poleas' | 'Máquinas';
export type WeightUnit = 'kg' | 'lb';

export type TrainingTechnique =
  | 'straight'
  | 'superset'
  | 'multiseries'
  | 'dropset'
  | 'rest_pause'
  | 'myo_reps'
  | 'top_backoff';

export type SetType = 'normal' | 'warmup' | 'dropset' | 'rest_pause' | 'myo_rep';

export interface DropDetail {
  weight: number;
  reps: number;
  unit?: WeightUnit;
}

export interface TrainerUser {
  id: string;
  email: string;
  name: string;
}

export type AuthSession =
  | { kind: 'anonymous' }
  | { kind: 'preview'; trainer: TrainerUser }
  | { kind: 'cloud'; token: string; trainer: TrainerUser };

export interface Client {
  id: string;
  name: string;
  email: string;
  phone: string;
  goal: string;
  current_weight: number;
  height: number;
  notes: string;
  created: string;
  updated?: string;
}

export type ClientInput = Partial<Omit<Client, 'id' | 'created' | 'updated'>> & { name: string };

export interface Exercise {
  id: string;
  name: string;
  primary_muscle: MuscleGroupCategory;
  muscle_groups: string[];
  modality: EquipmentModality;
  equipment: string;
  description: string;
}

export interface ExerciseSetResult {
  id?: string;
  routine_exercise_id: string;
  date: string;
  set_number: number;
  set_type: SetType;
  completed_reps: number;
  weight_used: number;
  weight_unit: WeightUnit;
  actual_rir: number;
  drop_details: DropDetail[];
  completed: boolean;
}

export interface SetInputPayload {
  routine_exercise_id: string;
  date: string;
  set_number: number;
  set_type?: SetType;
  completed_reps?: number | string;
  weight_used?: number | string;
  weight_unit?: WeightUnit;
  actual_rir?: number;
  drop_details?: DropDetail[];
  completed?: boolean;
}

export interface PreviousSetSnapshot {
  date: string;
  set_number: number;
  completed_reps: number;
  weight_used: number;
  weight_unit: WeightUnit;
  actual_rir: number;
}

export interface RoutineExercise {
  id: string;
  routine_id: string;
  exercise_id: string;
  custom_name?: string;
  sort_order: number;
  group_tag: string;
  technique: TrainingTechnique;
  notes: string;
  target_sets: number;
  target_reps: string;
  target_rir: number;
  target_rest_sec: number;
  target_weight: number;
  weight_unit: WeightUnit;
  expandedExercise?: Exercise;
  setResults?: Record<number, ExerciseSetResult>;
  previousSets?: Record<number, PreviousSetSnapshot>;
}

export interface ClientPlan {
  id: string;
  client_id: string;
  name: string;
  start_date: string;
  end_date: string;
  notes: string;
  created: string;
}

export interface DayRoutine {
  id: string;
  plan_id?: string | null;
  client_id: string;
  date: string;
  day_of_week: number;
  routine_name: string;
  muscle_groups: string[];
}

export interface DayWorkout {
  routine: DayRoutine;
  exercises: RoutineExercise[];
}

export interface PlanExerciseDraft {
  draftId: string;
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

export interface DayRoutineConfig {
  routineName: string;
  muscleGroups: string[];
  exercises: PlanExerciseDraft[];
}

export type SetFieldUpdate =
  | { field: 'weight'; value: string }
  | { field: 'reps'; value: string }
  | { field: 'rir'; value: number }
  | { field: 'completed'; value: boolean }
  | { field: 'prefill'; weight: string; reps: string; unit: WeightUnit; rir: number };

export type DayWorkoutState =
  | { status: 'loading' }
  | { status: 'empty'; routine: DayRoutine | null }
  | { status: 'active'; routine: DayRoutine; exercises: RoutineExercise[] };

export type AppModal =
  | { kind: 'none' }
  | { kind: 'new_client' }
  | { kind: 'edit_client'; client: Client }
  | { kind: 'plan_builder' };

export type PlanStatus =
  | { kind: 'archived'; label: 'Archivado'; chipClass: string }
  | { kind: 'finished'; label: 'Finalizado'; chipClass: string }
  | { kind: 'upcoming'; label: 'Próximo'; chipClass: string }
  | { kind: 'active'; label: 'Activo'; chipClass: string };
