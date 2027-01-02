import { isSafeVideoUrl, normalizeVideoUrl } from '../shared/blueprint';
import {
  EQUIPMENT_MODALITIES,
  filterExercises,
  MUSCLE_GROUPS,
  str,
  type EquipmentModality,
  type MuscleGroupCategory
} from '../shared/domain';
import { getAuthenticatedUser, type AuthUser } from './auth';
import { json, parseJsonBody, parseJsonStringList, safeDecodeParam } from './http';

export interface ExerciseCatalogRow {
  id: string;
  name: string;
  primary_muscle: string;
  muscle_groups: string;
  modality: string;
  equipment: string;
  description: string;
  trainer_id: string | null;
  video_url: string;
}

const VALID_MUSCLES = new Set<string>(MUSCLE_GROUPS);
const VALID_MODALITIES = new Set<string>(EQUIPMENT_MODALITIES);

export function formatCatalogExercise(row: ExerciseCatalogRow) {
  return {
    id: row.id,
    name: row.name,
    primary_muscle: row.primary_muscle as MuscleGroupCategory,
    muscle_groups: parseJsonStringList(row.muscle_groups),
    modality: row.modality as EquipmentModality,
    equipment: row.equipment,
    description: row.description,
    video_url: row.video_url || undefined,
    is_custom: Boolean(row.trainer_id)
  };
}

export async function listCatalogExercises(request: Request, db: D1Database, url: URL): Promise<Response> {
  const user = await getAuthenticatedUser(request, db);
  const rowsRes = user
    ? await db
        .prepare(
          `SELECT id, name, primary_muscle, muscle_groups, modality, equipment, description, trainer_id, video_url
           FROM exercises
           WHERE trainer_id IS NULL OR trainer_id = ?
           ORDER BY CASE WHEN trainer_id IS NULL THEN 1 ELSE 0 END, id ASC`
        )
        .bind(user.id)
        .all<ExerciseCatalogRow>()
    : await db
        .prepare(
          `SELECT id, name, primary_muscle, muscle_groups, modality, equipment, description, trainer_id, video_url
           FROM exercises
           WHERE trainer_id IS NULL
           ORDER BY id ASC`
        )
        .all<ExerciseCatalogRow>();

  const muscles = (url.searchParams.get('muscles') ?? '').split(',').filter(Boolean);
  const exercises = filterExercises((rowsRes.results ?? []).map(formatCatalogExercise), {
    muscles,
    modality: str(url.searchParams.get('modality')),
    searchQuery: str(url.searchParams.get('q')),
    includeSecondary: url.searchParams.get('includeSecondary') === 'true'
  });
  return json({ exercises });
}

export async function createCustomExercise(request: Request, db: D1Database, user: AuthUser): Promise<Response> {
  const parsed = await parseJsonBody(request);
  if (!parsed.ok) return parsed.error;

  const name = str(parsed.value.name);
  const primaryMuscle = str(parsed.value.primary_muscle);
  const modality = str(parsed.value.modality, 'Peso Libre');
  const rawVideoUrl = typeof parsed.value.video_url === 'string' ? parsed.value.video_url.trim() : '';

  if (!name || !VALID_MUSCLES.has(primaryMuscle) || !VALID_MODALITIES.has(modality)) {
    return json({ message: 'Nombre, grupo muscular y modalidad válidos requeridos.' }, 400);
  }
  if (!isSafeVideoUrl(rawVideoUrl)) {
    return json({ message: 'El enlace del video debe iniciar con https://.' }, 400);
  }

  const secondary = Array.isArray(parsed.value.muscle_groups)
    ? parsed.value.muscle_groups.map(String).filter(Boolean)
    : [];
  const muscleGroups = Array.from(new Set([primaryMuscle, ...secondary]));
  const equipment = str(parsed.value.equipment);
  const description = str(parsed.value.description);
  const videoUrl = normalizeVideoUrl(rawVideoUrl);
  const id = `ex_custom_${crypto.randomUUID().slice(0, 12)}`;

  await db
    .prepare(
      `INSERT INTO exercises (id, name, primary_muscle, muscle_groups, modality, equipment, description, trainer_id, video_url)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .bind(id, name, primaryMuscle, JSON.stringify(muscleGroups), modality, equipment, description, user.id, videoUrl)
    .run();

  return json(
    {
      exercise: formatCatalogExercise({
        id,
        name,
        primary_muscle: primaryMuscle,
        muscle_groups: JSON.stringify(muscleGroups),
        modality,
        equipment,
        description,
        trainer_id: user.id,
        video_url: videoUrl
      })
    },
    201
  );
}

export async function deleteCustomExercise(db: D1Database, user: AuthUser, rawId?: string): Promise<Response> {
  const id = safeDecodeParam(rawId);
  if (!id) return json({ message: 'Identificador inválido.' }, 400);

  const owned = await db
    .prepare('SELECT id FROM exercises WHERE id = ? AND trainer_id = ?')
    .bind(id, user.id)
    .first();
  if (!owned) return json({ message: 'Ejercicio personalizado no encontrado.' }, 404);

  const inUse = await db
    .prepare('SELECT id FROM routine_exercises WHERE exercise_id = ? LIMIT 1')
    .bind(id)
    .first();
  if (inUse) {
    return json({ message: 'Este ejercicio está asignado a una rutina activa y no se puede eliminar.' }, 409);
  }

  await db.prepare('DELETE FROM exercises WHERE id = ? AND trainer_id = ?').bind(id, user.id).run();
  return json({ ok: true });
}
