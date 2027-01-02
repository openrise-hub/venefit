import { computeAdherenceSummary, type AdherenceRoutinePoint } from '../shared/analytics';
import type { BodyMeasurementRecord } from '../shared/progress';
import type { AuthUser } from './auth';
import { ownsClient } from './clients';
import { json, requireOwnedId, safeDecodeParam } from './http';
import { loadWorkoutsForDates } from './workouts';

interface ShareLinkRow {
  token: string;
  client_id: string;
  trainer_id: string;
  created: string;
}

interface AdherenceRow {
  date: string;
  routine_name: string;
  total_sets: number | null;
  completed_sets: number | null;
}

function generateShareToken(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(24));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

function getCurrentUtcWeekDates(): string[] {
  const now = new Date();
  const dow = now.getUTCDay();
  const diffToMon = dow === 0 ? -6 : 1 - dow;
  const monday = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + diffToMon));
  const dates: string[] = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date(monday);
    d.setUTCDate(monday.getUTCDate() + i);
    dates.push(d.toISOString().slice(0, 10));
  }
  return dates;
}

export async function getClientShareLink(db: D1Database, user: AuthUser, rawClientId?: string): Promise<Response> {
  const owned = await requireOwnedId(rawClientId, 'Cliente no encontrado.', (id) => ownsClient(db, id, user.id));
  if (!owned.ok) return owned.error;

  const row = await db
    .prepare(
      'SELECT token, created_at AS created FROM client_share_links WHERE client_id = ? AND trainer_id = ? AND revoked_at IS NULL ORDER BY created_at DESC LIMIT 1'
    )
    .bind(owned.value, user.id)
    .first<{ token: string; created: string }>();
  return json({ shareLink: row ?? null });
}

export async function createClientShareLink(db: D1Database, user: AuthUser, rawClientId?: string): Promise<Response> {
  const owned = await requireOwnedId(rawClientId, 'Cliente no encontrado.', (id) => ownsClient(db, id, user.id));
  if (!owned.ok) return owned.error;

  const now = new Date().toISOString();
  const token = generateShareToken();
  await db.batch([
    db
      .prepare('UPDATE client_share_links SET revoked_at = ? WHERE client_id = ? AND trainer_id = ? AND revoked_at IS NULL')
      .bind(now, owned.value, user.id),
    db
      .prepare('INSERT INTO client_share_links (token, client_id, trainer_id, created_at) VALUES (?, ?, ?, ?)')
      .bind(token, owned.value, user.id, now)
  ]);

  return json({ shareLink: { token, created: now } }, 201);
}

export async function revokeClientShareLink(db: D1Database, user: AuthUser, rawClientId?: string): Promise<Response> {
  const owned = await requireOwnedId(rawClientId, 'Cliente no encontrado.', (id) => ownsClient(db, id, user.id));
  if (!owned.ok) return owned.error;

  await db
    .prepare('UPDATE client_share_links SET revoked_at = ? WHERE client_id = ? AND trainer_id = ? AND revoked_at IS NULL')
    .bind(new Date().toISOString(), owned.value, user.id)
    .run();
  return json({ ok: true });
}

interface RawWorkoutEx {
  id: string;
  exercise_id: string;
  custom_name?: string;
  target_sets: number;
  target_reps: string;
  target_rir: number;
  target_weight: number;
  weight_unit: 'kg' | 'lb';
  expandedExercise?: { name: string; primary_muscle: string; video_url?: string };
  setResults?: Record<number, { completed: boolean }>;
}

function sanitizeWeekWorkouts(
  rawMap: Record<string, { routine: { date: string; routine_name: string; muscle_groups: string[] }; exercises: unknown[] } | null>,
  weekDates: readonly string[]
) {
  return weekDates.map((date) => {
    const entry = rawMap[date];
    if (!entry) return { date, routineName: null, muscleGroups: [] as string[], exercises: [] };
    const exercises = (entry.exercises as RawWorkoutEx[]).map((ex) => {
      const completedSets = Object.values(ex.setResults ?? {}).filter((s) => s.completed).length;
      return {
        id: ex.id,
        exercise_id: ex.exercise_id,
        name: ex.custom_name || ex.expandedExercise?.name || ex.exercise_id,
        primary_muscle: ex.expandedExercise?.primary_muscle || '',
        target_sets: ex.target_sets,
        target_reps: ex.target_reps,
        target_rir: ex.target_rir,
        target_weight: ex.target_weight,
        weight_unit: ex.weight_unit,
        completed_sets: completedSets,
        video_url: ex.expandedExercise?.video_url
      };
    });
    return {
      date,
      routineName: entry.routine.routine_name,
      muscleGroups: entry.routine.muscle_groups,
      exercises
    };
  });
}

const PUBLIC_MEASUREMENT_COLS =
  "id, client_id, date, weight, weight_unit, body_fat_pct, neck, shoulders, chest, waist, hips, left_arm, right_arm, left_thigh, right_thigh, left_calf, right_calf, length_unit, '' AS notes, created_at AS created";

export async function getPublicSharedClient(db: D1Database, rawToken?: string): Promise<Response> {
  const token = safeDecodeParam(rawToken);
  if (!token || token.length < 24) return json({ message: 'Enlace inválido o revocado.' }, 404);

  const link = await db
    .prepare(
      'SELECT token, client_id, trainer_id, created_at AS created FROM client_share_links WHERE token = ? AND revoked_at IS NULL'
    )
    .bind(token)
    .first<ShareLinkRow>();
  if (!link) return json({ message: 'Enlace inválido o revocado.' }, 404);

  const weekDates = getCurrentUtcWeekDates();
  const [clientRow, trainerRow, workoutsMap, measRes, adherenceRes] = await Promise.all([
    db.prepare('SELECT name, goal FROM clients WHERE id = ?').bind(link.client_id).first<{ name: string; goal: string }>(),
    db.prepare('SELECT name FROM users WHERE id = ?').bind(link.trainer_id).first<{ name: string }>(),
    loadWorkoutsForDates(db, link.client_id, weekDates, false),
    db
      .prepare(`SELECT ${PUBLIC_MEASUREMENT_COLS} FROM body_measurements WHERE client_id = ? ORDER BY date DESC, created_at DESC LIMIT 2`)
      .bind(link.client_id)
      .all<BodyMeasurementRecord>(),
    db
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
         LIMIT 90`
      )
      .bind(link.client_id)
      .all<AdherenceRow>()
  ]);

  if (!clientRow) return json({ message: 'Enlace inválido o revocado.' }, 404);

  const points: AdherenceRoutinePoint[] = (adherenceRes.results ?? []).map((r) => ({
    date: r.date,
    routineName: r.routine_name,
    totalSets: Number(r.total_sets ?? 0),
    completedSets: Number(r.completed_sets ?? 0)
  }));
  const adherence = computeAdherenceSummary(points, new Date().toISOString().slice(0, 10));

  return json({
    shared: {
      clientName: clientRow.name,
      clientGoal: clientRow.goal,
      trainerName: trainerRow?.name ?? '',
      weekDates,
      weekWorkouts: sanitizeWeekWorkouts(workoutsMap, weekDates),
      measurements: measRes.results ?? [],
      adherence: {
        window30d: adherence.window30d,
        currentWeekStreak: adherence.currentWeekStreak,
        lastTrainedDate: adherence.lastTrainedDate
      }
    }
  });
}
