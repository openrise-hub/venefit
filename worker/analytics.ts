import {
  computeAdherenceSummary,
  summarizeExerciseHistory,
  type AdherenceRoutinePoint,
  type LoggedExerciseSet
} from '../shared/analytics';
import { toWeightUnit } from '../shared/domain';
import type { AuthUser } from './auth';
import { ownsClient } from './clients';
import { json, requireOwnedId, safeDecodeParam } from './http';

interface SetHistoryRow {
  exercise_id: string;
  exercise_name: string | null;
  custom_name: string;
  primary_muscle: string | null;
  date: string;
  set_number: number;
  completed_reps: number;
  weight_used: number;
  weight_unit: string;
  actual_rir: number;
}

interface AdherenceQueryRow {
  date: string;
  routine_name: string;
  total_sets: number | null;
  completed_sets: number | null;
}

function toLoggedSet(row: SetHistoryRow): LoggedExerciseSet {
  return {
    date: row.date,
    set_number: row.set_number,
    completed_reps: row.completed_reps,
    weight_used: row.weight_used,
    weight_unit: toWeightUnit(row.weight_unit),
    actual_rir: row.actual_rir
  };
}

function resolveExerciseMeta(
  exRow: { name: string; primary_muscle: string } | null,
  firstSet: SetHistoryRow | undefined
) {
  if (exRow) return { name: exRow.name, primaryMuscle: exRow.primary_muscle };
  if (!firstSet) return { name: '', primaryMuscle: '' };
  return {
    name: firstSet.custom_name || firstSet.exercise_name || '',
    primaryMuscle: firstSet.primary_muscle || ''
  };
}

export async function getClientExerciseHistory(
  db: D1Database,
  user: AuthUser,
  rawClientId?: string,
  rawExerciseId?: string
): Promise<Response> {
  const owned = await requireOwnedId(rawClientId, 'Cliente no encontrado.', (id) => ownsClient(db, id, user.id));
  if (!owned.ok) return owned.error;
  const exerciseId = safeDecodeParam(rawExerciseId);
  if (!exerciseId) return json({ message: 'Ejercicio inválido.' }, 400);

  const [exRow, setsRes] = await Promise.all([
    db.prepare('SELECT id, name, primary_muscle FROM exercises WHERE id = ?').bind(exerciseId).first<{ id: string; name: string; primary_muscle: string }>(),
    db
      .prepare(
        `SELECT re.exercise_id, e.name AS exercise_name, re.custom_name, e.primary_muscle,
                dsr.date, dsr.set_number, dsr.completed_reps, dsr.weight_used, dsr.weight_unit, dsr.actual_rir
         FROM daily_set_results dsr
         JOIN routine_exercises re ON re.id = dsr.routine_exercise_id
         JOIN plan_routines pr ON pr.id = re.routine_id
         LEFT JOIN exercises e ON e.id = re.exercise_id
         WHERE pr.client_id = ? AND re.exercise_id = ? AND dsr.completed = 1
         ORDER BY dsr.date DESC, dsr.set_number ASC
         LIMIT 500`
      )
      .bind(owned.value, exerciseId)
      .all<SetHistoryRow>()
  ]);

  const rows = setsRes.results ?? [];
  const summary = summarizeExerciseHistory(rows.map(toLoggedSet));
  const meta = resolveExerciseMeta(exRow, rows[0]);

  return json({
    history: {
      exercise_id: exerciseId,
      exercise_name: meta.name,
      primary_muscle: meta.primaryMuscle,
      ...summary
    }
  });
}

export async function listClientPrs(db: D1Database, user: AuthUser, rawClientId?: string): Promise<Response> {
  const owned = await requireOwnedId(rawClientId, 'Cliente no encontrado.', (id) => ownsClient(db, id, user.id));
  if (!owned.ok) return owned.error;

  const res = await db
    .prepare(
      `SELECT re.exercise_id, e.name AS exercise_name, re.custom_name, e.primary_muscle,
              dsr.date, dsr.set_number, dsr.completed_reps, dsr.weight_used, dsr.weight_unit, dsr.actual_rir
       FROM daily_set_results dsr
       JOIN routine_exercises re ON re.id = dsr.routine_exercise_id
       JOIN plan_routines pr ON pr.id = re.routine_id
       LEFT JOIN exercises e ON e.id = re.exercise_id
       WHERE pr.client_id = ? AND dsr.completed = 1
       ORDER BY dsr.date DESC, dsr.set_number ASC
       LIMIT 2000`
    )
    .bind(owned.value)
    .all<SetHistoryRow>();

  const grouped = new Map<string, { name: string; primaryMuscle: string; sets: LoggedExerciseSet[] }>();
  for (const row of res.results ?? []) {
    const existing = grouped.get(row.exercise_id);
    const setItem = toLoggedSet(row);
    if (existing) {
      existing.sets.push(setItem);
    } else {
      grouped.set(row.exercise_id, {
        name: row.exercise_name || row.custom_name || row.exercise_id,
        primaryMuscle: row.primary_muscle || '',
        sets: [setItem]
      });
    }
  }

  const prs = Array.from(grouped.entries())
    .map(([exercise_id, entry]) => {
      const summary = summarizeExerciseHistory(entry.sets);
      return {
        exercise_id,
        exercise_name: entry.name,
        primary_muscle: entry.primaryMuscle,
        sessions_count: summary.sessions.length,
        last_date: summary.sessions[0]?.date ?? '',
        prs: summary.prs
      };
    })
    .toSorted((a, b) => b.last_date.localeCompare(a.last_date));

  return json({ prs });
}

export async function getClientAdherence(db: D1Database, user: AuthUser, rawClientId?: string): Promise<Response> {
  const owned = await requireOwnedId(rawClientId, 'Cliente no encontrado.', (id) => ownsClient(db, id, user.id));
  if (!owned.ok) return owned.error;

  const res = await db
    .prepare(
      `SELECT pr.date, pr.routine_name,
              COALESCE((SELECT SUM(re.target_sets) FROM routine_exercises re WHERE re.routine_id = pr.id), 0) AS total_sets,
              COALESCE((
                SELECT COUNT(*) FROM daily_set_results dsr
                JOIN routine_exercises re ON re.id = dsr.routine_exercise_id
                WHERE re.routine_id = pr.id AND dsr.completed = 1
              ), 0) AS completed_sets
       FROM plan_routines pr
       WHERE pr.client_id = ?
       ORDER BY pr.date DESC
       LIMIT 180`
    )
    .bind(owned.value)
    .all<AdherenceQueryRow>();

  const points: AdherenceRoutinePoint[] = (res.results ?? []).map((r) => ({
    date: r.date,
    routineName: r.routine_name,
    totalSets: Number(r.total_sets ?? 0),
    completedSets: Number(r.completed_sets ?? 0)
  }));

  const todayStr = new Date().toISOString().slice(0, 10);
  return json({ adherence: computeAdherenceSummary(points, todayStr) });
}
