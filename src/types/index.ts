/// <reference types="vite/client" />
import type {
  EquipmentModality,
  MuscleGroupCategory,
  Result,
  SetType,
  TrainingTechnique,
  WeightUnit
} from '../../shared/domain';

import type {
  BlueprintDayConfig,
  BlueprintExercise,
  ProgramBlueprint
} from '../../shared/blueprint';
import type {
  AdherenceSummary,
  ExerciseHistorySummary,
  ExercisePrHighlights,
  MuscleVolumeItem
} from '../../shared/analytics';
import type {
  BodyMeasurementRecord,
  LengthUnit,
  MeasurementMetricKey,
  PhotoAngle
} from '../../shared/progress';

export type {
  AdherenceSummary,
  BlueprintDayConfig,
  BlueprintExercise,
  EquipmentModality,
  ExerciseHistorySummary,
  ExercisePrHighlights,
  LengthUnit,
  MeasurementMetricKey,
  MuscleGroupCategory,
  MuscleVolumeItem,
  PhotoAngle,
  ProgramBlueprint,
  Result,
  SetType,
  TrainingTechnique,
  WeightUnit
};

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
  | { kind: 'cloud'; trainer: TrainerUser };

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
  last_trained_date?: string | null;
  adherence_30d_pct?: number | null;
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
  video_url?: string;
  is_custom?: boolean;
}

export interface CustomExerciseInput {
  name: string;
  primary_muscle: MuscleGroupCategory;
  muscle_groups?: string[];
  modality: EquipmentModality;
  equipment?: string;
  description?: string;
  video_url?: string;
}

export interface ProgramTemplate extends ProgramBlueprint {
  id: string;
  description: string;
  created: string;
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
  | { status: 'error'; message: string }
  | { status: 'empty'; routine: DayRoutine | null }
  | { status: 'active'; routine: DayRoutine; exercises: RoutineExercise[] };

export type ClientsState =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'empty' }
  | { status: 'ready'; clients: Client[]; selected: Client };

export type AppModal =
  | { kind: 'none' }
  | { kind: 'new_client' }
  | { kind: 'edit_client'; client: Client }
  | { kind: 'plan_builder'; initialBlueprint?: ProgramBlueprint };

export type TitleEditState =
  | { kind: 'idle' }
  | { kind: 'editing'; draft: string };

export type PlanStatus =
  | { kind: 'archived'; label: string; chipClass: string }
  | { kind: 'finished'; label: string; chipClass: string }
  | { kind: 'upcoming'; label: string; chipClass: string }
  | { kind: 'active'; label: string; chipClass: string };

export type BodyMeasurement = BodyMeasurementRecord;

export type BodyMeasurementInput = Omit<BodyMeasurementRecord, 'id' | 'client_id' | 'created'>;

export interface ProgressPhoto {
  id: string;
  client_id: string;
  date: string;
  angle: PhotoAngle;
  url: string;
  content_type: string;
  notes: string;
  created: string;
}

export type WorkspaceSection = 'training' | 'progress';

export interface CombineDaysPayload {
  targetDateStr: string;
  sourceDateStr: string;
  routineName: string;
  keepTargetExerciseIds: string[];
  copySourceExerciseIds: string[];
}

export interface SessionCheckin {
  id: string;
  client_id: string;
  date: string;
  sleep_score: number | null;
  energy_score: number | null;
  soreness_score: number | null;
  session_rpe: number | null;
  notes: string;
  updated_at: string;
}

export interface SessionCheckinInput {
  date: string;
  sleep_score: number | null;
  energy_score: number | null;
  soreness_score: number | null;
  session_rpe: number | null;
  notes: string;
}

export interface ExerciseHistoryResponse extends ExerciseHistorySummary {
  exercise_id: string;
  exercise_name: string;
  primary_muscle: string;
}

export interface ExercisePrEntry {
  exercise_id: string;
  exercise_name: string;
  primary_muscle: string;
  sessions_count: number;
  last_date: string;
  prs: ExercisePrHighlights;
}

export interface ShareLinkRecord {
  token: string;
  created: string;
}

export interface SharedWorkoutExercise {
  id: string;
  exercise_id: string;
  name: string;
  primary_muscle: string;
  target_sets: number;
  target_reps: string;
  target_rir: number;
  target_weight: number;
  weight_unit: WeightUnit;
  completed_sets: number;
  video_url?: string;
}

export interface SharedWorkoutDay {
  date: string;
  routineName: string | null;
  muscleGroups: string[];
  exercises: SharedWorkoutExercise[];
}

export interface SharedClientPayload {
  clientName: string;
  clientGoal: string;
  trainerName: string;
  weekDates: string[];
  weekWorkouts: SharedWorkoutDay[];
  measurements: BodyMeasurement[];
  adherence: {
    window30d: AdherenceSummary['window30d'];
    currentWeekStreak: number;
    lastTrainedDate: string | null;
  };
}
