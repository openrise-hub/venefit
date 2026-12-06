import {
  hashPassword,
  verifyPassword,
  createSession,
  getAuthenticatedUser,
  revokeSession,
  AuthUser
} from './auth';

export interface WorkerEnv {
  DB: D1Database;
}

function json(data: unknown, status = 200): Response {
  return Response.json(data, {
    status,
    headers: {
      'Cache-Control': 'no-store'
    }
  });
}

function parseJsonArray<T = string>(raw: unknown): T[] {
  if (Array.isArray(raw)) return raw as T[];
  if (typeof raw !== 'string' || !raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

function parseRir(value: unknown, fallback = 2): number {
  if (value === '' || value === null || value === undefined) return fallback;
  const parsed = parseInt(String(value), 10);
  return Number.isNaN(parsed) ? fallback : parsed;
}

function generateReplicatedDates(
  startDateStr: string,
  endDateStr: string,
  selectedDaysOfWeek: number[]
): Array<{ dateStr: string; dayOfWeek: number }> {
  const start = new Date(`${startDateStr}T00:00:00Z`);
  const end = new Date(`${endDateStr}T00:00:00Z`);
  const result: Array<{ dateStr: string; dayOfWeek: number }> = [];

  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return result;

  const current = new Date(start);
  let safety = 0;
  while (current <= end && safety < 400) {
    safety++;
    const dayOfWeek = current.getUTCDay();
    if (selectedDaysOfWeek.includes(dayOfWeek)) {
      const y = current.getUTCFullYear();
      const m = String(current.getUTCMonth() + 1).padStart(2, '0');
      const d = String(current.getUTCDate()).padStart(2, '0');
      result.push({ dateStr: `${y}-${m}-${d}`, dayOfWeek });
    }
    current.setUTCDate(current.getUTCDate() + 1);
  }
  return result;
}

async function verifyClientOwnership(db: D1Database, clientId: string, trainerId: string): Promise<boolean> {
  const row = await db
    .prepare('SELECT id FROM clients WHERE id = ? AND trainer_id = ?')
    .bind(clientId, trainerId)
    .first<{ id: string }>();
  return Boolean(row);
}

async function loadRoutinePayloadForDates(
  db: D1Database,
  clientId: string,
  dates: string[]
): Promise<Record<string, { routine: any; exercises: any[] } | null>> {
  const result: Record<string, { routine: any; exercises: any[] } | null> = {};
  for (const d of dates) result[d] = null;
  if (dates.length === 0) return result;

  const placeholders = dates.map(() => '?').join(', ');
  const routinesRes = await db
    .prepare(
      `SELECT id, plan_id, client_id, date, day_of_week, routine_name, muscle_groups
       FROM plan_routines
       WHERE client_id = ? AND date IN (${placeholders})
       ORDER BY created_at DESC`
    )
    .bind(clientId, ...dates)
    .all<any>();

  // Keep latest routine per date
  const routineByDate = new Map<string, any>();
  for (const r of routinesRes.results || []) {
    if (!routineByDate.has(r.date)) {
      routineByDate.set(r.date, r);
    }
  }

  const routineIds = Array.from(routineByDate.values()).map((r) => r.id);
  if (routineIds.length === 0) return result;

  const rPlaceholders = routineIds.map(() => '?').join(', ');
  const exRes = await db
    .prepare(
      `SELECT
         re.id, re.routine_id, re.exercise_id, re.custom_name, re.sort_order,
         re.group_tag, re.technique, re.notes, re.target_sets, re.target_reps,
         re.target_rir, re.target_rest_sec, re.target_weight, re.weight_unit,
         e.name AS ex_name, e.primary_muscle AS ex_primary_muscle,
         e.muscle_groups AS ex_muscle_groups, e.modality AS ex_modality,
         e.equipment AS ex_equipment, e.description AS ex_description
       FROM routine_exercises re
       LEFT JOIN exercises e ON e.id = re.exercise_id
       WHERE re.routine_id IN (${rPlaceholders})
       ORDER BY re.sort_order ASC`
    )
    .bind(...routineIds)
    .all<any>();

  const routineExIds = (exRes.results || []).map((re: any) => re.id);
  const setsByEx = new Map<string, Record<number, any>>();

  if (routineExIds.length > 0) {
    const rePlaceholders = routineExIds.map(() => '?').join(', ');
    const setsRes = await db
      .prepare(
        `SELECT id, routine_exercise_id, date, set_number, set_type, completed_reps,
                weight_used, weight_unit, actual_rir, drop_details, completed
         FROM daily_set_results
         WHERE routine_exercise_id IN (${rePlaceholders})`
      )
      .bind(...routineExIds)
      .all<any>();

    for (const sr of setsRes.results || []) {
      const map = setsByEx.get(sr.routine_exercise_id) || {};
      map[sr.set_number] = {
        id: sr.id,
        routine_exercise: sr.routine_exercise_id,
        routine_exercise_id: sr.routine_exercise_id,
        date: sr.date,
        set_number: sr.set_number,
        set_type: sr.set_type || 'normal',
        completed_reps: sr.completed_reps,
        reps: sr.completed_reps,
        weight_used: sr.weight_used,
        weight: sr.weight_used,
        unit: sr.weight_unit || 'kg',
        weight_unit: sr.weight_unit || 'kg',
        actual_rir: sr.actual_rir,
        rir: sr.actual_rir,
        drop_details: parseJsonArray(sr.drop_details),
        completed: sr.completed === 1
      };
      setsByEx.set(sr.routine_exercise_id, map);
    }
  }

  const exercisesByRoutine = new Map<string, any[]>();
  for (const re of exRes.results || []) {
    const list = exercisesByRoutine.get(re.routine_id) || [];
    list.push({
      id: re.id,
      routine: re.routine_id,
      routine_id: re.routine_id,
      exercise: re.exercise_id,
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
            primary_muscle: re.ex_primary_muscle,
            muscle_groups: parseJsonArray(re.ex_muscle_groups),
            modality: re.ex_modality,
            equipment: re.ex_equipment,
            description: re.ex_description
          }
        : undefined,
      setResults: setsByEx.get(re.id) || {}
    });
    exercisesByRoutine.set(re.routine_id, list);
  }

  for (const [dateStr, r] of routineByDate.entries()) {
    result[dateStr] = {
      routine: {
        id: r.id,
        plan: r.plan_id,
        plan_id: r.plan_id,
        client: r.client_id,
        client_id: r.client_id,
        date: r.date,
        date_iso: r.date,
        day_of_week: r.day_of_week,
        routine_name: r.routine_name,
        muscle_groups: parseJsonArray(r.muscle_groups)
      },
      exercises: exercisesByRoutine.get(r.id) || []
    };
  }

  return result;
}

async function handleApi(request: Request, env: WorkerEnv): Promise<Response> {
  const url = new URL(request.url);
  const path = url.pathname;
  const method = request.method.toUpperCase();
  const db = env.DB;

  // Health check
  if (path === '/api/health' && method === 'GET') {
    const countRow = await db.prepare('SELECT COUNT(*) AS count FROM exercises').first<{ count: number }>();
    return json({ ok: true, exercises: countRow?.count ?? 0 });
  }

  // Auth routes
  if (path === '/api/auth/register' && method === 'POST') {
    const body = await request.json<{ email?: string; password?: string; name?: string }>();
    const email = (body.email || '').trim().toLowerCase();
    const password = (body.password || '').trim();
    const name = (body.name || '').trim();

    if (!email || !password || password.length < 8) {
      return json({ message: 'Correo válido y contraseña de al menos 8 caracteres requeridos.' }, 400);
    }

    const existing = await db.prepare('SELECT id FROM users WHERE email = ?').bind(email).first();
    if (existing) {
      return json({ message: 'Este correo ya está registrado. Inicia sesión.' }, 409);
    }

    const userId = crypto.randomUUID();
    const passwordHash = await hashPassword(password);

    await db
      .prepare('INSERT INTO users (id, email, password_hash, name) VALUES (?, ?, ?, ?)')
      .bind(userId, email, passwordHash, name || email.split('@')[0])
      .run();

    const token = await createSession(db, userId);
    const user: AuthUser = { id: userId, email, name: name || email.split('@')[0] };
    return json({ token, user }, 201);
  }

  if (path === '/api/auth/login' && method === 'POST') {
    const body = await request.json<{ email?: string; password?: string }>();
    const email = (body.email || '').trim().toLowerCase();
    const password = (body.password || '').trim();

    if (!email || !password) {
      return json({ message: 'Ingresa tu correo y contraseña.' }, 400);
    }

    const row = await db
      .prepare('SELECT id, email, name, password_hash FROM users WHERE email = ?')
      .bind(email)
      .first<{ id: string; email: string; name: string; password_hash: string }>();

    if (!row) {
      return json({ message: 'Correo o contraseña incorrectos.' }, 401);
    }

    const valid = await verifyPassword(password, row.password_hash);
    if (!valid) {
      return json({ message: 'Correo o contraseña incorrectos.' }, 401);
    }

    const token = await createSession(db, row.id);
    const user: AuthUser = { id: row.id, email: row.email, name: row.name };
    return json({ token, user });
  }

  if (path === '/api/auth/logout' && method === 'POST') {
    await revokeSession(request, db);
    return json({ ok: true });
  }

  // Public exercise catalog read
  if (path === '/api/exercises' && method === 'GET') {
    const musclesParam = url.searchParams.get('muscles') || '';
    const modality = (url.searchParams.get('modality') || '').trim();
    const q = (url.searchParams.get('q') || '').trim().toLowerCase();
    const includeSecondary = url.searchParams.get('includeSecondary') === 'true';

    const muscles = musclesParam
      .split(',')
      .map((m: string) => m.trim())
      .filter(Boolean);

    const rows = await db
      .prepare('SELECT id, name, primary_muscle, muscle_groups, modality, equipment, description FROM exercises ORDER BY id ASC')
      .all<any>();

    let list = (rows.results || []).map((e: any) => ({
      id: e.id,
      name: e.name,
      primary_muscle: e.primary_muscle,
      muscle_groups: parseJsonArray(e.muscle_groups),
      modality: e.modality,
      equipment: e.equipment,
      description: e.description
    }));

    if (q) {
      list = list.filter(
        (e: any) =>
          e.name.toLowerCase().includes(q) ||
          (e.primary_muscle && e.primary_muscle.toLowerCase().includes(q)) ||
          (e.equipment && e.equipment.toLowerCase().includes(q)) ||
          (e.description && e.description.toLowerCase().includes(q))
      );
    }

    if (modality && modality !== 'Todos') {
      const mLower = modality.toLowerCase();
      list = list.filter((e: any) => e.modality && e.modality.toLowerCase() === mLower);
    }

    if (muscles.length > 0) {
      const targetLower = muscles.map((m: string) => m.toLowerCase());
      list = list.filter((e: any) => {
        const primary = (e.primary_muscle || '').trim().toLowerCase();
        if (targetLower.includes(primary)) return true;
        if (!includeSecondary) return false;
        const secondary = e.muscle_groups.map((g: string) => g.toLowerCase());
        return targetLower.some((tg: string) => primary.includes(tg) || secondary.some((g: string) => g.includes(tg)));
      });
    }

    return json({ exercises: list });
  }

  // All remaining routes require authentication
  const user = await getAuthenticatedUser(request, db);
  if (!user) {
    return json({ message: 'Tu sesión expiró. Inicia sesión nuevamente.' }, 401);
  }

  if (path === '/api/auth/me' && method === 'GET') {
    return json({ user });
  }

  // Clients CRUD
  if (path === '/api/clients' && method === 'GET') {
    const res = await db
      .prepare(
        `SELECT id, trainer_id AS trainer, name, email, phone, goal, current_weight, height, notes, created_at AS created, updated_at AS updated
         FROM clients
         WHERE trainer_id = ?
         ORDER BY created_at DESC`
      )
      .bind(user.id)
      .all();
    return json({ clients: res.results || [] });
  }

  if (path === '/api/clients' && method === 'POST') {
    const body = await request.json<any>();
    const name = (body.name || '').trim();
    if (!name) return json({ message: 'El nombre del cliente es obligatorio.' }, 400);

    const id = crypto.randomUUID();
    const now = new Date().toISOString();

    await db
      .prepare(
        `INSERT INTO clients (id, trainer_id, name, email, phone, goal, current_weight, height, notes, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .bind(
        id,
        user.id,
        name,
        (body.email || '').trim(),
        (body.phone || '').trim(),
        (body.goal || '').trim(),
        Number(body.current_weight) || 0,
        Number(body.height) || 0,
        (body.notes || '').trim(),
        now,
        now
      )
      .run();

    return json(
      {
        client: {
          id,
          trainer: user.id,
          name,
          email: (body.email || '').trim(),
          phone: (body.phone || '').trim(),
          goal: (body.goal || '').trim(),
          current_weight: Number(body.current_weight) || 0,
          height: Number(body.height) || 0,
          notes: (body.notes || '').trim(),
          created: now,
          updated: now
        }
      },
      201
    );
  }

  const clientMatch = path.match(/^\/api\/clients\/([^/]+)$/);
  if (clientMatch) {
    const clientId = decodeURIComponent(clientMatch[1]);
    if (!(await verifyClientOwnership(db, clientId, user.id))) {
      return json({ message: 'Cliente no encontrado.' }, 404);
    }

    if (method === 'PATCH') {
      const body = await request.json<any>();
      const existing = await db.prepare('SELECT * FROM clients WHERE id = ?').bind(clientId).first<any>();
      const now = new Date().toISOString();

      const nextName = body.name !== undefined ? String(body.name).trim() : existing.name;
      const nextEmail = body.email !== undefined ? String(body.email).trim() : existing.email;
      const nextPhone = body.phone !== undefined ? String(body.phone).trim() : existing.phone;
      const nextGoal = body.goal !== undefined ? String(body.goal).trim() : existing.goal;
      const nextWeight = body.current_weight !== undefined ? Number(body.current_weight) || 0 : existing.current_weight;
      const nextHeight = body.height !== undefined ? Number(body.height) || 0 : existing.height;
      const nextNotes = body.notes !== undefined ? String(body.notes) : existing.notes;

      await db
        .prepare(
          `UPDATE clients
           SET name = ?, email = ?, phone = ?, goal = ?, current_weight = ?, height = ?, notes = ?, updated_at = ?
           WHERE id = ? AND trainer_id = ?`
        )
        .bind(nextName, nextEmail, nextPhone, nextGoal, nextWeight, nextHeight, nextNotes, now, clientId, user.id)
        .run();

      return json({
        client: {
          id: clientId,
          trainer: user.id,
          name: nextName,
          email: nextEmail,
          phone: nextPhone,
          goal: nextGoal,
          current_weight: nextWeight,
          height: nextHeight,
          notes: nextNotes,
          created: existing.created_at,
          updated: now
        }
      });
    }

    if (method === 'DELETE') {
      await db.prepare('DELETE FROM clients WHERE id = ? AND trainer_id = ?').bind(clientId, user.id).run();
      return json({ ok: true });
    }
  }

  // Client Plans
  const clientPlansMatch = path.match(/^\/api\/clients\/([^/]+)\/plans$/);
  if (clientPlansMatch && method === 'GET') {
    const clientId = decodeURIComponent(clientPlansMatch[1]);
    if (!(await verifyClientOwnership(db, clientId, user.id))) {
      return json({ message: 'Cliente no encontrado.' }, 404);
    }

    const res = await db
      .prepare(
        `SELECT id, client_id AS client, client_id, name, name AS plan_name, start_date, end_date, notes, created_at AS created
         FROM workout_plans
         WHERE client_id = ?
         ORDER BY created_at DESC`
      )
      .bind(clientId)
      .all();

    return json({ plans: res.results || [] });
  }

  // Client Routines (single day or batch week)
  const clientRoutinesMatch = path.match(/^\/api\/clients\/([^/]+)\/routines$/);
  if (clientRoutinesMatch && method === 'GET') {
    const clientId = decodeURIComponent(clientRoutinesMatch[1]);
    if (!(await verifyClientOwnership(db, clientId, user.id))) {
      return json({ message: 'Cliente no encontrado.' }, 404);
    }

    const singleDate = url.searchParams.get('date');
    const datesCsv = url.searchParams.get('dates');

    if (singleDate) {
      const map = await loadRoutinePayloadForDates(db, clientId, [singleDate]);
      return json({ data: map[singleDate] ?? null });
    }

    if (datesCsv) {
      const dates = datesCsv
        .split(',')
        .map((d: string) => d.trim())
        .filter(Boolean)
        .slice(0, 14);
      const map = await loadRoutinePayloadForDates(db, clientId, dates);
      return json({ week: map });
    }

    return json({ message: 'Parámetro date o dates requerido.' }, 400);
  }

  // Replicate plan
  if (path === '/api/plans/replicate' && method === 'POST') {
    const body = await request.json<{
      clientId: string;
      planName: string;
      startDateStr: string;
      endDateStr: string;
      selectedDaysOfWeek: number[];
      dayRoutinesConfig: Record<number, any>;
    }>();

    if (!(await verifyClientOwnership(db, body.clientId, user.id))) {
      return json({ message: 'Cliente no encontrado.' }, 404);
    }

    const planId = crypto.randomUUID();
    const now = new Date().toISOString();
    const dates = generateReplicatedDates(body.startDateStr, body.endDateStr, body.selectedDaysOfWeek || []);

    const statements: D1PreparedStatement[] = [
      db
        .prepare(
          `INSERT INTO workout_plans (id, client_id, name, start_date, end_date, notes, created_at)
           VALUES (?, ?, ?, ?, ?, '', ?)`
        )
        .bind(planId, body.clientId, body.planName.trim(), body.startDateStr, body.endDateStr, now)
    ];

    for (const item of dates) {
      const config = body.dayRoutinesConfig?.[item.dayOfWeek];
      if (!config) continue;

      const routineId = crypto.randomUUID();
      statements.push(
        db
          .prepare(
            `INSERT INTO plan_routines (id, plan_id, client_id, date, day_of_week, routine_name, muscle_groups, created_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
          )
          .bind(
            routineId,
            planId,
            body.clientId,
            item.dateStr,
            item.dayOfWeek,
            config.routineName || 'Rutina del Día',
            JSON.stringify(config.muscleGroups || []),
            now
          )
      );

      const exercises = Array.isArray(config.exercises) ? config.exercises : [];
      exercises.forEach((ex: any, idx: number) => {
        statements.push(
          db
            .prepare(
              `INSERT INTO routine_exercises (
                 id, routine_id, exercise_id, custom_name, sort_order, group_tag, technique,
                 notes, target_sets, target_reps, target_rir, target_rest_sec, target_weight, weight_unit
               ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
            )
            .bind(
              crypto.randomUUID(),
              routineId,
              ex.exercise_id,
              '',
              idx + 1,
              ex.group_tag || '',
              ex.technique || 'straight',
              ex.notes || '',
              parseInt(String(ex.target_sets || 3), 10),
              String(ex.target_reps || '10-12'),
              parseRir(ex.target_rir, 2),
              parseInt(String(ex.target_rest_sec || 90), 10),
              parseFloat(String(ex.target_weight || 0)) || 0,
              ex.weight_unit || 'kg'
            )
        );
      });
    }

    // D1 batch limit is generous, chunk by 80 statements to stay well within limits
    for (let i = 0; i < statements.length; i += 80) {
      await db.batch(statements.slice(i, i + 80));
    }

    return json(
      {
        plan: {
          id: planId,
          client: body.clientId,
          client_id: body.clientId,
          name: body.planName.trim(),
          plan_name: body.planName.trim(),
          start_date: body.startDateStr,
          end_date: body.endDateStr,
          notes: '',
          created: now
        },
        replicatedDays: dates.length
      },
      201
    );
  }

  // Update / Delete Plan
  const planMatch = path.match(/^\/api\/plans\/([^/]+)$/);
  if (planMatch) {
    const planId = decodeURIComponent(planMatch[1]);
    const planRow = await db
      .prepare(
        `SELECT wp.id, wp.notes FROM workout_plans wp
         JOIN clients c ON c.id = wp.client_id
         WHERE wp.id = ? AND c.trainer_id = ?`
      )
      .bind(planId, user.id)
      .first<{ id: string; notes: string }>();

    if (!planRow) return json({ message: 'Plan no encontrado.' }, 404);

    if (method === 'PATCH') {
      const body = await request.json<{ shouldArchive?: boolean; notes?: string }>();
      let nextNotes = body.notes !== undefined ? body.notes : planRow.notes || '';
      if (body.shouldArchive === true && !nextNotes.includes('[ARCHIVADO]')) {
        nextNotes = `[ARCHIVADO] ${nextNotes}`.trim();
      } else if (body.shouldArchive === false) {
        nextNotes = nextNotes.replace('[ARCHIVADO]', '').trim();
      }

      await db.prepare('UPDATE workout_plans SET notes = ? WHERE id = ?').bind(nextNotes, planId).run();
      return json({ ok: true, notes: nextNotes });
    }

    if (method === 'DELETE') {
      await db.prepare('DELETE FROM workout_plans WHERE id = ?').bind(planId).run();
      return json({ ok: true });
    }
  }

  // Create ad-hoc day routine
  if (path === '/api/routines/adhoc' && method === 'POST') {
    const body = await request.json<{ clientId: string; dateStr: string; routineName?: string }>();
    if (!(await verifyClientOwnership(db, body.clientId, user.id))) {
      return json({ message: 'Cliente no encontrado.' }, 404);
    }

    const existing = await db
      .prepare('SELECT * FROM plan_routines WHERE client_id = ? AND date = ? ORDER BY created_at DESC LIMIT 1')
      .bind(body.clientId, body.dateStr)
      .first<any>();

    if (existing) {
      return json({
        routine: {
          id: existing.id,
          plan: existing.plan_id,
          client: existing.client_id,
          client_id: existing.client_id,
          date: existing.date,
          date_iso: existing.date,
          day_of_week: existing.day_of_week,
          routine_name: existing.routine_name,
          muscle_groups: parseJsonArray(existing.muscle_groups)
        }
      });
    }

    const id = crypto.randomUUID();
    const dayOfWeek = new Date(`${body.dateStr}T00:00:00Z`).getUTCDay();
    const routineName = (body.routineName || 'Sesión Libre').trim();

    await db
      .prepare(
        `INSERT INTO plan_routines (id, plan_id, client_id, date, day_of_week, routine_name, muscle_groups)
         VALUES (?, NULL, ?, ?, ?, ?, '[]')`
      )
      .bind(id, body.clientId, body.dateStr, dayOfWeek, routineName)
      .run();

    return json(
      {
        routine: {
          id,
          client: body.clientId,
          client_id: body.clientId,
          date: body.dateStr,
          date_iso: body.dateStr,
          day_of_week: dayOfWeek,
          routine_name: routineName,
          muscle_groups: []
        }
      },
      201
    );
  }

  // Add exercise to routine
  const addExMatch = path.match(/^\/api\/routines\/([^/]+)\/exercises$/);
  if (addExMatch && method === 'POST') {
    const routineId = decodeURIComponent(addExMatch[1]);
    const owned = await db
      .prepare(
        `SELECT pr.id FROM plan_routines pr
         JOIN clients c ON c.id = pr.client_id
         WHERE pr.id = ? AND c.trainer_id = ?`
      )
      .bind(routineId, user.id)
      .first();

    if (!owned) return json({ message: 'Rutina no encontrada.' }, 404);

    const body = await request.json<any>();
    const maxRow = await db
      .prepare('SELECT COALESCE(MAX(sort_order), 0) AS max_order FROM routine_exercises WHERE routine_id = ?')
      .bind(routineId)
      .first<{ max_order: number }>();

    const nextOrder = (maxRow?.max_order || 0) + 1;
    const id = crypto.randomUUID();

    const customName = (body.custom_name || '').trim();
    const groupTag = body.group_tag || '';
    const technique = body.technique || 'straight';
    const notes = body.notes || '';
    const targetSets = Number(body.target_sets ?? 3);
    const targetReps = String(body.target_reps || '10-12');
    const targetRir = parseRir(body.target_rir, 2);
    const targetRestSec = Number(body.target_rest_sec ?? 90);
    const targetWeight = Number(body.target_weight ?? 0);
    const weightUnit = body.weight_unit || 'kg';

    await db
      .prepare(
        `INSERT INTO routine_exercises (
           id, routine_id, exercise_id, custom_name, sort_order, group_tag, technique,
           notes, target_sets, target_reps, target_rir, target_rest_sec, target_weight, weight_unit
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .bind(
        id,
        routineId,
        body.exerciseId,
        customName,
        nextOrder,
        groupTag,
        technique,
        notes,
        targetSets,
        targetReps,
        targetRir,
        targetRestSec,
        targetWeight,
        weightUnit
      )
      .run();

    const exMeta = await db
      .prepare('SELECT id, name, primary_muscle, muscle_groups, modality, equipment, description FROM exercises WHERE id = ?')
      .bind(body.exerciseId)
      .first<any>();

    return json(
      {
        exercise: {
          id,
          routine: routineId,
          routine_id: routineId,
          exercise: body.exerciseId,
          exercise_id: body.exerciseId,
          custom_name: customName || undefined,
          sort_order: nextOrder,
          group_tag: groupTag,
          technique,
          notes,
          target_sets: targetSets,
          target_reps: targetReps,
          target_rir: targetRir,
          target_rest_sec: targetRestSec,
          target_weight: targetWeight,
          weight_unit: weightUnit,
          expandedExercise: exMeta
            ? {
                id: exMeta.id,
                name: exMeta.name,
                primary_muscle: exMeta.primary_muscle,
                muscle_groups: parseJsonArray(exMeta.muscle_groups),
                modality: exMeta.modality,
                equipment: exMeta.equipment,
                description: exMeta.description
              }
            : undefined,
          setResults: {}
        }
      },
      201
    );
  }

  // Reorder exercises in routine
  const reorderMatch = path.match(/^\/api\/routines\/([^/]+)\/reorder$/);
  if (reorderMatch && method === 'PUT') {
    const routineId = decodeURIComponent(reorderMatch[1]);
    const owned = await db
      .prepare(
        `SELECT pr.id FROM plan_routines pr
         JOIN clients c ON c.id = pr.client_id
         WHERE pr.id = ? AND c.trainer_id = ?`
      )
      .bind(routineId, user.id)
      .first();

    if (!owned) return json({ message: 'Rutina no encontrada.' }, 404);

    const body = await request.json<{ exerciseIds: string[] }>();
    const ids = Array.isArray(body.exerciseIds) ? body.exerciseIds : [];

    if (ids.length > 0) {
      await db.batch(
        ids.map((id: string, idx: number) =>
          db
            .prepare('UPDATE routine_exercises SET sort_order = ? WHERE id = ? AND routine_id = ?')
            .bind(idx + 1, id, routineId)
        )
      );
    }

    return json({ ok: true });
  }

  // Update / Delete routine exercise
  const reMatch = path.match(/^\/api\/routine-exercises\/([^/]+)$/);
  if (reMatch) {
    const reId = decodeURIComponent(reMatch[1]);
    const owned = await db
      .prepare(
        `SELECT re.* FROM routine_exercises re
         JOIN plan_routines pr ON pr.id = re.routine_id
         JOIN clients c ON c.id = pr.client_id
         WHERE re.id = ? AND c.trainer_id = ?`
      )
      .bind(reId, user.id)
      .first<any>();

    if (!owned) return json({ message: 'Ejercicio de rutina no encontrado.' }, 404);

    if (method === 'PATCH') {
      const body = await request.json<any>();
      await db
        .prepare(
          `UPDATE routine_exercises
           SET custom_name = ?, target_sets = ?, target_reps = ?, target_rir = ?,
               target_weight = ?, weight_unit = ?, target_rest_sec = ?, notes = ?
           WHERE id = ?`
        )
        .bind(
          body.custom_name !== undefined ? String(body.custom_name).trim() : owned.custom_name,
          body.target_sets != null ? Number(body.target_sets) : owned.target_sets,
          body.target_reps != null ? String(body.target_reps) : owned.target_reps,
          body.target_rir != null ? parseRir(body.target_rir, owned.target_rir) : owned.target_rir,
          body.target_weight != null ? Number(body.target_weight) : owned.target_weight,
          body.weight_unit != null ? String(body.weight_unit) : owned.weight_unit,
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

  // Upsert daily set result
  if (path === '/api/sets' && method === 'PUT') {
    const body = await request.json<any>();
    const reId = String(body.routine_exercise_id || '');
    const owned = await db
      .prepare(
        `SELECT re.id FROM routine_exercises re
         JOIN plan_routines pr ON pr.id = re.routine_id
         JOIN clients c ON c.id = pr.client_id
         WHERE re.id = ? AND c.trainer_id = ?`
      )
      .bind(reId, user.id)
      .first();

    if (!owned) return json({ message: 'Ejercicio no encontrado.' }, 404);

    const setNumber = parseInt(String(body.set_number), 10);
    const date = String(body.date || '');
    const reps = body.completed_reps !== '' && body.completed_reps != null ? parseInt(String(body.completed_reps), 10) || 0 : 0;
    const weight = body.weight_used !== '' && body.weight_used != null ? parseFloat(String(body.weight_used)) || 0 : 0;
    const unit = body.weight_unit === 'lb' ? 'lb' : 'kg';
    const rir = parseRir(body.actual_rir, 2);
    const setType = String(body.set_type || 'normal');
    const dropDetails = JSON.stringify(Array.isArray(body.drop_details) ? body.drop_details : []);
    const completed = body.completed === true ? 1 : 0;
    const now = new Date().toISOString();
    const id = crypto.randomUUID();

    await db
      .prepare(
        `INSERT INTO daily_set_results (
           id, routine_exercise_id, date, set_number, set_type, completed_reps,
           weight_used, weight_unit, actual_rir, drop_details, completed, updated_at
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(routine_exercise_id, date, set_number) DO UPDATE SET
           set_type = excluded.set_type,
           completed_reps = excluded.completed_reps,
           weight_used = excluded.weight_used,
           weight_unit = excluded.weight_unit,
           actual_rir = excluded.actual_rir,
           drop_details = excluded.drop_details,
           completed = excluded.completed,
           updated_at = excluded.updated_at`
      )
      .bind(id, reId, date, setNumber, setType, reps, weight, unit, rir, dropDetails, completed, now)
      .run();

    return json({
      set: {
        routine_exercise: reId,
        routine_exercise_id: reId,
        date,
        set_number: setNumber,
        set_type: setType,
        completed_reps: reps,
        reps,
        weight_used: weight,
        weight,
        unit,
        weight_unit: unit,
        actual_rir: rir,
        rir,
        drop_details: Array.isArray(body.drop_details) ? body.drop_details : [],
        completed: completed === 1
      }
    });
  }

  return json({ message: 'Ruta API no encontrada.' }, 404);
}

export default {
  async fetch(request: Request, env: WorkerEnv): Promise<Response> {
    try {
      const url = new URL(request.url);
      if (url.pathname.startsWith('/api/')) {
        return await handleApi(request, env);
      }
      return new Response('Not Found', { status: 404 });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      console.error(
        JSON.stringify({
          message: 'worker unhandled error',
          error: message,
          method: request.method,
          path: new URL(request.url).pathname
        })
      );
      return json({ message: 'Ocurrió un problema temporal. Intenta de nuevo.' }, 500);
    }
  }
} satisfies ExportedHandler<WorkerEnv>;
