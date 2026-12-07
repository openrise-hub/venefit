export const MUSCLE_GROUPS = [
  'Pectoral',
  'Hombro',
  'Espalda',
  'Bíceps',
  'Tríceps',
  'Abdomen',
  'Cuádriceps',
  'Isquiotibiales',
  'Aductores',
  'Glúteo',
  'Gemelos',
  'Antebrazo'
] as const;

export type MuscleGroupCategory = (typeof MUSCLE_GROUPS)[number];

export const EQUIPMENT_MODALITIES = ['Peso Libre', 'Poleas', 'Máquinas'] as const;
export type EquipmentModality = (typeof EQUIPMENT_MODALITIES)[number];

export const WEIGHT_UNITS = ['kg', 'lb'] as const;
export type WeightUnit = (typeof WEIGHT_UNITS)[number];

export const TRAINING_TECHNIQUES = [
  'straight',
  'superset',
  'multiseries',
  'dropset',
  'rest_pause',
  'myo_reps',
  'top_backoff'
] as const;
export type TrainingTechnique = (typeof TRAINING_TECHNIQUES)[number];

export const SET_TYPES = ['normal', 'warmup', 'dropset', 'rest_pause', 'myo_rep'] as const;
export type SetType = (typeof SET_TYPES)[number];

export type Result<T, E = string> = { ok: true; value: T } | { ok: false; error: E };

export const LB_PER_KG = 2.20462;
const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_REPLICATION_DAYS = 400;

export function assertNever(value: never): never {
  throw new Error(`Unhandled discriminated union member: ${JSON.stringify(value)}`);
}

export function str(value: unknown, fallback = ''): string {
  if (value === null || value === undefined) return fallback;
  return String(value).trim();
}

export function isIsoDate(value: string): boolean {
  const match = ISO_DATE_RE.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const probe = new Date(Date.UTC(year, month - 1, day));
  return (
    probe.getUTCFullYear() === year &&
    probe.getUTCMonth() === month - 1 &&
    probe.getUTCDate() === day
  );
}

export function isValidEmail(value: string): boolean {
  return value.length <= 254 && EMAIL_RE.test(value);
}

export function toWeightUnit(value: unknown): WeightUnit {
  return value === 'lb' ? 'lb' : 'kg';
}

export function toSetType(value: unknown): SetType {
  for (const candidate of SET_TYPES) {
    if (value === candidate) return candidate;
  }
  return 'normal';
}

export function toTrainingTechnique(value: unknown): TrainingTechnique {
  for (const candidate of TRAINING_TECHNIQUES) {
    if (value === candidate) return candidate;
  }
  return 'straight';
}

export function parseRir(value: unknown, fallback = 2): number {
  if (value === '' || value === null || value === undefined) return fallback;
  const parsed = Number.parseInt(String(value), 10);
  if (Number.isNaN(parsed)) return fallback;
  return Math.max(0, Math.min(10, parsed));
}

export function parseNonNegativeInt(value: unknown, fallback = 0): number {
  if (value === '' || value === null || value === undefined) return fallback;
  const parsed = Number.parseInt(String(value), 10);
  return Number.isNaN(parsed) || parsed < 0 ? fallback : parsed;
}

export function parsePositiveInt(value: unknown, fallback: number): number {
  const parsed = parseNonNegativeInt(value, fallback);
  return parsed > 0 ? parsed : fallback;
}

export function parseNonNegativeFloat(value: unknown, fallback = 0): number {
  if (value === '' || value === null || value === undefined) return fallback;
  const parsed = Number.parseFloat(String(value));
  return Number.isNaN(parsed) || parsed < 0 ? fallback : parsed;
}

export function toKg(weight: number, unit: WeightUnit): number {
  return unit === 'lb' ? weight / LB_PER_KG : weight;
}

export function generatePlanDates(
  startStr: string,
  endStr: string,
  days: readonly number[]
): Array<{ dateStr: string; dayOfWeek: number }> {
  if (!isIsoDate(startStr) || !isIsoDate(endStr) || days.length === 0) return [];
  const start = new Date(`${startStr}T00:00:00Z`);
  const end = new Date(`${endStr}T00:00:00Z`);
  const diffDays = Math.floor((end.getTime() - start.getTime()) / 86_400_000) + 1;
  if (diffDays <= 0) return [];

  const totalDays = Math.min(MAX_REPLICATION_DAYS, diffDays);
  const allowedDays = new Set(days);
  const out: Array<{ dateStr: string; dayOfWeek: number }> = [];

  for (let i = 0; i < totalDays; i++) {
    const cur = new Date(start.getTime() + i * 86_400_000);
    const dayOfWeek = cur.getUTCDay();
    if (allowedDays.has(dayOfWeek)) {
      out.push({ dateStr: cur.toISOString().slice(0, 10), dayOfWeek });
    }
  }
  return out;
}

export interface FilterableExercise {
  name: string;
  primary_muscle: string;
  muscle_groups: readonly string[];
  modality: string;
  equipment: string;
  description: string;
}

export interface ExerciseFilterCriteria {
  muscles?: readonly string[];
  modality?: string;
  searchQuery?: string;
  includeSecondary?: boolean;
}

function matchesSearch(ex: FilterableExercise, query: string): boolean {
  if (!query) return true;
  return [ex.name, ex.primary_muscle, ex.description, ex.equipment].some((f) =>
    f.toLowerCase().includes(query)
  );
}

function matchesMuscles(
  ex: FilterableExercise,
  targetMuscles: readonly string[],
  includeSecondary: boolean
): boolean {
  if (targetMuscles.length === 0) return true;
  const primary = ex.primary_muscle.trim().toLowerCase();
  if (targetMuscles.includes(primary)) return true;
  if (!includeSecondary) return false;
  const secondary = ex.muscle_groups.map((g) => g.toLowerCase());
  return targetMuscles.some((tg) => primary.includes(tg) || secondary.some((g) => g.includes(tg)));
}

export function filterExercises<T extends FilterableExercise>(
  catalog: readonly T[],
  criteria: ExerciseFilterCriteria
): T[] {
  const query = (criteria.searchQuery ?? '').trim().toLowerCase();
  const mod = (criteria.modality ?? '').trim().toLowerCase();
  const targetMuscles = (criteria.muscles ?? []).map((m) => m.trim().toLowerCase()).filter(Boolean);
  const includeSecondary = criteria.includeSecondary === true;

  return catalog.filter((ex) => {
    if (!matchesSearch(ex, query)) return false;
    if (mod && mod !== 'todos' && ex.modality.toLowerCase() !== mod) return false;
    return matchesMuscles(ex, targetMuscles, includeSecondary);
  });
}

export interface RawSetFields {
  routine_exercise_id?: unknown;
  date?: unknown;
  set_number?: unknown;
  set_type?: unknown;
  completed_reps?: unknown;
  weight_used?: unknown;
  weight_unit?: unknown;
  actual_rir?: unknown;
  drop_details?: unknown;
  completed?: unknown;
}

export interface NormalizedSetFields {
  routine_exercise_id: string;
  date: string;
  set_number: number;
  set_type: SetType;
  completed_reps: number;
  weight_used: number;
  weight_unit: WeightUnit;
  actual_rir: number;
  drop_details: Array<{ weight: number; reps: number; unit?: WeightUnit }>;
  completed: boolean;
}

export function normalizeSetFields(raw: RawSetFields): NormalizedSetFields {
  const setNumber = parseNonNegativeInt(raw.set_number, 1);
  return {
    routine_exercise_id: str(raw.routine_exercise_id),
    date: str(raw.date),
    set_number: setNumber > 0 ? setNumber : 1,
    set_type: toSetType(raw.set_type),
    completed_reps: parseNonNegativeInt(raw.completed_reps, 0),
    weight_used: parseNonNegativeFloat(raw.weight_used, 0),
    weight_unit: toWeightUnit(raw.weight_unit),
    actual_rir: parseRir(raw.actual_rir, 2),
    drop_details: Array.isArray(raw.drop_details) ? raw.drop_details : [],
    completed: raw.completed === true
  };
}
