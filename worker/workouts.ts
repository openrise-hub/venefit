import {
  deriveCombinedMuscleGroups,
  resolveCombinedTitle,
  selectExercisesForCombine
} from '../shared/combine';
import {
  generatePlanDates,
  isIsoDate,
  normalizeSetFields,
  parseNonNegativeFloat,
  parsePositiveInt,
  parseRir,
  str,
  toTrainingTechnique,
  toWeightUnit
} from '../shared/domain';
import type { AuthUser } from './auth';
import { ownsClient } from './clients';
import {
  json,
  parseJsonBody,
  parseJsonStringList,
  parseJsonUnknownList,
  requireOwnedId,
  safeDecodeParam,
  sqlPlaceholders
} from './http';

interface ExerciseRow {
  id: string; name: string; primary_muscle: string; muscle_groups: string;
  modality: string; equipment: string; description: string;
  video_url?: string; trainer_id?: string | null;
}

interface RoutineRow {
  id: string; plan_id: string | null; client_id: string; date: string;
  day_of_week: number; routine_name: string; muscle_groups: string;
}

interface RoutineExerciseRow {
  id: string; routine_id: string; exercise_id: string; custom_name: string;
  sort_order: number; group_tag: string; technique: string; notes: string;
  target_sets: number; target_reps: string; target_rir: number;
  target_rest_sec: number; target_weight: number; weight_unit: 'kg' | 'lb';
}

interface RoutineExerciseJoinRow extends RoutineExerciseRow {
  ex_name: string | null; ex_primary_muscle: string | null; ex_muscle_groups: string | null;
  ex_modality: string | null; ex_equipment: string | null; ex_description: string | null;
  ex_video_url?: string | null; ex_trainer_id?: string | null;
}

interface SetResultRow {
  id: string; routine_exercise_id: string; date: string; set_number: number; set_type: string;
  completed_reps: number; weight_used: number; weight_unit: 'kg' | 'lb';
  actual_rir: number; drop_details: string; completed: number;
}

interface PreviousSetRow {
  exercise_id: string; date: string; set_number: number; completed_reps: number;
  weight_used: number; weight_unit: 'kg' | 'lb'; actual_rir: number;
}

type PreviousSetItem = Omit<PreviousSetRow, 'exercise_id'>;

const INSERT_ROUTINE_EX_SQL =
  `INSERT INTO routine_exercises
     (id, routine_id, exercise_id, custom_name, sort_order, group_tag, technique, notes, target_sets, target_reps, target_rir, target_rest_sec, target_weight, weight_unit)
   VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`;

const formatRoutine = (r: RoutineRow) => ({ ...r, muscle_groups: parseJsonStringList(r.muscle_groups) });
export const formatExercise = (e: ExerciseRow) => ({
  id: e.id,
  name: e.name,
  primary_muscle: e.primary_muscle,
  muscle_groups: parseJsonStringList(e.muscle_groups),
  modality: e.modality,
  equipment: e.equipment,
  description: e.description,
  video_url: e.video_url || undefined,
  is_custom: Boolean(e.trainer_id)
});

const formatSet = (sr: SetResultRow) => ({
  id: sr.id,
  routine_exercise_id: sr.routine_exercise_id,
  date: sr.date,
  set_number: sr.set_number,
  set_type: sr.set_type || 'normal',
  completed_reps: sr.completed_reps,
  weight_used: sr.weight_used,
  weight_unit: toWeightUnit(sr.weight_unit),
  actual_rir: sr.actual_rir,
  drop_details: parseJsonUnknownList(sr.drop_details),
  completed: sr.completed === 1
});

function formatJoinedExercise(
  re: RoutineExerciseJoinRow,
  setResults: Record<number, ReturnType<typeof formatSet>>,
  previousSets: Record<number, PreviousSetItem>
) {
  return {
    id: re.id, routine_id: re.routine_id, exercise_id: re.exercise_id,
    custom_name: re.custom_name || undefined, sort_order: re.sort_order,
    group_tag: re.group_tag || '', technique: toTrainingTechnique(re.technique),
    notes: re.notes || '', target_sets: re.target_sets, target_reps: re.target_reps,
    target_rir: re.target_rir, target_rest_sec: re.target_rest_sec,
    target_weight: re.target_weight, weight_unit: toWeightUnit(re.weight_unit),
    expandedExercise: re.ex_name
      ? {
          id: re.exercise_id, name: re.ex_name, primary_muscle: re.ex_primary_muscle ?? '',
          muscle_groups: parseJsonStringList(re.ex_muscle_groups), modality: re.ex_modality ?? '',
          equipment: re.ex_equipment ?? '', description: re.ex_description ?? '',
          video_url: re.ex_video_url || undefined, is_custom: Boolean(re.ex_trainer_id)
        }
      : undefined,
    setResults,
    previousSets
  };
}

const ownsRoutine = async (db: D1Database, routineId: string, trainerId: string): Promise<boolean> =>
  Boolean(
    await db
      .prepare('SELECT pr.id FROM plan_routines pr JOIN clients c ON c.id = pr.client_id WHERE pr.id = ? AND c.trainer_id = ?')
      .bind(routineId, trainerId)
      .first()
  );

const findOwnedRoutineEx = (db: D1Database, reId: string, trainerId: string) =>
  db
    .prepare(
      `SELECT re.* FROM routine_exercises re
       JOIN plan_routines pr ON pr.id = re.routine_id
       JOIN clients c ON c.id = pr.client_id
       WHERE re.id = ? AND c.trainer_id = ?`
    )
    .bind(reId, trainerId)
    .first<RoutineExerciseRow>();

function buildRoutineExerciseRecord(routineId: string, exerciseId: string, sortOrder: number, body: Record<string, unknown>) {
  return {
    id: crypto.randomUUID(), routine_id: routineId, exercise_id: exerciseId,
    custom_name: str(body.custom_name), sort_order: sortOrder,
    group_tag: str(body.group_tag), technique: toTrainingTechnique(body.technique),
    notes: str(body.notes), target_sets: parsePositiveInt(body.target_sets, 3),
    target_reps: str(body.target_reps, '10-12'), target_rir: parseRir(body.target_rir, 2),
    target_rest_sec: parsePositiveInt(body.target_rest_sec, 90),
    target_weight: parseNonNegativeFloat(body.target_weight, 0),
    weight_unit: toWeightUnit(body.weight_unit)
  };
}

function bindRoutineExerciseInsert(db: D1Database, r: ReturnType<typeof buildRoutineExerciseRecord>) {
  return db
    .prepare(INSERT_ROUTINE_EX_SQL)
    .bind(r.id, r.routine_id, r.exercise_id, r.custom_name, r.sort_order, r.group_tag, r.technique, r.notes, r.target_sets, r.target_reps, r.target_rir, r.target_rest_sec, r.target_weight, r.weight_unit);
}

async function loadPreviousSets(db: D1Database, clientId: string, beforeDate: string, exerciseIds: readonly string[]) {
  const result = new Map<string, Record<number, PreviousSetItem>>();
  const uniqueIds = Array.from(new Set(exerciseIds));
  if (uniqueIds.length === 0) return result;

  const rows = await db
    .prepare(
      `SELECT re.exercise_id, dsr.date, dsr.set_number, dsr.completed_reps, dsr.weight_used, dsr.weight_unit, dsr.actual_rir
       FROM daily_set_results dsr
       JOIN routine_exercises re ON re.id = dsr.routine_exercise_id
       JOIN plan_routines pr ON pr.id = re.routine_id
       WHERE pr.client_id = ? AND re.exercise_id IN (${sqlPlaceholders(uniqueIds.length)}) AND dsr.date < ? AND dsr.completed = 1
       ORDER BY dsr.date DESC, dsr.set_number ASC`
    )
    .bind(clientId, ...uniqueIds, beforeDate)
    .all<PreviousSetRow>();

  const latestDateByEx = new Map<string, string>();
  for (const row of rows.results ?? []) {
    const latest = latestDateByEx.get(row.exercise_id);
    if (latest && latest !== row.date) continue;
    if (!latest) latestDateByEx.set(row.exercise_id, row.date);
    const bucket = result.get(row.exercise_id) ?? {};
    bucket[row.set_number] = {
      date: row.date, set_number: row.set_number, completed_reps: row.completed_reps,
      weight_used: row.weight_used, weight_unit: toWeightUnit(row.weight_unit), actual_rir: row.actual_rir
    };
    result.set(row.exercise_id, bucket);
  }
  return result;
}

async function loadSetsByExercise(db: D1Database, routineExIds: readonly string[]) {
  const setsByEx = new Map<string, Record<number, ReturnType<typeof formatSet>>>();
  if (routineExIds.length === 0) return setsByEx;

  const setsRes = await db
    .prepare(`SELECT * FROM daily_set_results WHERE routine_exercise_id IN (${sqlPlaceholders(routineExIds.length)})`)
    .bind(...routineExIds)
    .all<SetResultRow>();
  for (const sr of setsRes.results ?? []) {
    const bucket = setsByEx.get(sr.routine_exercise_id) ?? {};
    bucket[sr.set_number] = formatSet(sr);
    setsByEx.set(sr.routine_exercise_id, bucket);
  }
  return setsByEx;
}

async function loadRoutineByDate(db: D1Database, clientId: string, dates: readonly string[]) {
  const res = await db
    .prepare(`SELECT id, plan_id, client_id, date, day_of_week, routine_name, muscle_groups FROM plan_routines WHERE client_id = ? AND date IN (${sqlPlaceholders(dates.length)}) ORDER BY created_at DESC`)
    .bind(clientId, ...dates)
    .all<RoutineRow>();
  const map = new Map<string, RoutineRow>();
  for (const r of res.results ?? []) {
    if (!map.has(r.date)) map.set(r.date, r);
  }
  return map;
}

async function loadRoutineExerciseRows(db: D1Database, routineIds: readonly string[]) {
  const res = await db
    .prepare(
      `SELECT re.*, e.name AS ex_name, e.primary_muscle AS ex_primary_muscle, e.muscle_groups AS ex_muscle_groups,
              e.modality AS ex_modality, e.equipment AS ex_equipment, e.description AS ex_description,
              e.video_url AS ex_video_url, e.trainer_id AS ex_trainer_id
       FROM routine_exercises re LEFT JOIN exercises e ON e.id = re.exercise_id
       WHERE re.routine_id IN (${sqlPlaceholders(routineIds.length)}) ORDER BY re.sort_order ASC`
    )
    .bind(...routineIds)
    .all<RoutineExerciseJoinRow>();
  return res.results ?? [];
}

function groupExercisesByRoutine(
  exRows: readonly RoutineExerciseJoinRow[],
  setsByEx: ReadonlyMap<string, Record<number, ReturnType<typeof formatSet>>>,
  previousByEx: ReadonlyMap<string, Record<number, PreviousSetItem>>
) {
  const exByRoutine = new Map<string, unknown[]>();
  for (const re of exRows) {
    const list = exByRoutine.get(re.routine_id) ?? [];
    list.push(formatJoinedExercise(re, setsByEx.get(re.id) ?? {}, previousByEx.get(re.exercise_id) ?? {}));
    exByRoutine.set(re.routine_id, list);
  }
  return exByRoutine;
}

export async function loadWorkoutsForDates(db: D1Database, clientId: string, dates: readonly string[], includePrevious = false) {
  const result: Record<string, { routine: ReturnType<typeof formatRoutine>; exercises: unknown[] } | null> =
    Object.fromEntries(dates.map((d) => [d, null]));
  if (dates.length === 0) return result;

  const routineByDate = await loadRoutineByDate(db, clientId, dates);
  const routineIds = Array.from(routineByDate.values(), (r) => r.id);
  if (routineIds.length === 0) return result;

  const exRows = await loadRoutineExerciseRows(db, routineIds);
  const setsByEx = await loadSetsByExercise(db, exRows.map((re) => re.id));
  const singleDate = includePrevious && dates.length === 1 ? dates[0] : undefined;
  const previousByEx = singleDate
    ? await loadPreviousSets(db, clientId, singleDate, exRows.map((re) => re.exercise_id))
    : new Map<string, Record<number, PreviousSetItem>>();

  const exByRoutine = groupExercisesByRoutine(exRows, setsByEx, previousByEx);
  for (const [dateStr, r] of routineByDate) {
    result[dateStr] = { routine: formatRoutine(r), exercises: exByRoutine.get(r.id) ?? [] };
  }
  return result;
}

interface DayConfigInput { routineName?: unknown; muscleGroups?: unknown; exercises?: unknown }

function appendDayRoutineStatements(
  db: D1Database,
  stmts: D1PreparedStatement[],
  meta: { planId: string; clientId: string; dateStr: string; dayOfWeek: number; now: string },
  config: DayConfigInput
): void {
  const routineId = crypto.randomUUID();
  const muscles = Array.isArray(config.muscleGroups) ? config.muscleGroups.map(String) : [];
  stmts.push(
    db
      .prepare('INSERT INTO plan_routines (id, plan_id, client_id, date, day_of_week, routine_name, muscle_groups, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
      .bind(routineId, meta.planId, meta.clientId, meta.dateStr, meta.dayOfWeek, str(config.routineName, 'Rutina del Día'), JSON.stringify(muscles), meta.now)
  );
  const exercises = Array.isArray(config.exercises) ? config.exercises : [];
  for (const [idx, rawEx] of exercises.entries()) {
    if (typeof rawEx !== 'object' || rawEx === null) continue;
    const ex = rawEx as Record<string, unknown>;
    stmts.push(bindRoutineExerciseInsert(db, buildRoutineExerciseRecord(routineId, str(ex.exercise_id), idx + 1, ex)));
  }
}

function parseReplicateRequest(body: Record<string, unknown>) {
  const clientId = str(body.clientId);
  const planName = str(body.planName);
  const startDateStr = str(body.startDateStr);
  const endDateStr = str(body.endDateStr);
  if (!clientId || !planName || !isIsoDate(startDateStr) || !isIsoDate(endDateStr)) return null;
  const selectedDays = Array.isArray(body.selectedDaysOfWeek) ? body.selectedDaysOfWeek.map(Number) : [];
  const dayConfig = (typeof body.dayRoutinesConfig === 'object' && body.dayRoutinesConfig !== null ? body.dayRoutinesConfig : {}) as Record<string, DayConfigInput | undefined>;
  return { clientId, planName, startDateStr, endDateStr, selectedDays, dayConfig };
}

export async function replicatePlan(request: Request, db: D1Database, user: AuthUser): Promise<Response> {
  const parsed = await parseJsonBody(request);
  if (!parsed.ok) return parsed.error;
  const input = parseReplicateRequest(parsed.value);
  if (!input) return json({ message: 'Datos del plan incompletos o fechas inválidas.' }, 400);
  if (!(await ownsClient(db, input.clientId, user.id))) return json({ message: 'Cliente no encontrado.' }, 404);

  const planId = crypto.randomUUID();
  const now = new Date().toISOString();
  const dates = generatePlanDates(input.startDateStr, input.endDateStr, input.selectedDays);
  const stmts: D1PreparedStatement[] = [
    db.prepare("INSERT INTO workout_plans (id, client_id, name, start_date, end_date, notes, created_at) VALUES (?, ?, ?, ?, ?, '', ?)")
      .bind(planId, input.clientId, input.planName, input.startDateStr, input.endDateStr, now)
  ];

  for (const item of dates) {
    const config = input.dayConfig[String(item.dayOfWeek)];
    if (config) appendDayRoutineStatements(db, stmts, { planId, clientId: input.clientId, dateStr: item.dateStr, dayOfWeek: item.dayOfWeek, now }, config);
  }

  const chunks: D1PreparedStatement[][] = [];
  for (let i = 0; i < stmts.length; i += 80) chunks.push(stmts.slice(i, i + 80));
  await Promise.all(chunks.map((chunk) => db.batch(chunk)));
  return json({ plan: { id: planId, client_id: input.clientId, name: input.planName, start_date: input.startDateStr, end_date: input.endDateStr, notes: '', created: now }, replicatedDays: dates.length }, 201);
}

export async function patchPlan(request: Request, db: D1Database, user: AuthUser, rawId?: string): Promise<Response> {
  const planId = safeDecodeParam(rawId);
  if (!planId) return json({ message: 'Identificador inválido.' }, 400);
  const parsed = await parseJsonBody(request);
  if (!parsed.ok) return parsed.error;

  const planRow = await db
    .prepare('SELECT wp.id, wp.notes FROM workout_plans wp JOIN clients c ON c.id = wp.client_id WHERE wp.id = ? AND c.trainer_id = ?')
    .bind(planId, user.id)
    .first<{ id: string; notes: string }>();
  if (!planRow) return json({ message: 'Plan no encontrado.' }, 404);

  let notes = typeof parsed.value.notes === 'string' ? parsed.value.notes : planRow.notes;
  if (parsed.value.shouldArchive === true && !notes.includes('[ARCHIVADO]')) notes = `[ARCHIVADO] ${notes}`.trim();
  if (parsed.value.shouldArchive === false) notes = notes.replace('[ARCHIVADO]', '').trim();
  await db.prepare('UPDATE workout_plans SET notes = ? WHERE id = ?').bind(notes, planId).run();
  return json({ ok: true, notes });
}

export async function deletePlan(db: D1Database, user: AuthUser, rawId?: string): Promise<Response> {
  const owned = await requireOwnedId(rawId, 'Plan no encontrado.', async (id) =>
    Boolean(await db.prepare('SELECT wp.id FROM workout_plans wp JOIN clients c ON c.id = wp.client_id WHERE wp.id = ? AND c.trainer_id = ?').bind(id, user.id).first())
  );
  if (!owned.ok) return owned.error;
  await db.prepare('DELETE FROM workout_plans WHERE id = ?').bind(owned.value).run();
  return json({ ok: true });
}

export async function createAdHocRoutine(request: Request, db: D1Database, user: AuthUser): Promise<Response> {
  const parsed = await parseJsonBody(request);
  if (!parsed.ok) return parsed.error;

  const clientId = str(parsed.value.clientId);
  const dateStr = str(parsed.value.dateStr);
  if (!clientId || !isIsoDate(dateStr)) return json({ message: 'Cliente y fecha válidos requeridos.' }, 400);
  if (!(await ownsClient(db, clientId, user.id))) return json({ message: 'Cliente no encontrado.' }, 404);

  const existing = await db
    .prepare('SELECT id, plan_id, client_id, date, day_of_week, routine_name, muscle_groups FROM plan_routines WHERE client_id = ? AND date = ? ORDER BY created_at DESC LIMIT 1')
    .bind(clientId, dateStr)
    .first<RoutineRow>();
  if (existing) return json({ routine: formatRoutine(existing) });

  const id = crypto.randomUUID();
  const dayOfWeek = new Date(`${dateStr}T00:00:00Z`).getUTCDay();
  const routineName = str(parsed.value.routineName, 'Sesión Libre');
  await db.prepare("INSERT INTO plan_routines (id, plan_id, client_id, date, day_of_week, routine_name, muscle_groups) VALUES (?, NULL, ?, ?, ?, ?, '[]')")
    .bind(id, clientId, dateStr, dayOfWeek, routineName)
    .run();
  return json({ routine: { id, plan_id: null, client_id: clientId, date: dateStr, day_of_week: dayOfWeek, routine_name: routineName, muscle_groups: [] } }, 201);
}

export async function renameRoutine(request: Request, db: D1Database, user: AuthUser, rawId?: string): Promise<Response> {
  const owned = await requireOwnedId(rawId, 'Rutina no encontrada.', (id) => ownsRoutine(db, id, user.id));
  if (!owned.ok) return owned.error;
  const parsed = await parseJsonBody(request);
  if (!parsed.ok) return parsed.error;

  const routineName = str(parsed.value.routine_name);
  if (!routineName) return json({ message: 'Ingresa un nombre válido.' }, 400);
  await db.prepare('UPDATE plan_routines SET routine_name = ? WHERE id = ?').bind(routineName, owned.value).run();
  return json({ ok: true, routine_name: routineName });
}

export async function addRoutineExercise(request: Request, db: D1Database, user: AuthUser, rawId?: string): Promise<Response> {
  const owned = await requireOwnedId(rawId, 'Rutina no encontrada.', (id) => ownsRoutine(db, id, user.id));
  if (!owned.ok) return owned.error;
  const parsed = await parseJsonBody(request);
  if (!parsed.ok) return parsed.error;

  const exerciseId = str(parsed.value.exerciseId);
  if (!exerciseId) return json({ message: 'Ejercicio inválido.' }, 400);

  const maxRow = await db.prepare('SELECT COALESCE(MAX(sort_order), 0) AS max_order FROM routine_exercises WHERE routine_id = ?').bind(owned.value).first<{ max_order: number }>();
  const record = buildRoutineExerciseRecord(owned.value, exerciseId, (maxRow?.max_order ?? 0) + 1, parsed.value);
  await bindRoutineExerciseInsert(db, record).run();

  const exMeta = await db.prepare('SELECT id, name, primary_muscle, muscle_groups, modality, equipment, description, video_url, trainer_id FROM exercises WHERE id = ?').bind(exerciseId).first<ExerciseRow>();
  return json({ exercise: { ...record, custom_name: record.custom_name || undefined, expandedExercise: exMeta ? formatExercise(exMeta) : undefined, setResults: {} } }, 201);
}

export async function reorderRoutineExercises(request: Request, db: D1Database, user: AuthUser, rawId?: string): Promise<Response> {
  const owned = await requireOwnedId(rawId, 'Rutina no encontrada.', (id) => ownsRoutine(db, id, user.id));
  if (!owned.ok) return owned.error;
  const parsed = await parseJsonBody(request);
  if (!parsed.ok) return parsed.error;

  const ids = Array.isArray(parsed.value.exerciseIds) ? parsed.value.exerciseIds.map(String) : [];
  if (ids.length > 0) {
    await db.batch(ids.map((id, idx) => db.prepare('UPDATE routine_exercises SET sort_order = ? WHERE id = ? AND routine_id = ?').bind(idx + 1, id, owned.value)));
  }
  return json({ ok: true });
}

function definedOr<T>(raw: unknown, fallback: T, convert: (v: unknown) => T): T {
  return raw !== undefined && raw !== null ? convert(raw) : fallback;
}

function mergeRoutineExUpdate(owned: RoutineExerciseRow, body: Record<string, unknown>) {
  return {
    custom_name: body.custom_name !== undefined ? str(body.custom_name) : owned.custom_name,
    target_sets: definedOr(body.target_sets, owned.target_sets, (v) => parsePositiveInt(v, owned.target_sets)),
    target_reps: definedOr(body.target_reps, owned.target_reps, String),
    target_rir: definedOr(body.target_rir, owned.target_rir, (v) => parseRir(v, owned.target_rir)),
    target_weight: definedOr(body.target_weight, owned.target_weight, (v) => parseNonNegativeFloat(v, owned.target_weight)),
    weight_unit: definedOr(body.weight_unit, owned.weight_unit, toWeightUnit),
    target_rest_sec: definedOr(body.target_rest_sec, owned.target_rest_sec, (v) => parsePositiveInt(v, owned.target_rest_sec)),
    notes: definedOr(body.notes, owned.notes, String)
  };
}

export async function patchRoutineExercise(request: Request, db: D1Database, user: AuthUser, rawId?: string): Promise<Response> {
  const reId = safeDecodeParam(rawId);
  if (!reId) return json({ message: 'Identificador inválido.' }, 400);
  const parsed = await parseJsonBody(request);
  if (!parsed.ok) return parsed.error;

  const owned = await findOwnedRoutineEx(db, reId, user.id);
  if (!owned) return json({ message: 'Ejercicio de rutina no encontrado.' }, 404);

  const next = mergeRoutineExUpdate(owned, parsed.value);
  await db
    .prepare('UPDATE routine_exercises SET custom_name = ?, target_sets = ?, target_reps = ?, target_rir = ?, target_weight = ?, weight_unit = ?, target_rest_sec = ?, notes = ? WHERE id = ?')
    .bind(next.custom_name, next.target_sets, next.target_reps, next.target_rir, next.target_weight, next.weight_unit, next.target_rest_sec, next.notes, reId)
    .run();
  return json({ ok: true });
}

export async function deleteRoutineExercise(db: D1Database, user: AuthUser, rawId?: string): Promise<Response> {
  const owned = await requireOwnedId(rawId, 'Ejercicio de rutina no encontrado.', async (id) => Boolean(await findOwnedRoutineEx(db, id, user.id)));
  if (!owned.ok) return owned.error;
  await db.prepare('DELETE FROM routine_exercises WHERE id = ?').bind(owned.value).run();
  return json({ ok: true });
}

export async function upsertSetResult(request: Request, db: D1Database, user: AuthUser): Promise<Response> {
  const parsed = await parseJsonBody(request);
  if (!parsed.ok) return parsed.error;

  const fields = normalizeSetFields(parsed.value);
  if (!fields.routine_exercise_id || !isIsoDate(fields.date)) return json({ message: 'Ejercicio y fecha válidos requeridos.' }, 400);
  if (!(await findOwnedRoutineEx(db, fields.routine_exercise_id, user.id))) return json({ message: 'Ejercicio no encontrado.' }, 404);

  const setRecord = { id: crypto.randomUUID(), ...fields };
  await db
    .prepare(
      `INSERT INTO daily_set_results (id, routine_exercise_id, date, set_number, set_type, completed_reps, weight_used, weight_unit, actual_rir, drop_details, completed, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(routine_exercise_id, date, set_number) DO UPDATE SET
         set_type = excluded.set_type, completed_reps = excluded.completed_reps, weight_used = excluded.weight_used,
         weight_unit = excluded.weight_unit, actual_rir = excluded.actual_rir, drop_details = excluded.drop_details,
         completed = excluded.completed, updated_at = excluded.updated_at`
    )
    .bind(setRecord.id, setRecord.routine_exercise_id, setRecord.date, setRecord.set_number, setRecord.set_type, setRecord.completed_reps, setRecord.weight_used, setRecord.weight_unit, setRecord.actual_rir, JSON.stringify(setRecord.drop_details), setRecord.completed ? 1 : 0, new Date().toISOString())
    .run();
  return json({ set: setRecord });
}

interface CombineRequestInput {
  targetDateStr: string;
  sourceDateStr: string;
  routineName: string;
  keepTargetIds: string[];
  copySourceIds: string[];
}

function parseCombineRequest(body: Record<string, unknown>): CombineRequestInput | null {
  const targetDateStr = str(body.targetDateStr);
  const sourceDateStr = str(body.sourceDateStr);
  if (!isIsoDate(targetDateStr) || !isIsoDate(sourceDateStr) || targetDateStr === sourceDateStr) return null;
  const keepTargetIds = Array.isArray(body.keepTargetExerciseIds) ? body.keepTargetExerciseIds.map(String) : [];
  const copySourceIds = Array.isArray(body.copySourceExerciseIds) ? body.copySourceExerciseIds.map(String) : [];
  if (keepTargetIds.length + copySourceIds.length === 0) return null;
  return {
    targetDateStr,
    sourceDateStr,
    routineName: str(body.routineName),
    keepTargetIds,
    copySourceIds
  };
}

function buildCombineStatements(
  db: D1Database,
  opts: {
    clientId: string;
    targetDateStr: string;
    existingTarget: RoutineRow | null;
    routineName: string;
    musclesJson: string;
    keptTarget: readonly RoutineExerciseJoinRow[];
    removedTargetIds: readonly string[];
    copiedSource: readonly RoutineExerciseJoinRow[];
  }
): { routineId: string; stmts: D1PreparedStatement[] } {
  const stmts: D1PreparedStatement[] = [];
  let routineId: string;
  if (opts.existingTarget) {
    routineId = opts.existingTarget.id;
    stmts.push(
      db
        .prepare('UPDATE plan_routines SET routine_name = ?, muscle_groups = ? WHERE id = ?')
        .bind(opts.routineName, opts.musclesJson, routineId)
    );
  } else {
    routineId = crypto.randomUUID();
    const dow = new Date(`${opts.targetDateStr}T00:00:00Z`).getUTCDay();
    stmts.push(
      db
        .prepare(
          'INSERT INTO plan_routines (id, plan_id, client_id, date, day_of_week, routine_name, muscle_groups) VALUES (?, NULL, ?, ?, ?, ?, ?)'
        )
        .bind(routineId, opts.clientId, opts.targetDateStr, dow, opts.routineName, opts.musclesJson)
    );
  }

  for (const dropId of opts.removedTargetIds) {
    stmts.push(db.prepare('DELETE FROM routine_exercises WHERE id = ? AND routine_id = ?').bind(dropId, routineId));
  }

  let order = 1;
  for (const kept of opts.keptTarget) {
    stmts.push(
      db.prepare('UPDATE routine_exercises SET sort_order = ? WHERE id = ? AND routine_id = ?').bind(order++, kept.id, routineId)
    );
  }
  for (const src of opts.copiedSource) {
    const cloned = {
      id: crypto.randomUUID(),
      routine_id: routineId,
      exercise_id: src.exercise_id,
      custom_name: src.custom_name,
      sort_order: order++,
      group_tag: src.group_tag,
      technique: toTrainingTechnique(src.technique),
      notes: src.notes,
      target_sets: src.target_sets,
      target_reps: src.target_reps,
      target_rir: src.target_rir,
      target_rest_sec: src.target_rest_sec,
      target_weight: src.target_weight,
      weight_unit: toWeightUnit(src.weight_unit)
    };
    stmts.push(bindRoutineExerciseInsert(db, cloned));
  }
  return { routineId, stmts };
}

function resolveCombinedMetadata(
  inputName: string,
  targetRoutine: RoutineRow | null,
  sourceRoutine: RoutineRow,
  finalRows: readonly RoutineExerciseJoinRow[]
) {
  const targetName = targetRoutine ? targetRoutine.routine_name : null;
  const targetMuscles = targetRoutine ? parseJsonStringList(targetRoutine.muscle_groups) : [];
  const routineName = inputName || resolveCombinedTitle(targetName, sourceRoutine.routine_name);
  const combinedMuscles = deriveCombinedMuscleGroups(
    finalRows.map((r) => r.ex_primary_muscle),
    [...targetMuscles, ...parseJsonStringList(sourceRoutine.muscle_groups)]
  );
  return { routineName, musclesJson: JSON.stringify(combinedMuscles) };
}

async function executeCombinePlan(
  db: D1Database,
  clientId: string,
  input: CombineRequestInput
): Promise<Response> {
  const routinesByDate = await loadRoutineByDate(db, clientId, [input.targetDateStr, input.sourceDateStr]);
  const targetRoutine = routinesByDate.get(input.targetDateStr) ?? null;
  const sourceRoutine = routinesByDate.get(input.sourceDateStr) ?? null;
  if (!sourceRoutine) return json({ message: 'El día de origen no tiene ejercicios programados.' }, 404);

  const routineIds = targetRoutine ? [sourceRoutine.id, targetRoutine.id] : [sourceRoutine.id];
  const allRows = await loadRoutineExerciseRows(db, routineIds);
  const targetRows = targetRoutine ? allRows.filter((r) => r.routine_id === targetRoutine.id) : [];
  const sourceRows = allRows.filter((r) => r.routine_id === sourceRoutine.id);

  const selection = selectExercisesForCombine(targetRows, sourceRows, input.keepTargetIds, input.copySourceIds);
  const finalRows = [...selection.keptTarget, ...selection.copiedSource];
  if (finalRows.length === 0) return json({ message: 'Selecciona al menos un ejercicio para la sesión combinada.' }, 400);

  const meta = resolveCombinedMetadata(input.routineName, targetRoutine, sourceRoutine, finalRows);
  const { stmts } = buildCombineStatements(db, {
    clientId,
    targetDateStr: input.targetDateStr,
    existingTarget: targetRoutine,
    routineName: meta.routineName,
    musclesJson: meta.musclesJson,
    keptTarget: selection.keptTarget,
    removedTargetIds: selection.removedTargetIds,
    copiedSource: selection.copiedSource
  });
  await db.batch(stmts);

  const updated = await loadWorkoutsForDates(db, clientId, [input.targetDateStr], true);
  return json({ data: updated[input.targetDateStr] ?? null });
}

export async function combineDayWorkouts(
  request: Request,
  db: D1Database,
  user: AuthUser,
  rawClientId?: string
): Promise<Response> {
  const owned = await requireOwnedId(rawClientId, 'Cliente no encontrado.', (id) => ownsClient(db, id, user.id));
  if (!owned.ok) return owned.error;
  const parsed = await parseJsonBody(request);
  if (!parsed.ok) return parsed.error;

  const input = parseCombineRequest(parsed.value);
  if (!input) return json({ message: 'Selecciona dos fechas distintas y al menos un ejercicio.' }, 400);
  return await executeCombinePlan(db, owned.value, input);
}
