import { isIsoDate, parseNonNegativeFloat, str } from '../shared/domain';
import type { AuthUser } from './auth';
import { json, parseJsonBody, requireOwnedId, safeDecodeParam } from './http';
import { loadWorkoutsForDates } from './workouts';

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

interface PlanRow {
  id: string;
  client_id: string;
  name: string;
  start_date: string;
  end_date: string;
  notes: string;
  created: string;
}

const CLIENT_COLS = 'id, name, email, phone, goal, current_weight, height, notes, created_at AS created, updated_at AS updated';

export async function ownsClient(db: D1Database, clientId: string, trainerId: string): Promise<boolean> {
  return Boolean(await db.prepare('SELECT id FROM clients WHERE id = ? AND trainer_id = ?').bind(clientId, trainerId).first());
}

export async function listClients(db: D1Database, user: AuthUser): Promise<Response> {
  const res = await db.prepare(`SELECT ${CLIENT_COLS} FROM clients WHERE trainer_id = ? ORDER BY created_at DESC`).bind(user.id).all<ClientRow>();
  return json({ clients: res.results ?? [] });
}

export async function createClient(request: Request, db: D1Database, user: AuthUser): Promise<Response> {
  const parsed = await parseJsonBody(request);
  if (!parsed.ok) return parsed.error;
  const body = parsed.value;
  const name = str(body.name);
  if (!name) return json({ message: 'El nombre del cliente es obligatorio.' }, 400);

  const now = new Date().toISOString();
  const client: ClientRow = {
    id: crypto.randomUUID(),
    name,
    email: str(body.email),
    phone: str(body.phone),
    goal: str(body.goal),
    current_weight: parseNonNegativeFloat(body.current_weight, 0),
    height: parseNonNegativeFloat(body.height, 0),
    notes: str(body.notes),
    created: now,
    updated: now
  };
  await db
    .prepare('INSERT INTO clients (id, trainer_id, name, email, phone, goal, current_weight, height, notes, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
    .bind(client.id, user.id, client.name, client.email, client.phone, client.goal, client.current_weight, client.height, client.notes, now, now)
    .run();
  return json({ client }, 201);
}

function mergeClientRow(existing: ClientRow, body: Record<string, unknown>): ClientRow {
  return {
    id: existing.id,
    name: body.name !== undefined ? str(body.name) : existing.name,
    email: body.email !== undefined ? str(body.email) : existing.email,
    phone: body.phone !== undefined ? str(body.phone) : existing.phone,
    goal: body.goal !== undefined ? str(body.goal) : existing.goal,
    current_weight: body.current_weight !== undefined ? parseNonNegativeFloat(body.current_weight, 0) : existing.current_weight,
    height: body.height !== undefined ? parseNonNegativeFloat(body.height, 0) : existing.height,
    notes: body.notes !== undefined ? String(body.notes) : existing.notes,
    created: existing.created,
    updated: new Date().toISOString()
  };
}

export async function patchClient(request: Request, db: D1Database, user: AuthUser, rawId?: string): Promise<Response> {
  const clientId = safeDecodeParam(rawId);
  if (!clientId) return json({ message: 'Identificador inválido.' }, 400);
  const parsed = await parseJsonBody(request);
  if (!parsed.ok) return parsed.error;

  const existing = await db.prepare(`SELECT ${CLIENT_COLS} FROM clients WHERE id = ? AND trainer_id = ?`).bind(clientId, user.id).first<ClientRow>();
  if (!existing) return json({ message: 'Cliente no encontrado.' }, 404);

  const updated = mergeClientRow(existing, parsed.value);
  await db
    .prepare('UPDATE clients SET name = ?, email = ?, phone = ?, goal = ?, current_weight = ?, height = ?, notes = ?, updated_at = ? WHERE id = ? AND trainer_id = ?')
    .bind(updated.name, updated.email, updated.phone, updated.goal, updated.current_weight, updated.height, updated.notes, updated.updated, clientId, user.id)
    .run();
  return json({ client: updated });
}

export async function deleteClient(db: D1Database, user: AuthUser, rawId?: string): Promise<Response> {
  const owned = await requireOwnedId(rawId, 'Cliente no encontrado.', (id) => ownsClient(db, id, user.id));
  if (!owned.ok) return owned.error;
  await db.prepare('DELETE FROM clients WHERE id = ? AND trainer_id = ?').bind(owned.value, user.id).run();
  return json({ ok: true });
}

export async function listClientPlans(db: D1Database, user: AuthUser, rawId?: string): Promise<Response> {
  const owned = await requireOwnedId(rawId, 'Cliente no encontrado.', (id) => ownsClient(db, id, user.id));
  if (!owned.ok) return owned.error;
  const res = await db
    .prepare('SELECT id, client_id, name, start_date, end_date, notes, created_at AS created FROM workout_plans WHERE client_id = ? ORDER BY created_at DESC')
    .bind(owned.value)
    .all<PlanRow>();
  return json({ plans: res.results ?? [] });
}

export async function listClientRoutines(db: D1Database, user: AuthUser, url: URL, rawId?: string): Promise<Response> {
  const owned = await requireOwnedId(rawId, 'Cliente no encontrado.', (id) => ownsClient(db, id, user.id));
  if (!owned.ok) return owned.error;

  const singleDate = url.searchParams.get('date');
  if (singleDate) {
    if (!isIsoDate(singleDate)) return json({ message: 'Formato de fecha inválido.' }, 400);
    const map = await loadWorkoutsForDates(db, owned.value, [singleDate], true);
    return json({ data: map[singleDate] ?? null });
  }
  const dates = (url.searchParams.get('dates') ?? '').split(',').map((d) => d.trim()).filter(isIsoDate).slice(0, 14);
  if (dates.length === 0) return json({ message: 'Parámetro date o dates válido requerido.' }, 400);
  return json({ week: await loadWorkoutsForDates(db, owned.value, dates) });
}
