import {
  AuthUser,
  createSession,
  getAuthenticatedUser,
  hashPassword,
  revokeSession,
  verifyPassword
} from './auth';

export interface WorkerEnv {
  DB: D1Database;
}

interface UserRow extends AuthUser {
  password_hash: string;
}

interface ClientRow {
  id: string;
  name: string;
  email: string;
  phone: string;
  goal: string;
  current_weight: number;
  height: number;
  notes: string;
  created: string;
  updated: string;
}

interface ExerciseRow {
  id: string;
  name: string;
  primary_muscle: string;
  muscle_groups: string;
  modality: string;
  equipment: string;
  description: string;
}

interface PlanRow {
  id: string;
  client_id: string;
  name: string;
  start_date: string;
  end_date: string;
  notes: string;
  created: string;
}

interface RoutineRow {
  id: string;
  plan_id: string | null;
  client_id: string;
  date: string;
  day_of_week: number;
  routine_name: string;
  muscle_groups: string;
}

interface RoutineExerciseRow {
  id: string;
  routine_id: string;
  exercise_id: string;
  custom_name: string;
  sort_order: number;
  group_tag: string;
  technique: string;
  notes: string;
  target_sets: number;
  target_reps: string;
  target_rir: number;
  target_rest_sec: number;
  target_weight: number;
  weight_unit: 'kg' | 'lb';
}

interface RoutineExerciseJoinRow extends RoutineExerciseRow {
  ex_name: string | null;
  ex_primary_muscle: string | null;
  ex_muscle_groups: string | null;
  ex_modality: string | null;
  ex_equipment: string | null;
  ex_description: string | null;
}

interface SetResultRow {
  id: string;
  routine_exercise_id: string;
  date: string;
  set_number: number;
  set_type: string;
  completed_reps: number;
  weight_used: number;
  weight_unit: 'kg' | 'lb';
  actual_rir: number;
  drop_details: string;
  completed: number;
}

interface ReplicatePlanBody {
  clientId: string;
  planName: string;
  startDateStr: string;
  endDateStr: string;
  selectedDaysOfWeek: number[];
  dayRoutinesConfig: Record<number, {
    routineName?: string;
    muscleGroups?: string[];
    exercises?: Array<{
      exercise_id: string;
      group_tag?: string;
      technique?: string;
      notes?: string;
      target_sets?: number | string;
      target_reps?: string;
      target_rir?: number | string;
      target_rest_sec?: number | string;
      target_weight?: number | string;
      weight_unit?: string;
    }>;
  }>;
}

interface SetUpsertBody {
  routine_exercise_id?: string;
  date?: string;
  set_number?: number | string;
  set_type?: string;
  completed_reps?: number | string;
  weight_used?: number | string;
  weight_unit?: string;
  actual_rir?: number | string;
  drop_details?: unknown[];
  completed?: boolean;
}

interface RoutineExerciseBody {
  exerciseId?: string;
  custom_name?: string;
  group_tag?: string;
  technique?: string;
  notes?: string;
  target_sets?: number | string;
  target_reps?: string;
  target_rir?: number | string;
  target_rest_sec?: number | string;
  target_weight?: number | string;
  weight_unit?: string;
}

const json = (data: unknown, status = 200): Response =>
  Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } });

const parseList = (raw: string | null | undefined): string[] => {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
};

const parseUnknownList = (raw: string | null | undefined): unknown[] => {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

const parseRir = (value: unknown, fallback = 2): number => {
  if (value === '' || value === null || value === undefined) return fallback;
  const parsed = parseInt(String(value), 10);
  return Number.isNaN(parsed) ? fallback : parsed;
};

const toUnit = (val: unknown): 'kg' | 'lb' => (val === 'lb' ? 'lb' : 'kg');
const str = (val: unknown, fallback = ''): string => (val == null ? fallback : String(val).trim());
const placeholders = (n: number): string => Array(n).fill('?').join(', ');

function generateDates(startStr: string, endStr: string, days: number[]): Array<{ dateStr: string; dayOfWeek: number }> {
  const start = new Date(`${startStr}T00:00:00Z`);
  const end = new Date(`${endStr}T00:00:00Z`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return [];

  const out: Array<{ dateStr: string; dayOfWeek: number }> = [];
  const totalDays = Math.min(400, Math.floor((end.getTime() - start.getTime()) / 86_400_000) + 1);
  for (let i = 0; i < totalDays; i++) {
    const cur = new Date(start.getTime() + i * 86_400_000);
    const dayOfWeek = cur.getUTCDay();
    if (days.includes(dayOfWeek)) {
      out.push({ dateStr: cur.toISOString().slice(0, 10), dayOfWeek });
    }
  }
  return out;
}

const formatRoutine = (r: RoutineRow) => ({ ...r, muscle_groups: parseList(r.muscle_groups) });

const formatExercise = (e: ExerciseRow) => ({ ...e, muscle_groups: parseList(e.muscle_groups) });

const formatSet = (sr: SetResultRow) => ({
  id: sr.id,
  routine_exercise_id: sr.routine_exercise_id,
  date: sr.date,
  set_number: sr.set_number,
  set_type: sr.set_type || 'normal',
  completed_reps: sr.completed_reps,
  weight_used: sr.weight_used,
  weight_unit: sr.weight_unit || 'kg',
  actual_rir: sr.actual_rir,
  drop_details: parseUnknownList(sr.drop_details),
  completed: sr.completed === 1
});

const ownsClient = async (db: D1Database, clientId: string, trainerId: string): Promise<boolean> =>
  Boolean(await db.prepare('SELECT id FROM clients WHERE id = ? AND trainer_id = ?').bind(clientId, trainerId).first());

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

interface PreviousSetRow {
  exercise_id: string;
  date: string;
  set_number: number;
  completed_reps: number;
  weight_used: number;
  weight_unit: 'kg' | 'lb';
  actual_rir: number;
}

async function loadPreviousSets(
  db: D1Database,
  clientId: string,
  beforeDate: string,
  exerciseIds: string[]
): Promise<Map<string, Record<number, Omit<PreviousSetRow, 'exercise_id'>>>> {
  const result = new Map<string, Record<number, Omit<PreviousSetRow, 'exercise_id'>>>();
  const uniqueIds = Array.from(new Set(exerciseIds));
  if (uniqueIds.length === 0) return result;

  const rows = await db
    .prepare(
      `SELECT re.exercise_id, dsr.date, dsr.set_number, dsr.completed_reps, dsr.weight_used, dsr.weight_unit, dsr.actual_rir
       FROM daily_set_results dsr
       JOIN routine_exercises re ON re.id = dsr.routine_exercise_id
       JOIN plan_routines pr ON pr.id = re.routine_id
       WHERE pr.client_id = ? AND re.exercise_id IN (${placeholders(uniqueIds.length)}) AND dsr.date < ? AND dsr.completed = 1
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
      date: row.date,
      set_number: row.set_number,
      completed_reps: row.completed_reps,
      weight_used: row.weight_used,
      weight_unit: row.weight_unit || 'kg',
      actual_rir: row.actual_rir
    };
    result.set(row.exercise_id, bucket);
  }
  return result;
}

async function loadWorkoutsForDates(db: D1Database, clientId: string, dates: string[], includePrevious = false) {
  const result: Record<string, { routine: ReturnType<typeof formatRoutine>; exercises: unknown[] } | null> = {};
  for (const d of dates) result[d] = null;
  if (dates.length === 0) return result;

  const routinesRes = await db
    .prepare(
      `SELECT id, plan_id, client_id, date, day_of_week, routine_name, muscle_groups
       FROM plan_routines WHERE client_id = ? AND date IN (${placeholders(dates.length)})
       ORDER BY created_at DESC`
    )
    .bind(clientId, ...dates)
    .all<RoutineRow>();

  const routineByDate = new Map<string, RoutineRow>();
  for (const r of routinesRes.results ?? []) {
    if (!routineByDate.has(r.date)) routineByDate.set(r.date, r);
  }
  const routineIds = Array.from(routineByDate.values(), (r) => r.id);
  if (routineIds.length === 0) return result;

  const exRes = await db
    .prepare(
      `SELECT re.*, e.name AS ex_name, e.primary_muscle AS ex_primary_muscle,
              e.muscle_groups AS ex_muscle_groups, e.modality AS ex_modality,
              e.equipment AS ex_equipment, e.description AS ex_description
       FROM routine_exercises re LEFT JOIN exercises e ON e.id = re.exercise_id
       WHERE re.routine_id IN (${placeholders(routineIds.length)})
       ORDER BY re.sort_order ASC`
    )
    .bind(...routineIds)
    .all<RoutineExerciseJoinRow>();

  const exRows = exRes.results ?? [];
  const setsByEx = new Map<string, Record<number, ReturnType<typeof formatSet>>>();

  if (exRows.length > 0) {
    const setsRes = await db
      .prepare(`SELECT * FROM daily_set_results WHERE routine_exercise_id IN (${placeholders(exRows.length)})`)
      .bind(...exRows.map((re) => re.id))
      .all<SetResultRow>();

    for (const sr of setsRes.results ?? []) {
      const bucket = setsByEx.get(sr.routine_exercise_id) ?? {};
      bucket[sr.set_number] = formatSet(sr);
      setsByEx.set(sr.routine_exercise_id, bucket);
    }
  }

  const previousByEx =
    includePrevious && dates.length === 1 && dates[0] && exRows.length > 0
      ? await loadPreviousSets(db, clientId, dates[0], exRows.map((re) => re.exercise_id))
      : new Map<string, Record<number, Omit<PreviousSetRow, 'exercise_id'>>>();

  const exByRoutine = new Map<string, unknown[]>();
  for (const re of exRows) {
    const list = exByRoutine.get(re.routine_id) ?? [];
    list.push({
      id: re.id,
      routine_id: re.routine_id,
      exercise_id: re.exercise_id,
      custom_name: re.custom_name || undefined,
      sort_order: re.sort_order,
      group_tag: re.group_tag || '',
      technique: re.technique || 'straight',
      notes: re.notes || '',
      target_sets: re.target_sets,
      target_reps: re.target_reps,
      target_rir: re.target_rir,
      target_rest_sec: re.target_rest_sec,
      target_weight: re.target_weight,
      weight_unit: re.weight_unit || 'kg',
      expandedExercise: re.ex_name
        ? {
            id: re.exercise_id,
            name: re.ex_name,
            primary_muscle: re.ex_primary_muscle ?? '',
            muscle_groups: parseList(re.ex_muscle_groups),
            modality: re.ex_modality ?? '',
            equipment: re.ex_equipment ?? '',
            description: re.ex_description ?? ''
          }
        : undefined,
      setResults: setsByEx.get(re.id) ?? {},
      previousSets: previousByEx.get(re.exercise_id) ?? {}
    });
    exByRoutine.set(re.routine_id, list);
  }

  for (const [dateStr, r] of routineByDate) {
    result[dateStr] = { routine: formatRoutine(r), exercises: exByRoutine.get(r.id) ?? [] };
  }
  return result;
}

async function handlePublicRoutes(request: Request, db: D1Database, url: URL): Promise<Response | null> {
  const path = url.pathname;
  const method = request.method.toUpperCase();

  if (path === '/api/health' && method === 'GET') {
    const row = await db.prepare('SELECT COUNT(*) AS count FROM exercises').first<{ count: number }>();
    return json({ ok: true, exercises: row?.count ?? 0 });
  }

  if (path === '/api/auth/register' && method === 'POST') {
    const body = await request.json<{ email?: string; password?: string; name?: string }>();
    const email = str(body.email).toLowerCase();
    const password = str(body.password);
    if (!email || password.length < 8) {
      return json({ message: 'Correo válido y contraseña de al menos 8 caracteres requeridos.' }, 400);
    }
    if (await db.prepare('SELECT id FROM users WHERE email = ?').bind(email).first()) {
      return json({ message: 'Este correo ya está registrado. Inicia sesión.' }, 409);
    }
    const id = crypto.randomUUID();
    const name = str(body.name) || email.split('@')[0] || 'Entrenador';
    await db
      .prepare('INSERT INTO users (id, email, password_hash, name) VALUES (?, ?, ?, ?)')
      .bind(id, email, await hashPassword(password), name)
      .run();
    return json({ token: await createSession(db, id), user: { id, email, name } }, 201);
  }

  if (path === '/api/auth/login' && method === 'POST') {
    const body = await request.json<{ email?: string; password?: string }>();
    const email = str(body.email).toLowerCase();
    const password = str(body.password);
    if (!email || !password) return json({ message: 'Ingresa tu correo y contraseña.' }, 400);

    const row = await db
      .prepare('SELECT id, email, name, password_hash FROM users WHERE email = ?')
      .bind(email)
      .first<UserRow>();
    if (!row || !(await verifyPassword(password, row.password_hash))) {
      return json({ message: 'Correo o contraseña incorrectos.' }, 401);
    }
    return json({ token: await createSession(db, row.id), user: { id: row.id, email: row.email, name: row.name } });
  }

  if (path === '/api/auth/logout' && method === 'POST') {
    await revokeSession(request, db);
    return json({ ok: true });
  }

  if (path === '/api/exercises' && method === 'GET') {
    const muscles = (url.searchParams.get('muscles') ?? '').split(',').map((m) => m.trim().toLowerCase()).filter(Boolean);
    const modality = str(url.searchParams.get('modality')).toLowerCase();
    const q = str(url.searchParams.get('q')).toLowerCase();
    const includeSecondary = url.searchParams.get('includeSecondary') === 'true';

    const rows = await db
      .prepare('SELECT id, name, primary_muscle, muscle_groups, modality, equipment, description FROM exercises ORDER BY id ASC')
      .all<ExerciseRow>();

    const exercises = (rows.results ?? []).map(formatExercise).filter((e) => {
      if (q && ![e.name, e.primary_muscle, e.equipment, e.description].some((v) => v.toLowerCase().includes(q))) {
        return false;
      }
      if (modality && modality !== 'todos' && e.modality.toLowerCase() !== modality) return false;
      if (muscles.length === 0) return true;
      const primary = e.primary_muscle.trim().toLowerCase();
      if (muscles.includes(primary)) return true;
      if (!includeSecondary) return false;
      const secondary = e.muscle_groups.map((g) => g.toLowerCase());
      return muscles.some((m) => primary.includes(m) || secondary.some((g) => g.includes(m)));
    });
    return json({ exercises });
  }

  return null;
}

async function handleClientRoutes(request: Request, db: D1Database, user: AuthUser, url: URL): Promise<Response | null> {
  const path = url.pathname;
  const method = request.method.toUpperCase();

  if (path === '/api/clients' && method === 'GET') {
    const res = await db
      .prepare(
        `SELECT id, name, email, phone, goal, current_weight, height, notes, created_at AS created, updated_at AS updated
         FROM clients WHERE trainer_id = ? ORDER BY created_at DESC`
      )
      .bind(user.id)
      .all<ClientRow>();
    return json({ clients: res.results ?? [] });
  }

  if (path === '/api/clients' && method === 'POST') {
    const body = await request.json<Partial<ClientRow>>();
    const name = str(body.name);
    if (!name) return json({ message: 'El nombre del cliente es obligatorio.' }, 400);

    const now = new Date().toISOString();
    const client: ClientRow = {
      id: crypto.randomUUID(),
      name,
      email: str(body.email),
      phone: str(body.phone),
      goal: str(body.goal),
      current_weight: Number(body.current_weight) || 0,
      height: Number(body.height) || 0,
      notes: str(body.notes),
      created: now,
      updated: now
    };
    await db
      .prepare(
        `INSERT INTO clients (id, trainer_id, name, email, phone, goal, current_weight, height, notes, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .bind(client.id, user.id, client.name, client.email, client.phone, client.goal, client.current_weight, client.height, client.notes, now, now)
      .run();
    return json({ client }, 201);
  }

  const clientMatch = path.match(/^\/api\/clients\/([^/]+)(?:\/(plans|routines))?$/);
  if (!clientMatch) return null;

  const clientId = decodeURIComponent(clientMatch[1] ?? '');
  const sub = clientMatch[2];
  if (!(await ownsClient(db, clientId, user.id))) return json({ message: 'Cliente no encontrado.' }, 404);

  if (!sub && method === 'PATCH') {
    const body = await request.json<Partial<ClientRow>>();
    const existing = await db
      .prepare('SELECT id, name, email, phone, goal, current_weight, height, notes, created_at AS created, updated_at AS updated FROM clients WHERE id = ?')
      .bind(clientId)
      .first<ClientRow>();
    if (!existing) return json({ message: 'Cliente no encontrado.' }, 404);

    const updated: ClientRow = {
      id: clientId,
      name: body.name !== undefined ? str(body.name) : existing.name,
      email: body.email !== undefined ? str(body.email) : existing.email,
      phone: body.phone !== undefined ? str(body.phone) : existing.phone,
      goal: body.goal !== undefined ? str(body.goal) : existing.goal,
      current_weight: body.current_weight !== undefined ? Number(body.current_weight) || 0 : existing.current_weight,
      height: body.height !== undefined ? Number(body.height) || 0 : existing.height,
      notes: body.notes !== undefined ? String(body.notes) : existing.notes,
      created: existing.created,
      updated: new Date().toISOString()
    };
    await db
      .prepare(
        `UPDATE clients SET name = ?, email = ?, phone = ?, goal = ?, current_weight = ?, height = ?, notes = ?, updated_at = ?
         WHERE id = ? AND trainer_id = ?`
      )
      .bind(updated.name, updated.email, updated.phone, updated.goal, updated.current_weight, updated.height, updated.notes, updated.updated, clientId, user.id)
      .run();
    return json({ client: updated });
  }

  if (!sub && method === 'DELETE') {
    await db.prepare('DELETE FROM clients WHERE id = ? AND trainer_id = ?').bind(clientId, user.id).run();
    return json({ ok: true });
  }

  if (sub === 'plans' && method === 'GET') {
    const res = await db
      .prepare('SELECT id, client_id, name, start_date, end_date, notes, created_at AS created FROM workout_plans WHERE client_id = ? ORDER BY created_at DESC')
      .bind(clientId)
      .all<PlanRow>();
    return json({ plans: res.results ?? [] });
  }

  if (sub === 'routines' && method === 'GET') {
    const singleDate = url.searchParams.get('date');
    if (singleDate) {
      const map = await loadWorkoutsForDates(db, clientId, [singleDate], true);
      return json({ data: map[singleDate] ?? null });
    }
    const dates = (url.searchParams.get('dates') ?? '').split(',').map((d) => d.trim()).filter(Boolean).slice(0, 14);
    if (dates.length === 0) return json({ message: 'Parámetro date o dates requerido.' }, 400);
    return json({ week: await loadWorkoutsForDates(db, clientId, dates) });
  }

  return null;
}

async function handleWorkoutRoutes(request: Request, db: D1Database, user: AuthUser, url: URL): Promise<Response | null> {
  const path = url.pathname;
  const method = request.method.toUpperCase();

  if (path === '/api/plans/replicate' && method === 'POST') {
    const body = await request.json<ReplicatePlanBody>();
    if (!(await ownsClient(db, body.clientId, user.id))) return json({ message: 'Cliente no encontrado.' }, 404);

    const planId = crypto.randomUUID();
    const now = new Date().toISOString();
    const dates = generateDates(body.startDateStr, body.endDateStr, body.selectedDaysOfWeek ?? []);
    const stmts: D1PreparedStatement[] = [
      db
        .prepare("INSERT INTO workout_plans (id, client_id, name, start_date, end_date, notes, created_at) VALUES (?, ?, ?, ?, ?, '', ?)")
        .bind(planId, body.clientId, body.planName.trim(), body.startDateStr, body.endDateStr, now)
    ];

    for (const item of dates) {
      const config = body.dayRoutinesConfig?.[item.dayOfWeek];
      if (!config) continue;
      const routineId = crypto.randomUUID();
      stmts.push(
        db
          .prepare('INSERT INTO plan_routines (id, plan_id, client_id, date, day_of_week, routine_name, muscle_groups, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
          .bind(routineId, planId, body.clientId, item.dateStr, item.dayOfWeek, config.routineName || 'Rutina del Día', JSON.stringify(config.muscleGroups ?? []), now)
      );
      for (const [idx, ex] of (config.exercises ?? []).entries()) {
        stmts.push(
          db
            .prepare(
              `INSERT INTO routine_exercises
                 (id, routine_id, exercise_id, custom_name, sort_order, group_tag, technique, notes, target_sets, target_reps, target_rir, target_rest_sec, target_weight, weight_unit)
               VALUES (?, ?, ?, '', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
            )
            .bind(
              crypto.randomUUID(),
              routineId,
              ex.exercise_id,
              idx + 1,
              ex.group_tag ?? '',
              ex.technique ?? 'straight',
              ex.notes ?? '',
              parseInt(String(ex.target_sets ?? 3), 10) || 3,
              String(ex.target_reps ?? '10-12'),
              parseRir(ex.target_rir, 2),
              parseInt(String(ex.target_rest_sec ?? 90), 10) || 90,
              parseFloat(String(ex.target_weight ?? 0)) || 0,
              toUnit(ex.weight_unit)
            )
        );
      }
    }

    const chunks: D1PreparedStatement[][] = [];
    for (let i = 0; i < stmts.length; i += 80) chunks.push(stmts.slice(i, i + 80));
    await Promise.all(chunks.map((chunk) => db.batch(chunk)));
    return json(
      {
        plan: { id: planId, client_id: body.clientId, name: body.planName.trim(), start_date: body.startDateStr, end_date: body.endDateStr, notes: '', created: now },
        replicatedDays: dates.length
      },
      201
    );
  }

  const planMatch = path.match(/^\/api\/plans\/([^/]+)$/);
  if (planMatch) {
    const planId = decodeURIComponent(planMatch[1] ?? '');
    const planRow = await db
      .prepare('SELECT wp.id, wp.notes FROM workout_plans wp JOIN clients c ON c.id = wp.client_id WHERE wp.id = ? AND c.trainer_id = ?')
      .bind(planId, user.id)
      .first<{ id: string; notes: string }>();
    if (!planRow) return json({ message: 'Plan no encontrado.' }, 404);

    if (method === 'PATCH') {
      const body = await request.json<{ shouldArchive?: boolean; notes?: string }>();
      let notes = body.notes ?? planRow.notes ?? '';
      if (body.shouldArchive === true && !notes.includes('[ARCHIVADO]')) notes = `[ARCHIVADO] ${notes}`.trim();
      if (body.shouldArchive === false) notes = notes.replace('[ARCHIVADO]', '').trim();
      await db.prepare('UPDATE workout_plans SET notes = ? WHERE id = ?').bind(notes, planId).run();
      return json({ ok: true, notes });
    }
    if (method === 'DELETE') {
      await db.prepare('DELETE FROM workout_plans WHERE id = ?').bind(planId).run();
      return json({ ok: true });
    }
  }

  if (path === '/api/routines/adhoc' && method === 'POST') {
    const body = await request.json<{ clientId: string; dateStr: string; routineName?: string }>();
    if (!(await ownsClient(db, body.clientId, user.id))) return json({ message: 'Cliente no encontrado.' }, 404);

    const existing = await db
      .prepare('SELECT id, plan_id, client_id, date, day_of_week, routine_name, muscle_groups FROM plan_routines WHERE client_id = ? AND date = ? ORDER BY created_at DESC LIMIT 1')
      .bind(body.clientId, body.dateStr)
      .first<RoutineRow>();
    if (existing) return json({ routine: formatRoutine(existing) });

    const id = crypto.randomUUID();
    const dayOfWeek = new Date(`${body.dateStr}T00:00:00Z`).getUTCDay();
    const routineName = str(body.routineName, 'Sesión Libre');
    await db
      .prepare("INSERT INTO plan_routines (id, plan_id, client_id, date, day_of_week, routine_name, muscle_groups) VALUES (?, NULL, ?, ?, ?, ?, '[]')")
      .bind(id, body.clientId, body.dateStr, dayOfWeek, routineName)
      .run();
    return json({ routine: { id, plan_id: null, client_id: body.clientId, date: body.dateStr, day_of_week: dayOfWeek, routine_name: routineName, muscle_groups: [] } }, 201);
  }

  const routineMatch = path.match(/^\/api\/routines\/([^/]+)$/);
  if (routineMatch && method === 'PATCH') {
    const routineId = decodeURIComponent(routineMatch[1] ?? '');
    if (!(await ownsRoutine(db, routineId, user.id))) return json({ message: 'Rutina no encontrada.' }, 404);
    const body = await request.json<{ routine_name?: string }>();
    const routineName = str(body.routine_name);
    if (!routineName) return json({ message: 'Ingresa un nombre válido.' }, 400);
    await db.prepare('UPDATE plan_routines SET routine_name = ? WHERE id = ?').bind(routineName, routineId).run();
    return json({ ok: true, routine_name: routineName });
  }

  const routineActionMatch = path.match(/^\/api\/routines\/([^/]+)\/(exercises|reorder)$/);
  if (routineActionMatch) {
    const routineId = decodeURIComponent(routineActionMatch[1] ?? '');
    const action = routineActionMatch[2];
    if (!(await ownsRoutine(db, routineId, user.id))) return json({ message: 'Rutina no encontrada.' }, 404);

    if (action === 'exercises' && method === 'POST') {
      const body = await request.json<RoutineExerciseBody>();
      const maxRow = await db.prepare('SELECT COALESCE(MAX(sort_order), 0) AS max_order FROM routine_exercises WHERE routine_id = ?').bind(routineId).first<{ max_order: number }>();
      const id = crypto.randomUUID();
      const sort_order = (maxRow?.max_order ?? 0) + 1;
      const record = {
        id,
        routine_id: routineId,
        exercise_id: str(body.exerciseId),
        custom_name: str(body.custom_name),
        sort_order,
        group_tag: str(body.group_tag),
        technique: str(body.technique, 'straight'),
        notes: str(body.notes),
        target_sets: Number(body.target_sets ?? 3) || 3,
        target_reps: str(body.target_reps, '10-12'),
        target_rir: parseRir(body.target_rir, 2),
        target_rest_sec: Number(body.target_rest_sec ?? 90) || 90,
        target_weight: Number(body.target_weight ?? 0) || 0,
        weight_unit: toUnit(body.weight_unit)
      };
      await db
        .prepare(
          `INSERT INTO routine_exercises
             (id, routine_id, exercise_id, custom_name, sort_order, group_tag, technique, notes, target_sets, target_reps, target_rir, target_rest_sec, target_weight, weight_unit)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .bind(record.id, record.routine_id, record.exercise_id, record.custom_name, record.sort_order, record.group_tag, record.technique, record.notes, record.target_sets, record.target_reps, record.target_rir, record.target_rest_sec, record.target_weight, record.weight_unit)
        .run();

      const exMeta = await db
        .prepare('SELECT id, name, primary_muscle, muscle_groups, modality, equipment, description FROM exercises WHERE id = ?')
        .bind(record.exercise_id)
        .first<ExerciseRow>();

      return json({ exercise: { ...record, custom_name: record.custom_name || undefined, expandedExercise: exMeta ? formatExercise(exMeta) : undefined, setResults: {} } }, 201);
    }

    if (action === 'reorder' && method === 'PUT') {
      const body = await request.json<{ exerciseIds?: string[] }>();
      const ids = Array.isArray(body.exerciseIds) ? body.exerciseIds : [];
      if (ids.length > 0) {
        await db.batch(
          ids.map((id, idx) => db.prepare('UPDATE routine_exercises SET sort_order = ? WHERE id = ? AND routine_id = ?').bind(idx + 1, id, routineId))
        );
      }
      return json({ ok: true });
    }
  }

  const reMatch = path.match(/^\/api\/routine-exercises\/([^/]+)$/);
  if (reMatch) {
    const reId = decodeURIComponent(reMatch[1] ?? '');
    const owned = await findOwnedRoutineEx(db, reId, user.id);
    if (!owned) return json({ message: 'Ejercicio de rutina no encontrado.' }, 404);

    if (method === 'PATCH') {
      const body = await request.json<RoutineExerciseBody>();
      await db
        .prepare(
          `UPDATE routine_exercises
           SET custom_name = ?, target_sets = ?, target_reps = ?, target_rir = ?, target_weight = ?, weight_unit = ?, target_rest_sec = ?, notes = ?
           WHERE id = ?`
        )
        .bind(
          body.custom_name !== undefined ? str(body.custom_name) : owned.custom_name,
          body.target_sets != null ? Number(body.target_sets) : owned.target_sets,
          body.target_reps != null ? String(body.target_reps) : owned.target_reps,
          body.target_rir != null ? parseRir(body.target_rir, owned.target_rir) : owned.target_rir,
          body.target_weight != null ? Number(body.target_weight) : owned.target_weight,
          body.weight_unit != null ? toUnit(body.weight_unit) : owned.weight_unit,
          body.target_rest_sec != null ? Number(body.target_rest_sec) : owned.target_rest_sec,
          body.notes != null ? String(body.notes) : owned.notes,
          reId
        )
        .run();
      return json({ ok: true });
    }
    if (method === 'DELETE') {
      await db.prepare('DELETE FROM routine_exercises WHERE id = ?').bind(reId).run();
      return json({ ok: true });
    }
  }

  if (path === '/api/sets' && method === 'PUT') {
    const body = await request.json<SetUpsertBody>();
    const reId = str(body.routine_exercise_id);
    if (!(await findOwnedRoutineEx(db, reId, user.id))) return json({ message: 'Ejercicio no encontrado.' }, 404);

    const setRecord = {
      id: crypto.randomUUID(),
      routine_exercise_id: reId,
      date: str(body.date),
      set_number: parseInt(String(body.set_number), 10) || 1,
      set_type: str(body.set_type, 'normal'),
      completed_reps: body.completed_reps !== '' && body.completed_reps != null ? parseInt(String(body.completed_reps), 10) || 0 : 0,
      weight_used: body.weight_used !== '' && body.weight_used != null ? parseFloat(String(body.weight_used)) || 0 : 0,
      weight_unit: toUnit(body.weight_unit),
      actual_rir: parseRir(body.actual_rir, 2),
      drop_details: Array.isArray(body.drop_details) ? body.drop_details : [],
      completed: body.completed === true
    };
    await db
      .prepare(
        `INSERT INTO daily_set_results
           (id, routine_exercise_id, date, set_number, set_type, completed_reps, weight_used, weight_unit, actual_rir, drop_details, completed, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(routine_exercise_id, date, set_number) DO UPDATE SET
           set_type = excluded.set_type, completed_reps = excluded.completed_reps,
           weight_used = excluded.weight_used, weight_unit = excluded.weight_unit,
           actual_rir = excluded.actual_rir, drop_details = excluded.drop_details,
           completed = excluded.completed, updated_at = excluded.updated_at`
      )
      .bind(
        setRecord.id, setRecord.routine_exercise_id, setRecord.date, setRecord.set_number, setRecord.set_type,
        setRecord.completed_reps, setRecord.weight_used, setRecord.weight_unit, setRecord.actual_rir,
        JSON.stringify(setRecord.drop_details), setRecord.completed ? 1 : 0, new Date().toISOString()
      )
      .run();
    return json({ set: setRecord });
  }

  return null;
}

async function handleApi(request: Request, env: WorkerEnv): Promise<Response> {
  const url = new URL(request.url);
  const publicRes = await handlePublicRoutes(request, env.DB, url);
  if (publicRes) return publicRes;

  const user = await getAuthenticatedUser(request, env.DB);
  if (!user) return json({ message: 'Tu sesión expiró. Inicia sesión nuevamente.' }, 401);
  if (url.pathname === '/api/auth/me' && request.method.toUpperCase() === 'GET') return json({ user });

  return (
    (await handleClientRoutes(request, env.DB, user, url)) ??
    (await handleWorkoutRoutes(request, env.DB, user, url)) ??
    json({ message: 'Ruta API no encontrada.' }, 404)
  );
}

export default {
  async fetch(request: Request, env: WorkerEnv): Promise<Response> {
    try {
      const url = new URL(request.url);
      if (url.pathname.startsWith('/api/')) return await handleApi(request, env);
      return new Response('Not Found', { status: 404 });
    } catch (error) {
      console.error(JSON.stringify({ message: 'worker unhandled error', error: error instanceof Error ? error.message : String(error), method: request.method, path: new URL(request.url).pathname }));
      return json({ message: 'Ocurrió un problema temporal. Intenta de nuevo.' }, 500);
    }
  }
} satisfies ExportedHandler<WorkerEnv>;
