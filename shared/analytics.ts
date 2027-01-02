import { LB_PER_KG, type WeightUnit } from './domain.ts';

export interface LoggedExerciseSet {
  date: string;
  set_number: number;
  completed_reps: number;
  weight_used: number;
  weight_unit: WeightUnit;
  actual_rir: number;
}

export interface ExerciseSessionSummary {
  date: string;
  sets: LoggedExerciseSet[];
  topWeightKg: number;
  topReps: number;
  bestE1rmKg: number;
  totalVolumeKg: number;
  completedSets: number;
}

export interface ExercisePrHighlights {
  heaviestLoad: { weightKg: number; reps: number; date: string } | null;
  bestE1rm: { e1rmKg: number; weightKg: number; reps: number; date: string } | null;
  bestSessionVolume: { volumeKg: number; date: string } | null;
}

export interface ExerciseHistorySummary {
  prs: ExercisePrHighlights;
  sessions: ExerciseSessionSummary[];
}

export interface MuscleVolumeItem {
  muscle: string;
  plannedSets: number;
  completedSets: number;
}

export interface AdherenceRoutinePoint {
  date: string;
  routineName: string;
  completedSets: number;
  totalSets: number;
}

export interface AdherenceWindowStats {
  scheduled: number;
  completed: number;
  ratePct: number | null;
}

export interface AdherenceSummary {
  window30d: AdherenceWindowStats;
  overall: AdherenceWindowStats;
  lastTrainedDate: string | null;
  currentWeekStreak: number;
  recentSessions: Array<AdherenceRoutinePoint & { attended: boolean }>;
}

const round1 = (value: number): number => Math.round(value * 10) / 10;

export function toKg(weight: number, unit: WeightUnit): number {
  if (!Number.isFinite(weight) || weight <= 0) return 0;
  return unit === 'lb' ? weight / LB_PER_KG : weight;
}

export function estimateOneRepMaxKg(weightKg: number, reps: number): number {
  if (!Number.isFinite(weightKg) || weightKg <= 0) return 0;
  if (!Number.isFinite(reps) || reps <= 0 || reps > 30) return 0;
  if (reps === 1) return round1(weightKg);
  return round1(weightKg * (1 + reps / 30));
}

function summarizeSingleSession(date: string, sets: LoggedExerciseSet[]): ExerciseSessionSummary {
  const ordered = sets.toSorted((a, b) => a.set_number - b.set_number);
  let topWeightKg = 0;
  let topReps = 0;
  let bestE1rmKg = 0;
  let totalVolumeKg = 0;

  for (const s of ordered) {
    const kg = toKg(s.weight_used, s.weight_unit);
    const e1rm = estimateOneRepMaxKg(kg, s.completed_reps);
    totalVolumeKg += kg * Math.max(0, s.completed_reps);
    if (kg > topWeightKg || (kg === topWeightKg && s.completed_reps > topReps)) {
      topWeightKg = kg;
      topReps = s.completed_reps;
    }
    if (e1rm > bestE1rmKg) bestE1rmKg = e1rm;
  }

  return {
    date,
    sets: ordered,
    topWeightKg: round1(topWeightKg),
    topReps,
    bestE1rmKg: round1(bestE1rmKg),
    totalVolumeKg: Math.round(totalVolumeKg),
    completedSets: ordered.length
  };
}

function pickBestSetPrs(sets: readonly LoggedExerciseSet[]): Pick<ExercisePrHighlights, 'heaviestLoad' | 'bestE1rm'> {
  let heaviestLoad: ExercisePrHighlights['heaviestLoad'] = null;
  let bestE1rm: ExercisePrHighlights['bestE1rm'] = null;

  for (const s of sets) {
    const kg = round1(toKg(s.weight_used, s.weight_unit));
    if (kg <= 0) continue;
    const isHeavier =
      !heaviestLoad ||
      kg > heaviestLoad.weightKg ||
      (kg === heaviestLoad.weightKg && s.completed_reps > heaviestLoad.reps);
    if (isHeavier) {
      heaviestLoad = { weightKg: kg, reps: s.completed_reps, date: s.date };
    }
    const e1rm = estimateOneRepMaxKg(kg, s.completed_reps);
    if (e1rm > 0 && (!bestE1rm || e1rm > bestE1rm.e1rmKg)) {
      bestE1rm = { e1rmKg: e1rm, weightKg: kg, reps: s.completed_reps, date: s.date };
    }
  }
  return { heaviestLoad, bestE1rm };
}

export function summarizeExerciseHistory(sets: readonly LoggedExerciseSet[]): ExerciseHistorySummary {
  const byDate = new Map<string, LoggedExerciseSet[]>();
  for (const s of sets) {
    const bucket = byDate.get(s.date) ?? [];
    bucket.push(s);
    byDate.set(s.date, bucket);
  }

  const sessions = Array.from(byDate.entries())
    .map(([date, list]) => summarizeSingleSession(date, list))
    .toSorted((a, b) => b.date.localeCompare(a.date));

  const { heaviestLoad, bestE1rm } = pickBestSetPrs(sets);
  let bestSessionVolume: ExercisePrHighlights['bestSessionVolume'] = null;
  for (const sess of sessions) {
    if (sess.totalVolumeKg > 0 && (!bestSessionVolume || sess.totalVolumeKg > bestSessionVolume.volumeKg)) {
      bestSessionVolume = { volumeKg: sess.totalVolumeKg, date: sess.date };
    }
  }

  return {
    prs: { heaviestLoad, bestE1rm, bestSessionVolume },
    sessions
  };
}

export interface VolumeExerciseInput {
  primaryMuscle?: string | null;
  plannedSets: number;
  completedSets: number;
}

export function computeWeeklyMuscleVolume(items: readonly VolumeExerciseInput[]): MuscleVolumeItem[] {
  const totals = new Map<string, { plannedSets: number; completedSets: number }>();
  for (const item of items) {
    const muscle = (item.primaryMuscle ?? '').trim();
    if (!muscle) continue;
    const prev = totals.get(muscle) ?? { plannedSets: 0, completedSets: 0 };
    prev.plannedSets += Math.max(0, item.plannedSets);
    prev.completedSets += Math.max(0, item.completedSets);
    totals.set(muscle, prev);
  }

  return Array.from(totals.entries())
    .map(([muscle, counts]) => ({ muscle, ...counts }))
    .toSorted((a, b) => b.plannedSets - a.plannedSets || a.muscle.localeCompare(b.muscle));
}

function shiftIsoDate(dateStr: string, deltaDays: number): string {
  const d = new Date(`${dateStr}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + deltaDays);
  return d.toISOString().slice(0, 10);
}

function mondayWeekKey(dateStr: string): string {
  const d = new Date(`${dateStr}T00:00:00Z`);
  const dow = d.getUTCDay();
  const diff = dow === 0 ? -6 : 1 - dow;
  d.setUTCDate(d.getUTCDate() + diff);
  return d.toISOString().slice(0, 10);
}

function computeWindowStats(points: readonly AdherenceRoutinePoint[]): AdherenceWindowStats {
  const scheduled = points.length;
  const completed = points.filter((p) => p.completedSets > 0).length;
  const ratePct = scheduled > 0 ? Math.round((completed / scheduled) * 100) : null;
  return { scheduled, completed, ratePct };
}

function computeWeekStreak(trainedDates: readonly string[], todayStr: string): number {
  if (trainedDates.length === 0) return 0;
  const trainedWeeks = new Set(trainedDates.map(mondayWeekKey));
  const thisWeek = mondayWeekKey(todayStr);
  const lastWeek = shiftIsoDate(thisWeek, -7);
  let cursor = trainedWeeks.has(thisWeek) ? thisWeek : lastWeek;
  let streak = 0;
  while (trainedWeeks.has(cursor)) {
    streak++;
    cursor = shiftIsoDate(cursor, -7);
  }
  return streak;
}

export function computeAdherenceSummary(
  routines: readonly AdherenceRoutinePoint[],
  todayStr: string
): AdherenceSummary {
  const pastOrToday = routines
    .filter((r) => r.date <= todayStr)
    .toSorted((a, b) => b.date.localeCompare(a.date));

  const start30d = shiftIsoDate(todayStr, -29);
  const last30d = pastOrToday.filter((r) => r.date >= start30d);
  const trainedDates = pastOrToday.filter((r) => r.completedSets > 0).map((r) => r.date);

  return {
    window30d: computeWindowStats(last30d),
    overall: computeWindowStats(pastOrToday),
    lastTrainedDate: trainedDates[0] ?? null,
    currentWeekStreak: computeWeekStreak(trainedDates, todayStr),
    recentSessions: pastOrToday.slice(0, 14).map((r) => ({ ...r, attended: r.completedSets > 0 }))
  };
}
