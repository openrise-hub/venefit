import {
  computeAdherenceSummary,
  summarizeExerciseHistory,
  type AdherenceRoutinePoint,
  type LoggedExerciseSet
} from '../../shared/analytics';
import { normalizeVideoUrl } from '../../shared/blueprint';
import { deriveCombinedMuscleGroups, resolveCombinedTitle, selectExercisesForCombine } from '../../shared/combine';
import { generatePlanDates } from '../../shared/domain';
import type {
  AdherenceSummary,
  BlueprintDayConfig,
  BodyMeasurement,
  BodyMeasurementInput,
  Client,
  ClientInput,
  ClientPlan,
  CombineDaysPayload,
  CustomExerciseInput,
  DayRoutine,
  DayRoutineConfig,
  DayWorkout,
  Exercise,
  ExerciseHistoryResponse,
  ExercisePrEntry,
  ExerciseSetResult,
  PhotoAngle,
  PreviousSetSnapshot,
  ProgramBlueprint,
  ProgramTemplate,
  ProgressPhoto,
  RoutineExercise,
  SessionCheckin,
  SessionCheckinInput,
  SetInputPayload,
  ShareLinkRecord,
  SharedClientPayload
} from '../types';
import { DEMO_STORAGE_KEYS, DEMO_TRAINER, initDemoStorage, markDemoDirty } from './demoData';
import { DEFAULT_EXERCISES } from './exerciseCatalog';
import { readJson, writeJson } from './storage';
import { formatDateISO, getWeekDates } from './utils';

const EXERCISE_BY_ID = new Map(DEFAULT_EXERCISES.map((e) => [e.id, e]));

function toPreviousSnapshot(sr: ExerciseSetResult): PreviousSetSnapshot {
  return {
    date: sr.date,
    set_number: sr.set_number,
    completed_reps: sr.completed_reps,
    weight_used: sr.weight_used,
    weight_unit: sr.weight_unit,
    actual_rir: sr.actual_rir
  };
}

function buildDaySetsMap(allSets: readonly ExerciseSetResult[], dateStr: string): Map<string, Record<number, ExerciseSetResult>> {
  const setsByEx = new Map<string, Record<number, ExerciseSetResult>>();
  for (const sr of allSets) {
    if (sr.date !== dateStr) continue;
    const bucket = setsByEx.get(sr.routine_exercise_id) ?? {};
    bucket[sr.set_number] = sr;
    setsByEx.set(sr.routine_exercise_id, bucket);
  }
  return setsByEx;
}

function buildPriorSetsMap(
  allRoutines: readonly DayRoutine[],
  allRoutineExercises: readonly RoutineExercise[],
  allSets: readonly ExerciseSetResult[],
  clientId: string,
  dateStr: string
): Map<string, Record<number, PreviousSetSnapshot>> {
  const clientRoutineIds = new Set(allRoutines.filter((r) => r.client_id === clientId).map((r) => r.id));
  const exIdByReId = new Map(
    allRoutineExercises.filter((re) => clientRoutineIds.has(re.routine_id)).map((re) => [re.id, re.exercise_id])
  );
  const priorByEx = new Map<string, { date: string; sets: Record<number, PreviousSetSnapshot> }>();

  for (const sr of allSets) {
    if (!sr.completed || sr.date >= dateStr) continue;
    const exId = exIdByReId.get(sr.routine_exercise_id);
    if (!exId) continue;
    const entry = priorByEx.get(exId);
    if (!entry || sr.date > entry.date) {
      priorByEx.set(exId, { date: sr.date, sets: { [sr.set_number]: toPreviousSnapshot(sr) } });
    } else if (sr.date === entry.date) {
      entry.sets[sr.set_number] = toPreviousSnapshot(sr);
    }
  }
  return new Map(Array.from(priorByEx.entries(), ([exId, entry]) => [exId, entry.sets]));
}

const DEFAULT_ROUTINE_EX_FIELDS = {
  group_tag: '',
  technique: 'straight' as const,
  notes: '',
  target_sets: 3,
  target_reps: '10-12',
  target_rir: 2,
  target_rest_sec: 90,
  target_weight: 0,
  weight_unit: 'kg' as const
};

function findExerciseMeta(exerciseId: string): Exercise | undefined {
  const custom = readJson<Exercise[]>(DEMO_STORAGE_KEYS.CUSTOM_EXERCISES, []).find((e) => e.id === exerciseId);
  return custom ?? EXERCISE_BY_ID.get(exerciseId);
}

function buildRoutineExercise(
  routineId: string,
  exerciseId: string,
  sortOrder: number,
  params?: Partial<RoutineExercise>
): RoutineExercise {
  const item: RoutineExercise = {
    ...DEFAULT_ROUTINE_EX_FIELDS,
    ...params,
    id: `re_${routineId}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    routine_id: routineId,
    exercise_id: exerciseId,
    sort_order: sortOrder,
    expandedExercise: findExerciseMeta(exerciseId),
    setResults: {}
  };
  if (!item.custom_name) delete item.custom_name;
  return item;
}

function cloneExerciseIntoRoutine(
  targetRoutineId: string,
  src: RoutineExercise,
  sortOrder: number
): RoutineExercise {
  return buildRoutineExercise(targetRoutineId, src.exercise_id, sortOrder, {
    custom_name: src.custom_name,
    group_tag: src.group_tag,
    technique: src.technique,
    notes: src.notes,
    target_sets: src.target_sets,
    target_reps: src.target_reps,
    target_rir: src.target_rir,
    target_rest_sec: src.target_rest_sec,
    target_weight: src.target_weight,
    weight_unit: src.weight_unit
  });
}

function upsertCombinedRoutineList(
  routines: readonly DayRoutine[],
  existingTarget: DayRoutine | null,
  meta: { id: string; clientId: string; dateStr: string; routineName: string; muscleGroups: string[] }
): DayRoutine[] {
  if (existingTarget) {
    return routines.map((r) =>
      r.id === existingTarget.id ? { ...r, routine_name: meta.routineName, muscle_groups: meta.muscleGroups } : r
    );
  }
  const created: DayRoutine = {
    id: meta.id,
    plan_id: null,
    client_id: meta.clientId,
    date: meta.dateStr,
    day_of_week: new Date(`${meta.dateStr}T00:00:00`).getDay(),
    routine_name: meta.routineName,
    muscle_groups: meta.muscleGroups
  };
  return [created, ...routines];
}

function buildAdherencePoints(
  clientId: string,
  allRoutines: readonly DayRoutine[],
  allExercises: readonly RoutineExercise[],
  allSets: readonly ExerciseSetResult[]
): AdherenceRoutinePoint[] {
  const clientRoutines = allRoutines.filter((r) => r.client_id === clientId);
  const completedByRe = new Map<string, number>();
  for (const s of allSets) {
    if (!s.completed) continue;
    completedByRe.set(s.routine_exercise_id, (completedByRe.get(s.routine_exercise_id) ?? 0) + 1);
  }
  const exByRoutine = new Map<string, RoutineExercise[]>();
  for (const re of allExercises) {
    const bucket = exByRoutine.get(re.routine_id) ?? [];
    bucket.push(re);
    exByRoutine.set(re.routine_id, bucket);
  }

  return clientRoutines.map((r) => {
    const list = exByRoutine.get(r.id) ?? [];
    const totalSets = list.reduce((sum, re) => sum + (re.target_sets || 3), 0);
    const completedSets = list.reduce((sum, re) => sum + (completedByRe.get(re.id) ?? 0), 0);
    return { date: r.date, routineName: r.routine_name, totalSets, completedSets };
  });
}

function collectClientLoggedSets(clientId: string): Array<{ ex: RoutineExercise; set: LoggedExerciseSet }> {
  const routines = readJson<DayRoutine[]>(DEMO_STORAGE_KEYS.ROUTINES, []);
  const clientRoutineIds = new Set(routines.filter((r) => r.client_id === clientId).map((r) => r.id));
  const reById = new Map(
    readJson<RoutineExercise[]>(DEMO_STORAGE_KEYS.ROUTINE_EXERCISES, [])
      .filter((re) => clientRoutineIds.has(re.routine_id))
      .map((re) => [re.id, re])
  );

  const out: Array<{ ex: RoutineExercise; set: LoggedExerciseSet }> = [];
  for (const s of readJson<ExerciseSetResult[]>(DEMO_STORAGE_KEYS.SET_RESULTS, [])) {
    if (!s.completed) continue;
    const ex = reById.get(s.routine_exercise_id);
    if (!ex) continue;
    out.push({
      ex,
      set: {
        date: s.date,
        set_number: s.set_number,
        completed_reps: s.completed_reps,
        weight_used: s.weight_used,
        weight_unit: s.weight_unit,
        actual_rir: s.actual_rir
      }
    });
  }
  return out;
}

export const previewStore = {
  getClients(): Client[] {
    initDemoStorage(false);
    const clients = readJson<Client[]>(DEMO_STORAGE_KEYS.CLIENTS, []);
    const routines = readJson<DayRoutine[]>(DEMO_STORAGE_KEYS.ROUTINES, []);
    const exercises = readJson<RoutineExercise[]>(DEMO_STORAGE_KEYS.ROUTINE_EXERCISES, []);
    const sets = readJson<ExerciseSetResult[]>(DEMO_STORAGE_KEYS.SET_RESULTS, []);
    const todayStr = formatDateISO(new Date());

    return clients.map((c) => {
      const adherence = computeAdherenceSummary(buildAdherencePoints(c.id, routines, exercises, sets), todayStr);
      return {
        ...c,
        last_trained_date: adherence.lastTrainedDate,
        adherence_30d_pct: adherence.window30d.ratePct
      };
    });
  },

  createClient(input: ClientInput): Client {
    const client: Client = {
      id: `client_${Date.now()}`,
      name: input.name || 'Cliente sin nombre',
      email: input.email ?? '',
      phone: input.phone ?? '',
      goal: input.goal ?? '',
      current_weight: input.current_weight ?? 0,
      height: input.height ?? 0,
      notes: input.notes ?? '',
      created: new Date().toISOString()
    };
    writeJson(DEMO_STORAGE_KEYS.CLIENTS, [client, ...this.getClients()]);
    markDemoDirty();
    return client;
  },

  updateClient(clientId: string, updates: Partial<Client>): Client | null {
    let updated: Client | null = null;
    const next = this.getClients().map((c) => {
      if (c.id !== clientId) return c;
      updated = { ...c, ...updates, updated: new Date().toISOString() };
      return updated;
    });
    writeJson(DEMO_STORAGE_KEYS.CLIENTS, next);
    markDemoDirty();
    return updated;
  },

  deleteClient(clientId: string): boolean {
    writeJson(DEMO_STORAGE_KEYS.CLIENTS, this.getClients().filter((c) => c.id !== clientId));
    markDemoDirty();
    return true;
  },

  getClientPlans(clientId: string): ClientPlan[] {
    initDemoStorage(false);
    return readJson<ClientPlan[]>(DEMO_STORAGE_KEYS.PLANS, []).filter((p) => p.client_id === clientId);
  },

  getWorkoutForDay(clientId: string, dateStr: string): DayWorkout | null {
    initDemoStorage(false);
    const allRoutines = readJson<DayRoutine[]>(DEMO_STORAGE_KEYS.ROUTINES, []);
    const routine = allRoutines.find((r) => r.client_id === clientId && r.date === dateStr);
    if (!routine) return null;

    const allRoutineExercises = readJson<RoutineExercise[]>(DEMO_STORAGE_KEYS.ROUTINE_EXERCISES, []);
    const exercises = allRoutineExercises
      .filter((re) => re.routine_id === routine.id)
      .toSorted((a, b) => a.sort_order - b.sort_order);

    const allSets = readJson<ExerciseSetResult[]>(DEMO_STORAGE_KEYS.SET_RESULTS, []);
    const setsByEx = buildDaySetsMap(allSets, dateStr);
    const priorByEx = buildPriorSetsMap(allRoutines, allRoutineExercises, allSets, clientId, dateStr);

    return {
      routine,
      exercises: exercises.map((re) => ({
        ...re,
        expandedExercise: re.expandedExercise ?? findExerciseMeta(re.exercise_id),
        setResults: setsByEx.get(re.id) ?? {},
        previousSets: priorByEx.get(re.exercise_id) ?? {}
      }))
    };
  },

  saveSet(result: ExerciseSetResult): ExerciseSetResult {
    const filtered = readJson<ExerciseSetResult[]>(DEMO_STORAGE_KEYS.SET_RESULTS, []).filter(
      (s) => !(s.routine_exercise_id === result.routine_exercise_id && s.date === result.date && s.set_number === result.set_number)
    );
    writeJson(DEMO_STORAGE_KEYS.SET_RESULTS, [...filtered, result]);
    markDemoDirty();
    return result;
  },

  createAndReplicatePlan(args: {
    clientId: string;
    planName: string;
    startDateStr: string;
    endDateStr: string;
    selectedDaysOfWeek: number[];
    dayRoutinesConfig: Record<number, DayRoutineConfig>;
  }): { plan: ClientPlan; replicatedDays: number } {
    const planId = `plan_${Date.now()}`;
    const dates = generatePlanDates(args.startDateStr, args.endDateStr, args.selectedDaysOfWeek);
    const plan: ClientPlan = {
      id: planId,
      client_id: args.clientId,
      name: args.planName,
      start_date: args.startDateStr,
      end_date: args.endDateStr,
      notes: '',
      created: new Date().toISOString()
    };

    const newRoutines: DayRoutine[] = [];
    const newExercises: RoutineExercise[] = [];

    for (const { dateStr, dayOfWeek } of dates) {
      const config = args.dayRoutinesConfig[dayOfWeek];
      if (!config) continue;
      const rId = `routine_${dateStr}_${dayOfWeek}_${Date.now()}`;
      newRoutines.push({
        id: rId,
        plan_id: planId,
        client_id: args.clientId,
        date: dateStr,
        day_of_week: dayOfWeek,
        routine_name: config.routineName || 'Rutina del Día',
        muscle_groups: config.muscleGroups
      });

      config.exercises.forEach((ex, idx) => {
        newExercises.push(buildRoutineExercise(rId, ex.exercise_id, idx + 1, ex));
      });
    }

    writeJson(DEMO_STORAGE_KEYS.PLANS, [plan, ...readJson<ClientPlan[]>(DEMO_STORAGE_KEYS.PLANS, [])]);
    writeJson(DEMO_STORAGE_KEYS.ROUTINES, [...newRoutines, ...readJson<DayRoutine[]>(DEMO_STORAGE_KEYS.ROUTINES, [])]);
    writeJson(DEMO_STORAGE_KEYS.ROUTINE_EXERCISES, [...newExercises, ...readJson<RoutineExercise[]>(DEMO_STORAGE_KEYS.ROUTINE_EXERCISES, [])]);
    markDemoDirty();
    return { plan, replicatedDays: dates.length };
  },

  reorderExercises(exercises: RoutineExercise[]): boolean {
    const orderById = new Map(exercises.map((e, idx) => [e.id, idx + 1]));
    const next = readJson<RoutineExercise[]>(DEMO_STORAGE_KEYS.ROUTINE_EXERCISES, []).map((re) => {
      const order = orderById.get(re.id);
      return order !== undefined ? { ...re, sort_order: order } : re;
    });
    writeJson(DEMO_STORAGE_KEYS.ROUTINE_EXERCISES, next);
    markDemoDirty();
    return true;
  },

  renameRoutine(routineId: string, routineName: string): boolean {
    const next = readJson<DayRoutine[]>(DEMO_STORAGE_KEYS.ROUTINES, []).map((r) =>
      r.id === routineId ? { ...r, routine_name: routineName } : r
    );
    writeJson(DEMO_STORAGE_KEYS.ROUTINES, next);
    markDemoDirty();
    return true;
  },

  createAdHocRoutine(clientId: string, dateStr: string, routineName: string): DayRoutine {
    const routines = readJson<DayRoutine[]>(DEMO_STORAGE_KEYS.ROUTINES, []);
    const existing = routines.find((r) => r.client_id === clientId && r.date === dateStr);
    if (existing) return existing;

    const routine: DayRoutine = {
      id: `routine_adhoc_${dateStr}_${Date.now()}`,
      client_id: clientId,
      date: dateStr,
      day_of_week: new Date(`${dateStr}T00:00:00`).getDay(),
      routine_name: routineName,
      muscle_groups: []
    };
    writeJson(DEMO_STORAGE_KEYS.ROUTINES, [routine, ...routines]);
    markDemoDirty();
    return routine;
  },

  updateRoutineExercise(reId: string, updates: Partial<RoutineExercise>): boolean {
    const next = readJson<RoutineExercise[]>(DEMO_STORAGE_KEYS.ROUTINE_EXERCISES, []).map((re) =>
      re.id === reId
        ? { ...re, ...updates, custom_name: updates.custom_name !== undefined ? updates.custom_name.trim() || undefined : re.custom_name }
        : re
    );
    writeJson(DEMO_STORAGE_KEYS.ROUTINE_EXERCISES, next);
    markDemoDirty();
    return true;
  },

  addExerciseToRoutine(routineId: string, exerciseId: string, params?: Partial<RoutineExercise>): RoutineExercise {
    const all = readJson<RoutineExercise[]>(DEMO_STORAGE_KEYS.ROUTINE_EXERCISES, []);
    const count = all.filter((re) => re.routine_id === routineId).length;
    const item = buildRoutineExercise(routineId, exerciseId, count + 1, params);
    writeJson(DEMO_STORAGE_KEYS.ROUTINE_EXERCISES, [...all, item]);
    markDemoDirty();
    return item;
  },

  deleteRoutineExercise(reId: string): boolean {
    writeJson(DEMO_STORAGE_KEYS.ROUTINE_EXERCISES, readJson<RoutineExercise[]>(DEMO_STORAGE_KEYS.ROUTINE_EXERCISES, []).filter((re) => re.id !== reId));
    writeJson(DEMO_STORAGE_KEYS.SET_RESULTS, readJson<ExerciseSetResult[]>(DEMO_STORAGE_KEYS.SET_RESULTS, []).filter((s) => s.routine_exercise_id !== reId));
    markDemoDirty();
    return true;
  },

  deletePlan(planId: string): boolean {
    writeJson(DEMO_STORAGE_KEYS.PLANS, readJson<ClientPlan[]>(DEMO_STORAGE_KEYS.PLANS, []).filter((p) => p.id !== planId));
    const routines = readJson<DayRoutine[]>(DEMO_STORAGE_KEYS.ROUTINES, []);
    const droppedRoutines = new Set(routines.filter((r) => r.plan_id === planId).map((r) => r.id));
    writeJson(DEMO_STORAGE_KEYS.ROUTINES, routines.filter((r) => !droppedRoutines.has(r.id)));

    const exercises = readJson<RoutineExercise[]>(DEMO_STORAGE_KEYS.ROUTINE_EXERCISES, []);
    const droppedEx = new Set(exercises.filter((re) => droppedRoutines.has(re.routine_id)).map((re) => re.id));
    writeJson(DEMO_STORAGE_KEYS.ROUTINE_EXERCISES, exercises.filter((re) => !droppedEx.has(re.id)));
    writeJson(DEMO_STORAGE_KEYS.SET_RESULTS, readJson<ExerciseSetResult[]>(DEMO_STORAGE_KEYS.SET_RESULTS, []).filter((s) => !droppedEx.has(s.routine_exercise_id)));
    markDemoDirty();
    return true;
  },

  toggleArchivePlan(planId: string, shouldArchive: boolean): boolean {
    const next = readJson<ClientPlan[]>(DEMO_STORAGE_KEYS.PLANS, []).map((p) => {
      if (p.id !== planId) return p;
      const base = (p.notes || '').replace('[ARCHIVADO]', '').trim();
      return { ...p, notes: shouldArchive ? `[ARCHIVADO] ${base}`.trim() : base };
    });
    writeJson(DEMO_STORAGE_KEYS.PLANS, next);
    markDemoDirty();
    return true;
  },

  getMeasurements(clientId: string): BodyMeasurement[] {
    initDemoStorage(false);
    return readJson<BodyMeasurement[]>(DEMO_STORAGE_KEYS.MEASUREMENTS, [])
      .filter((m) => m.client_id === clientId)
      .toSorted((a, b) => b.date.localeCompare(a.date) || b.created.localeCompare(a.created));
  },

  createMeasurement(clientId: string, input: BodyMeasurementInput): BodyMeasurement {
    const rec: BodyMeasurement = {
      ...input,
      id: `bm_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      client_id: clientId,
      created: new Date().toISOString()
    };
    const all = readJson<BodyMeasurement[]>(DEMO_STORAGE_KEYS.MEASUREMENTS, []);
    writeJson(DEMO_STORAGE_KEYS.MEASUREMENTS, [rec, ...all]);
    markDemoDirty();
    return rec;
  },

  deleteMeasurement(id: string): boolean {
    const all = readJson<BodyMeasurement[]>(DEMO_STORAGE_KEYS.MEASUREMENTS, []);
    writeJson(DEMO_STORAGE_KEYS.MEASUREMENTS, all.filter((m) => m.id !== id));
    markDemoDirty();
    return true;
  },

  getPhotos(clientId: string): ProgressPhoto[] {
    initDemoStorage(false);
    return readJson<ProgressPhoto[]>(DEMO_STORAGE_KEYS.PHOTOS, [])
      .filter((p) => p.client_id === clientId)
      .toSorted((a, b) => b.date.localeCompare(a.date) || b.created.localeCompare(a.created));
  },

  uploadPhoto(
    clientId: string,
    payload: { date: string; angle: PhotoAngle; notes: string; dataUrl: string; contentType: string }
  ): ProgressPhoto {
    const photo: ProgressPhoto = {
      id: `photo_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      client_id: clientId,
      date: payload.date,
      angle: payload.angle,
      url: payload.dataUrl,
      content_type: payload.contentType,
      notes: payload.notes,
      created: new Date().toISOString()
    };
    const all = readJson<ProgressPhoto[]>(DEMO_STORAGE_KEYS.PHOTOS, []);
    writeJson(DEMO_STORAGE_KEYS.PHOTOS, [photo, ...all]);
    markDemoDirty();
    return photo;
  },

  deletePhoto(id: string): boolean {
    const all = readJson<ProgressPhoto[]>(DEMO_STORAGE_KEYS.PHOTOS, []);
    writeJson(DEMO_STORAGE_KEYS.PHOTOS, all.filter((p) => p.id !== id));
    markDemoDirty();
    return true;
  },

  combineDayWorkouts(clientId: string, payload: CombineDaysPayload): DayWorkout | null {
    initDemoStorage(false);
    const routines = readJson<DayRoutine[]>(DEMO_STORAGE_KEYS.ROUTINES, []);
    const allExercises = readJson<RoutineExercise[]>(DEMO_STORAGE_KEYS.ROUTINE_EXERCISES, []);
    const allSets = readJson<ExerciseSetResult[]>(DEMO_STORAGE_KEYS.SET_RESULTS, []);

    const sourceRoutine = routines.find((r) => r.client_id === clientId && r.date === payload.sourceDateStr);
    if (!sourceRoutine) return null;
    const existingTarget = routines.find((r) => r.client_id === clientId && r.date === payload.targetDateStr) ?? null;

    const targetRows = existingTarget
      ? allExercises.filter((re) => re.routine_id === existingTarget.id).toSorted((a, b) => a.sort_order - b.sort_order)
      : [];
    const sourceRows = allExercises
      .filter((re) => re.routine_id === sourceRoutine.id)
      .toSorted((a, b) => a.sort_order - b.sort_order);

    const selection = selectExercisesForCombine(
      targetRows,
      sourceRows,
      payload.keepTargetExerciseIds,
      payload.copySourceExerciseIds
    );
    const combinedList = [...selection.keptTarget, ...selection.copiedSource];
    if (combinedList.length === 0) return null;

    const targetRoutineId = existingTarget ? existingTarget.id : `routine_combined_${payload.targetDateStr}_${Date.now()}`;
    const routineName =
      payload.routineName.trim() || resolveCombinedTitle(existingTarget?.routine_name, sourceRoutine.routine_name);
    const muscleGroups = deriveCombinedMuscleGroups(
      combinedList.map((re) => (re.expandedExercise ?? EXERCISE_BY_ID.get(re.exercise_id))?.primary_muscle),
      [...(existingTarget ? existingTarget.muscle_groups : []), ...sourceRoutine.muscle_groups]
    );

    const updatedRoutines = upsertCombinedRoutineList(routines, existingTarget, {
      id: targetRoutineId,
      clientId,
      dateStr: payload.targetDateStr,
      routineName,
      muscleGroups
    });

    const removedSet = new Set(selection.removedTargetIds);
    const keptOrder = new Map(selection.keptTarget.map((re, idx) => [re.id, idx + 1]));
    const baseExercises = allExercises
      .filter((re) => !removedSet.has(re.id))
      .map((re) => ({ ...re, sort_order: keptOrder.get(re.id) ?? re.sort_order }));
    const clonedSource = selection.copiedSource.map((src, idx) =>
      cloneExerciseIntoRoutine(targetRoutineId, src, selection.keptTarget.length + idx + 1)
    );

    writeJson(DEMO_STORAGE_KEYS.ROUTINES, updatedRoutines);
    writeJson(DEMO_STORAGE_KEYS.ROUTINE_EXERCISES, [...baseExercises, ...clonedSource]);
    writeJson(DEMO_STORAGE_KEYS.SET_RESULTS, allSets.filter((s) => !removedSet.has(s.routine_exercise_id)));
    markDemoDirty();
    return this.getWorkoutForDay(clientId, payload.targetDateStr);
  },

  getSessionCheckin(clientId: string, dateStr: string): SessionCheckin | null {
    initDemoStorage(false);
    return (
      readJson<SessionCheckin[]>(DEMO_STORAGE_KEYS.CHECKINS, []).find(
        (c) => c.client_id === clientId && c.date === dateStr
      ) ?? null
    );
  },

  saveSessionCheckin(clientId: string, input: SessionCheckinInput): SessionCheckin {
    const record: SessionCheckin = {
      id: `chk_${clientId}_${input.date}`,
      client_id: clientId,
      ...input,
      updated_at: new Date().toISOString()
    };
    const filtered = readJson<SessionCheckin[]>(DEMO_STORAGE_KEYS.CHECKINS, []).filter(
      (c) => !(c.client_id === clientId && c.date === input.date)
    );
    writeJson(DEMO_STORAGE_KEYS.CHECKINS, [record, ...filtered]);
    markDemoDirty();
    return record;
  },

  getExerciseHistory(clientId: string, exerciseId: string): ExerciseHistoryResponse {
    initDemoStorage(false);
    const rows = collectClientLoggedSets(clientId).filter((r) => r.ex.exercise_id === exerciseId);
    const meta = EXERCISE_BY_ID.get(exerciseId);
    const summary = summarizeExerciseHistory(rows.map((r) => r.set));
    return {
      exercise_id: exerciseId,
      exercise_name: meta?.name ?? rows[0]?.ex.custom_name ?? exerciseId,
      primary_muscle: meta?.primary_muscle ?? '',
      ...summary
    };
  },

  getClientPrs(clientId: string): ExercisePrEntry[] {
    initDemoStorage(false);
    const rows = collectClientLoggedSets(clientId);
    const grouped = new Map<string, { name: string; primaryMuscle: string; sets: LoggedExerciseSet[] }>();
    for (const { ex, set } of rows) {
      const existing = grouped.get(ex.exercise_id);
      if (existing) {
        existing.sets.push(set);
      } else {
        const meta = EXERCISE_BY_ID.get(ex.exercise_id);
        grouped.set(ex.exercise_id, {
          name: meta?.name ?? ex.custom_name ?? ex.exercise_id,
          primaryMuscle: meta?.primary_muscle ?? '',
          sets: [set]
        });
      }
    }
    return Array.from(grouped.entries())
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
  },

  getClientAdherence(clientId: string): AdherenceSummary {
    initDemoStorage(false);
    const routines = readJson<DayRoutine[]>(DEMO_STORAGE_KEYS.ROUTINES, []);
    const exercises = readJson<RoutineExercise[]>(DEMO_STORAGE_KEYS.ROUTINE_EXERCISES, []);
    const sets = readJson<ExerciseSetResult[]>(DEMO_STORAGE_KEYS.SET_RESULTS, []);
    return computeAdherenceSummary(buildAdherencePoints(clientId, routines, exercises, sets), formatDateISO(new Date()));
  },

  getAllExercises(): Exercise[] {
    initDemoStorage(false);
    const custom = readJson<Exercise[]>(DEMO_STORAGE_KEYS.CUSTOM_EXERCISES, []);
    return [...custom, ...DEFAULT_EXERCISES];
  },

  createCustomExercise(input: CustomExerciseInput): Exercise {
    initDemoStorage(false);
    const exercise: Exercise = {
      id: `ex_custom_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name: input.name.trim(),
      primary_muscle: input.primary_muscle,
      muscle_groups: Array.from(new Set([input.primary_muscle, ...(input.muscle_groups ?? [])])),
      modality: input.modality,
      equipment: (input.equipment ?? '').trim(),
      description: (input.description ?? '').trim(),
      video_url: normalizeVideoUrl(input.video_url) || undefined,
      is_custom: true
    };
    const existing = readJson<Exercise[]>(DEMO_STORAGE_KEYS.CUSTOM_EXERCISES, []);
    writeJson(DEMO_STORAGE_KEYS.CUSTOM_EXERCISES, [exercise, ...existing]);
    markDemoDirty();
    return exercise;
  },

  deleteCustomExercise(id: string): boolean {
    const existing = readJson<Exercise[]>(DEMO_STORAGE_KEYS.CUSTOM_EXERCISES, []);
    writeJson(DEMO_STORAGE_KEYS.CUSTOM_EXERCISES, existing.filter((e) => e.id !== id));
    markDemoDirty();
    return true;
  },

  getTemplates(): ProgramTemplate[] {
    initDemoStorage(false);
    return readJson<ProgramTemplate[]>(DEMO_STORAGE_KEYS.TEMPLATES, []);
  },

  createTemplate(input: ProgramBlueprint & { description?: string }): ProgramTemplate {
    const tpl: ProgramTemplate = {
      id: `tpl_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name: input.name.trim(),
      description: (input.description ?? '').trim(),
      selectedDaysOfWeek: [...input.selectedDaysOfWeek],
      dayRoutinesConfig: input.dayRoutinesConfig,
      created: new Date().toISOString()
    };
    const all = readJson<ProgramTemplate[]>(DEMO_STORAGE_KEYS.TEMPLATES, []);
    writeJson(DEMO_STORAGE_KEYS.TEMPLATES, [tpl, ...all]);
    markDemoDirty();
    return tpl;
  },

  deleteTemplate(id: string): boolean {
    const all = readJson<ProgramTemplate[]>(DEMO_STORAGE_KEYS.TEMPLATES, []);
    writeJson(DEMO_STORAGE_KEYS.TEMPLATES, all.filter((tpl) => tpl.id !== id));
    markDemoDirty();
    return true;
  },

  getPlanBlueprint(planId: string): ProgramBlueprint | null {
    initDemoStorage(false);
    const plan = readJson<ClientPlan[]>(DEMO_STORAGE_KEYS.PLANS, []).find((p) => p.id === planId);
    if (!plan) return null;

    const routines = readJson<DayRoutine[]>(DEMO_STORAGE_KEYS.ROUTINES, [])
      .filter((r) => r.plan_id === planId)
      .toSorted((a, b) => b.date.localeCompare(a.date));

    const latestByDow = new Map<number, DayRoutine>();
    for (const r of routines) {
      if (!latestByDow.has(r.day_of_week)) latestByDow.set(r.day_of_week, r);
    }

    const allEx = readJson<RoutineExercise[]>(DEMO_STORAGE_KEYS.ROUTINE_EXERCISES, []);
    const selectedDaysOfWeek = Array.from(latestByDow.keys()).toSorted((a, b) => (a === 0 ? 7 : a) - (b === 0 ? 7 : b));
    const dayRoutinesConfig: Record<number, BlueprintDayConfig> = {};

    for (const dow of selectedDaysOfWeek) {
      const r = latestByDow.get(dow);
      if (!r) continue;
      const exList = allEx
        .filter((re) => re.routine_id === r.id)
        .toSorted((a, b) => a.sort_order - b.sort_order);
      dayRoutinesConfig[dow] = {
        routineName: r.routine_name,
        muscleGroups: [...r.muscle_groups],
        exercises: exList.map((re) => {
          const meta = re.expandedExercise ?? findExerciseMeta(re.exercise_id);
          return {
            exercise_id: re.exercise_id,
            name: re.custom_name || meta?.name || re.exercise_id,
            primary_muscle: meta?.primary_muscle,
            muscle_groups: meta?.muscle_groups ?? [],
            modality: meta?.modality,
            group_tag: re.group_tag,
            technique: re.technique,
            notes: re.notes,
            target_sets: re.target_sets,
            target_reps: re.target_reps,
            target_rir: re.target_rir,
            target_rest_sec: re.target_rest_sec,
            target_weight: re.target_weight,
            weight_unit: re.weight_unit
          };
        })
      };
    }

    return { name: plan.name, selectedDaysOfWeek, dayRoutinesConfig };
  },

  getShareLink(clientId: string): ShareLinkRecord | null {
    initDemoStorage(false);
    const map = readJson<Record<string, ShareLinkRecord>>(DEMO_STORAGE_KEYS.SHARE_LINKS, {});
    return map[clientId] ?? null;
  },

  createShareLink(clientId: string): ShareLinkRecord {
    const map = readJson<Record<string, ShareLinkRecord>>(DEMO_STORAGE_KEYS.SHARE_LINKS, {});
    const rec: ShareLinkRecord = {
      token: `preview_${clientId}_${Date.now().toString(36)}`,
      created: new Date().toISOString()
    };
    writeJson(DEMO_STORAGE_KEYS.SHARE_LINKS, { ...map, [clientId]: rec });
    markDemoDirty();
    return rec;
  },

  revokeShareLink(clientId: string): boolean {
    const map = readJson<Record<string, ShareLinkRecord>>(DEMO_STORAGE_KEYS.SHARE_LINKS, {});
    const next = { ...map };
    delete next[clientId];
    writeJson(DEMO_STORAGE_KEYS.SHARE_LINKS, next);
    markDemoDirty();
    return true;
  },

  getSharedClientData(token: string): SharedClientPayload | null {
    initDemoStorage(false);
    const map = readJson<Record<string, ShareLinkRecord>>(DEMO_STORAGE_KEYS.SHARE_LINKS, {});
    const match = Object.entries(map).find(([, rec]) => rec.token === token);
    if (!match) return null;
    const [clientId] = match;
    const client = this.getClients().find((c) => c.id === clientId);
    if (!client) return null;

    const todayStr = formatDateISO(new Date());
    const weekDates = getWeekDates(todayStr).map((d) => d.dateStr);
    const weekWorkouts = weekDates.map((date) => {
      const w = this.getWorkoutForDay(clientId, date);
      if (!w) return { date, routineName: null, muscleGroups: [], exercises: [] };
      return {
        date,
        routineName: w.routine.routine_name,
        muscleGroups: w.routine.muscle_groups,
        exercises: w.exercises.map((ex) => ({
          id: ex.id,
          exercise_id: ex.exercise_id,
          name: ex.custom_name || ex.expandedExercise?.name || ex.exercise_id,
          primary_muscle: ex.expandedExercise?.primary_muscle || '',
          target_sets: ex.target_sets,
          target_reps: ex.target_reps,
          target_rir: ex.target_rir,
          target_weight: ex.target_weight,
          weight_unit: ex.weight_unit,
          completed_sets: Object.values(ex.setResults ?? {}).filter((s) => s.completed).length,
          video_url: ex.expandedExercise?.video_url
        }))
      };
    });

    const measurements = this.getMeasurements(clientId).slice(0, 2).map((m) => ({ ...m, notes: '' }));
    const adherence = this.getClientAdherence(clientId);

    return {
      clientName: client.name,
      clientGoal: client.goal,
      trainerName: DEMO_TRAINER.name,
      weekDates,
      weekWorkouts,
      measurements,
      adherence: {
        window30d: adherence.window30d,
        currentWeekStreak: adherence.currentWeekStreak,
        lastTrainedDate: adherence.lastTrainedDate
      }
    };
  }
};

export type PendingSetSync = SetInputPayload;
