import { isIsoDate, str, toWeightUnit } from '../shared/domain';
import {
  type BodyMeasurementRecord,
  MEASUREMENT_METRIC_KEYS,
  parseOptionalPositiveFloat,
  toLengthUnit,
  toPhotoAngle
} from '../shared/progress';
import type { AuthUser } from './auth';
import { ownsClient } from './clients';
import { json, parseJsonBody, requireOwnedId, safeDecodeParam } from './http';

const ALLOWED_IMAGE_TYPES = new Set(['image/webp', 'image/jpeg', 'image/png']);
const MAX_PHOTO_BYTES = 1_500_000;

interface PhotoRow {
  id: string;
  client_id: string;
  date: string;
  angle: string;
  r2_key: string;
  content_type: string;
  notes: string;
  created: string;
}

const MEASUREMENT_COLS =
  'id, client_id, date, weight, weight_unit, body_fat_pct, neck, shoulders, chest, waist, hips, left_arm, right_arm, left_thigh, right_thigh, left_calf, right_calf, length_unit, notes, created_at AS created';

function parseMeasurementPayload(clientId: string, body: Record<string, unknown>): BodyMeasurementRecord | null {
  const date = str(body.date);
  if (!isIsoDate(date)) return null;

  const record: BodyMeasurementRecord = {
    id: crypto.randomUUID(),
    client_id: clientId,
    date,
    weight: parseOptionalPositiveFloat(body.weight),
    weight_unit: toWeightUnit(body.weight_unit),
    body_fat_pct: parseOptionalPositiveFloat(body.body_fat_pct),
    neck: parseOptionalPositiveFloat(body.neck),
    shoulders: parseOptionalPositiveFloat(body.shoulders),
    chest: parseOptionalPositiveFloat(body.chest),
    waist: parseOptionalPositiveFloat(body.waist),
    hips: parseOptionalPositiveFloat(body.hips),
    left_arm: parseOptionalPositiveFloat(body.left_arm),
    right_arm: parseOptionalPositiveFloat(body.right_arm),
    left_thigh: parseOptionalPositiveFloat(body.left_thigh),
    right_thigh: parseOptionalPositiveFloat(body.right_thigh),
    left_calf: parseOptionalPositiveFloat(body.left_calf),
    right_calf: parseOptionalPositiveFloat(body.right_calf),
    length_unit: toLengthUnit(body.length_unit),
    notes: str(body.notes),
    created: new Date().toISOString()
  };

  const hasAnyMetric = MEASUREMENT_METRIC_KEYS.some((key) => record[key] !== null);
  return hasAnyMetric ? record : null;
}

export async function listClientMeasurements(db: D1Database, user: AuthUser, rawId?: string): Promise<Response> {
  const owned = await requireOwnedId(rawId, 'Cliente no encontrado.', (id) => ownsClient(db, id, user.id));
  if (!owned.ok) return owned.error;
  const res = await db
    .prepare(`SELECT ${MEASUREMENT_COLS} FROM body_measurements WHERE client_id = ? ORDER BY date DESC, created_at DESC`)
    .bind(owned.value)
    .all<BodyMeasurementRecord>();
  return json({ measurements: res.results ?? [] });
}

export async function createClientMeasurement(
  request: Request,
  db: D1Database,
  user: AuthUser,
  rawId?: string
): Promise<Response> {
  const owned = await requireOwnedId(rawId, 'Cliente no encontrado.', (id) => ownsClient(db, id, user.id));
  if (!owned.ok) return owned.error;
  const parsed = await parseJsonBody(request);
  if (!parsed.ok) return parsed.error;

  const rec = parseMeasurementPayload(owned.value, parsed.value);
  if (!rec) return json({ message: 'Ingresa una fecha válida y al menos una medida.' }, 400);

  await db
    .prepare(
      `INSERT INTO body_measurements
       (id, client_id, date, weight, weight_unit, body_fat_pct, neck, shoulders, chest, waist, hips, left_arm, right_arm, left_thigh, right_thigh, left_calf, right_calf, length_unit, notes, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .bind(
      rec.id,
      rec.client_id,
      rec.date,
      rec.weight,
      rec.weight_unit,
      rec.body_fat_pct,
      rec.neck,
      rec.shoulders,
      rec.chest,
      rec.waist,
      rec.hips,
      rec.left_arm,
      rec.right_arm,
      rec.left_thigh,
      rec.right_thigh,
      rec.left_calf,
      rec.right_calf,
      rec.length_unit,
      rec.notes,
      rec.created
    )
    .run();

  return json({ measurement: rec }, 201);
}

export async function deleteClientMeasurement(db: D1Database, user: AuthUser, rawId?: string): Promise<Response> {
  const owned = await requireOwnedId(rawId, 'Registro no encontrado.', async (id) =>
    Boolean(
      await db
        .prepare(
          'SELECT bm.id FROM body_measurements bm JOIN clients c ON c.id = bm.client_id WHERE bm.id = ? AND c.trainer_id = ?'
        )
        .bind(id, user.id)
        .first()
    )
  );
  if (!owned.ok) return owned.error;
  await db.prepare('DELETE FROM body_measurements WHERE id = ?').bind(owned.value).run();
  return json({ ok: true });
}

function formatPhotoRow(row: PhotoRow) {
  return {
    id: row.id,
    client_id: row.client_id,
    date: row.date,
    angle: toPhotoAngle(row.angle),
    url: `/api/clients/${encodeURIComponent(row.client_id)}/photos/${encodeURIComponent(row.id)}/blob`,
    content_type: row.content_type,
    notes: row.notes,
    created: row.created
  };
}

function decodeBase64Image(raw: string): Uint8Array | null {
  try {
    const clean = raw.includes(',') ? raw.slice(raw.indexOf(',') + 1) : raw;
    const binary = atob(clean);
    if (binary.length === 0 || binary.length > MAX_PHOTO_BYTES) return null;
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return bytes;
  } catch {
    return null;
  }
}

export async function listClientPhotos(db: D1Database, user: AuthUser, rawId?: string): Promise<Response> {
  const owned = await requireOwnedId(rawId, 'Cliente no encontrado.', (id) => ownsClient(db, id, user.id));
  if (!owned.ok) return owned.error;
  const res = await db
    .prepare(
      'SELECT id, client_id, date, angle, r2_key, content_type, notes, created_at AS created FROM progress_photos WHERE client_id = ? ORDER BY date DESC, created_at DESC'
    )
    .bind(owned.value)
    .all<PhotoRow>();
  return json({ photos: (res.results ?? []).map(formatPhotoRow) });
}

function contentTypeToExt(contentType: string): string {
  if (contentType === 'image/png') return 'png';
  if (contentType === 'image/jpeg') return 'jpg';
  return 'webp';
}

export async function uploadClientPhoto(
  request: Request,
  db: D1Database,
  photosBucket: R2Bucket | undefined,
  user: AuthUser,
  rawId?: string
): Promise<Response> {
  if (!photosBucket) return json({ message: 'Almacenamiento de fotos no disponible.' }, 503);
  const owned = await requireOwnedId(rawId, 'Cliente no encontrado.', (id) => ownsClient(db, id, user.id));
  if (!owned.ok) return owned.error;
  const parsed = await parseJsonBody(request);
  if (!parsed.ok) return parsed.error;

  const date = str(parsed.value.date);
  const contentType = str(parsed.value.contentType, 'image/webp').toLowerCase();
  const rawBase64 = typeof parsed.value.imageBase64 === 'string' ? parsed.value.imageBase64 : '';
  if (!isIsoDate(date) || !ALLOWED_IMAGE_TYPES.has(contentType)) {
    return json({ message: 'Fecha o formato de imagen inválido.' }, 400);
  }

  const bytes = decodeBase64Image(rawBase64);
  if (!bytes) return json({ message: 'Imagen inválida o supera el límite de 1.5 MB.' }, 400);

  const id = crypto.randomUUID();
  const angle = toPhotoAngle(parsed.value.angle);
  const notes = str(parsed.value.notes);
  const ext = contentTypeToExt(contentType);
  const r2Key = `${user.id}/${owned.value}/${id}.${ext}`;
  const created = new Date().toISOString();

  await photosBucket.put(r2Key, bytes, { httpMetadata: { contentType } });
  await db
    .prepare(
      'INSERT INTO progress_photos (id, client_id, date, angle, r2_key, content_type, notes, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
    )
    .bind(id, owned.value, date, angle, r2Key, contentType, notes, created)
    .run();

  return json(
    {
      photo: formatPhotoRow({
        id,
        client_id: owned.value,
        date,
        angle,
        r2_key: r2Key,
        content_type: contentType,
        notes,
        created
      })
    },
    201
  );
}

export async function getClientPhotoBlob(
  db: D1Database,
  photosBucket: R2Bucket | undefined,
  user: AuthUser,
  rawClientId?: string,
  rawPhotoId?: string
): Promise<Response> {
  if (!photosBucket) return json({ message: 'Almacenamiento de fotos no disponible.' }, 503);
  const clientId = safeDecodeParam(rawClientId);
  const photoId = safeDecodeParam(rawPhotoId);
  if (!clientId || !photoId) return json({ message: 'Identificador inválido.' }, 400);
  if (!(await ownsClient(db, clientId, user.id))) return json({ message: 'Cliente no encontrado.' }, 404);

  const row = await db
    .prepare('SELECT r2_key, content_type FROM progress_photos WHERE id = ? AND client_id = ?')
    .bind(photoId, clientId)
    .first<{ r2_key: string; content_type: string }>();
  if (!row) return json({ message: 'Foto no encontrada.' }, 404);

  const obj = await photosBucket.get(row.r2_key);
  if (!obj) return json({ message: 'Archivo no encontrado.' }, 404);

  return new Response(obj.body, {
    status: 200,
    headers: {
      'Content-Type': row.content_type || 'image/webp',
      'Cache-Control': 'private, max-age=86400'
    }
  });
}

export async function deleteClientPhoto(
  db: D1Database,
  photosBucket: R2Bucket | undefined,
  user: AuthUser,
  rawId?: string
): Promise<Response> {
  const photoId = safeDecodeParam(rawId);
  if (!photoId) return json({ message: 'Identificador inválido.' }, 400);

  const row = await db
    .prepare(
      'SELECT pp.id, pp.r2_key FROM progress_photos pp JOIN clients c ON c.id = pp.client_id WHERE pp.id = ? AND c.trainer_id = ?'
    )
    .bind(photoId, user.id)
    .first<{ id: string; r2_key: string }>();
  if (!row) return json({ message: 'Foto no encontrada.' }, 404);

  await db.prepare('DELETE FROM progress_photos WHERE id = ?').bind(row.id).run();
  if (photosBucket) {
    await photosBucket.delete(row.r2_key).catch(() => {});
  }
  return json({ ok: true });
}
