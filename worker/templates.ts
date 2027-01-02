import type { BlueprintDayConfig, BlueprintExercise, ProgramBlueprint } from '../shared/blueprint';
import {
  str,
  toTrainingTechnique,
  toWeightUnit,
  type EquipmentModality,
  type MuscleGroupCategory
} from '../shared/domain';
import type { AuthUser } from './auth';
import { json, parseJsonBody, parseJsonStringList, safeDecodeParam, sqlPlaceholders } from './http';

interface TemplateRow {
  id: string;
  trainer_id: string;
  name: string;
  description: string;
  selected_days_json: string;
  day_configs_json: string;
  created: string;
}

interface PlanBlueprintRoutineRow {
  id: string;
  day_of_week: number;
  date: string;
  routine_name: string;
  muscle_groups: string;
}

interface PlanBlueprintExRow {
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
  weight_unit: string;
  ex_name: string | null;
  ex_primary_muscle: string | null;
  ex_muscle_groups: string | null;
  ex_modality: string | null;
}

function parseSelectedDays(raw: string): number[] {
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(Number).filter((n) => n >= 0 && n <= 6) : [];
  } catch {
    return [];
  }
}

function parseDayConfigs(raw: string): Record<number, BlueprintDayConfig> {
  try {
    const parsed = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null) return {};
    return parsed as Record<number, BlueprintDayConfig>;
  } catch {
    return {};
  }
}

function formatTemplateRow(row: TemplateRow) {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    selectedDaysOfWeek: parseSelectedDays(row.selected_days_json),
    dayRoutinesConfig: parseDayConfigs(row.day_configs_json),
    created: row.created
  };
}

export async function listProgramTemplates(db: D1Database, user: AuthUser): Promise<Response> {
  const res = await db
    .prepare(
      'SELECT id, trainer_id, name, description, selected_days_json, day_configs_json, created_at AS created FROM program_templates WHERE trainer_id = ? ORDER BY created_at DESC'
    )
    .bind(user.id)
    .all<TemplateRow>();
  return json({ templates: (res.results ?? []).map(formatTemplateRow) });
}

export async function createProgramTemplate(request: Request, db: D1Database, user: AuthUser): Promise<Response> {
  const parsed = await parseJsonBody(request);
  if (!parsed.ok) return parsed.error;

  const name = str(parsed.value.name);
  const selectedDays = Array.isArray(parsed.value.selectedDaysOfWeek)
    ? parsed.value.selectedDaysOfWeek.map(Number).filter((d) => d >= 0 && d <= 6)
    : [];
  const dayConfigs =
    typeof parsed.value.dayRoutinesConfig === 'object' && parsed.value.dayRoutinesConfig !== null
      ? parsed.value.dayRoutinesConfig
      : null;

  if (!name || selectedDays.length === 0 || !dayConfigs) {
    return json({ message: 'Nombre, días y ejercicios de plantilla requeridos.' }, 400);
  }

  const id = crypto.randomUUID();
  const description = str(parsed.value.description);
  const created = new Date().toISOString();
  const selectedJson = JSON.stringify(selectedDays);
  const configsJson = JSON.stringify(dayConfigs);

  await db
    .prepare(
      `INSERT INTO program_templates (id, trainer_id, name, description, selected_days_json, day_configs_json, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    )
    .bind(id, user.id, name, description, selectedJson, configsJson, created)
    .run();

  return json(
    {
      template: formatTemplateRow({
        id,
        trainer_id: user.id,
        name,
        description,
        selected_days_json: selectedJson,
        day_configs_json: configsJson,
        created
      })
    },
    201
  );
}

export async function deleteProgramTemplate(db: D1Database, user: AuthUser, rawId?: string): Promise<Response> {
  const id = safeDecodeParam(rawId);
  if (!id) return json({ message: 'Identificador inválido.' }, 400);
  const owned = await db
    .prepare('SELECT id FROM program_templates WHERE id = ? AND trainer_id = ?')
    .bind(id, user.id)
    .first();
  if (!owned) return json({ message: 'Plantilla no encontrada.' }, 404);
  await db.prepare('DELETE FROM program_templates WHERE id = ? AND trainer_id = ?').bind(id, user.id).run();
  return json({ ok: true });
}

function toBlueprintExercise(row: PlanBlueprintExRow): BlueprintExercise {
  const displayName = row.custom_name || row.ex_name || row.exercise_id;
  return {
    exercise_id: row.exercise_id,
    name: displayName,
    primary_muscle: (row.ex_primary_muscle || undefined) as MuscleGroupCategory | undefined,
    muscle_groups: parseJsonStringList(row.ex_muscle_groups),
    modality: (row.ex_modality || undefined) as EquipmentModality | undefined,
    group_tag: row.group_tag,
    technique: toTrainingTechnique(row.technique),
    notes: row.notes,
    target_sets: row.target_sets,
    target_reps: row.target_reps,
    target_rir: row.target_rir,
    target_rest_sec: row.target_rest_sec,
    target_weight: row.target_weight,
    weight_unit: toWeightUnit(row.weight_unit)
  };
}

function assembleBlueprintFromRows(
  planName: string,
  latestByDow: ReadonlyMap<number, PlanBlueprintRoutineRow>,
  exRows: readonly PlanBlueprintExRow[]
): ProgramBlueprint {
  const exByRoutine = new Map<string, BlueprintExercise[]>();
  for (const ex of exRows) {
    const bucket = exByRoutine.get(ex.routine_id) ?? [];
    bucket.push(toBlueprintExercise(ex));
    exByRoutine.set(ex.routine_id, bucket);
  }

  const selectedDaysOfWeek = Array.from(latestByDow.keys()).toSorted((a, b) => (a === 0 ? 7 : a) - (b === 0 ? 7 : b));
  const dayRoutinesConfig: Record<number, BlueprintDayConfig> = {};
  for (const dow of selectedDaysOfWeek) {
    const r = latestByDow.get(dow);
    if (!r) continue;
    dayRoutinesConfig[dow] = {
      routineName: r.routine_name,
      muscleGroups: parseJsonStringList(r.muscle_groups),
      exercises: exByRoutine.get(r.id) ?? []
    };
  }
  return { name: planName, selectedDaysOfWeek, dayRoutinesConfig };
}

export async function getPlanBlueprint(db: D1Database, user: AuthUser, rawPlanId?: string): Promise<Response> {
  const planId = safeDecodeParam(rawPlanId);
  if (!planId) return json({ message: 'Identificador inválido.' }, 400);

  const plan = await db
    .prepare(
      'SELECT wp.id, wp.name FROM workout_plans wp JOIN clients c ON c.id = wp.client_id WHERE wp.id = ? AND c.trainer_id = ?'
    )
    .bind(planId, user.id)
    .first<{ id: string; name: string }>();
  if (!plan) return json({ message: 'Plan no encontrado.' }, 404);

  const routinesRes = await db
    .prepare(
      'SELECT id, day_of_week, date, routine_name, muscle_groups FROM plan_routines WHERE plan_id = ? ORDER BY date DESC'
    )
    .bind(plan.id)
    .all<PlanBlueprintRoutineRow>();

  const latestByDow = new Map<number, PlanBlueprintRoutineRow>();
  for (const r of routinesRes.results ?? []) {
    if (!latestByDow.has(r.day_of_week)) latestByDow.set(r.day_of_week, r);
  }

  const representativeIds = Array.from(latestByDow.values(), (r) => r.id);
  const exRows =
    representativeIds.length > 0
      ? (
          await db
            .prepare(
              `SELECT re.routine_id, re.exercise_id, re.custom_name, re.sort_order, re.group_tag, re.technique, re.notes,
                      re.target_sets, re.target_reps, re.target_rir, re.target_rest_sec, re.target_weight, re.weight_unit,
                      e.name AS ex_name, e.primary_muscle AS ex_primary_muscle, e.muscle_groups AS ex_muscle_groups, e.modality AS ex_modality
               FROM routine_exercises re
               LEFT JOIN exercises e ON e.id = re.exercise_id
               WHERE re.routine_id IN (${sqlPlaceholders(representativeIds.length)})
               ORDER BY re.sort_order ASC`
            )
            .bind(...representativeIds)
            .all<PlanBlueprintExRow>()
        ).results ?? []
      : [];

  return json({ blueprint: assembleBlueprintFromRows(plan.name, latestByDow, exRows) });
}
