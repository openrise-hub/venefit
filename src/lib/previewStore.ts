import {
  Client,
  ClientInput,
  ClientPlan,
  DayRoutine,
  DayRoutineConfig,
  DayWorkout,
  ExerciseSetResult,
  PreviousSetSnapshot,
  RoutineExercise,
  SetInputPayload
} from '../types';
import { DEFAULT_EXERCISES } from './exerciseCatalog';
import { DEMO_STORAGE_KEYS, initDemoStorage } from './demoData';
import { generateReplicatedDates } from './utils';

const EXERCISE_BY_ID = new Map(DEFAULT_EXERCISES.map((e) => [e.id, e]));

function readStore<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeStore<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore quota errors
  }
}

export const previewStore = {
  getClients(): Client[] {
    initDemoStorage(false);
    return readStore<Client[]>(DEMO_STORAGE_KEYS.CLIENTS, []);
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
    writeStore(DEMO_STORAGE_KEYS.CLIENTS, [client, ...this.getClients()]);
    return client;
  },

  updateClient(clientId: string, updates: Partial<Client>): Client | null {
    let updated: Client | null = null;
    const next = this.getClients().map((c) => {
      if (c.id !== clientId) return c;
      updated = { ...c, ...updates, updated: new Date().toISOString() };
      return updated;
    });
    writeStore(DEMO_STORAGE_KEYS.CLIENTS, next);
    return updated;
  },

  deleteClient(clientId: string): boolean {
    writeStore(DEMO_STORAGE_KEYS.CLIENTS, this.getClients().filter((c) => c.id !== clientId));
    return true;
  },

  getClientPlans(clientId: string): ClientPlan[] {
    initDemoStorage(false);
    return readStore<ClientPlan[]>(DEMO_STORAGE_KEYS.PLANS, []).filter((p) => p.client_id === clientId);
  },

  getWorkoutForDay(clientId: string, dateStr: string): DayWorkout | null {
    initDemoStorage(false);
    const allRoutines = readStore<DayRoutine[]>(DEMO_STORAGE_KEYS.ROUTINES, []);
    const routine = allRoutines.find((r) => r.client_id === clientId && r.date === dateStr);
    if (!routine) return null;

    const allRoutineExercises = readStore<RoutineExercise[]>(DEMO_STORAGE_KEYS.ROUTINE_EXERCISES, []);
    const exercises = allRoutineExercises
      .filter((re) => re.routine_id === routine.id)
      .toSorted((a, b) => a.sort_order - b.sort_order);

    const allSets = readStore<ExerciseSetResult[]>(DEMO_STORAGE_KEYS.SET_RESULTS, []);
    const setsByEx = new Map<string, Record<number, ExerciseSetResult>>();
    for (const sr of allSets) {
      if (sr.date !== dateStr) continue;
      const bucket = setsByEx.get(sr.routine_exercise_id) ?? {};
      bucket[sr.set_number] = sr;
      setsByEx.set(sr.routine_exercise_id, bucket);
    }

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
        priorByEx.set(exId, {
          date: sr.date,
          sets: {
            [sr.set_number]: {
              date: sr.date,
              set_number: sr.set_number,
              completed_reps: sr.completed_reps,
              weight_used: sr.weight_used,
              weight_unit: sr.weight_unit,
              actual_rir: sr.actual_rir
            }
          }
        });
      } else if (sr.date === entry.date) {
        entry.sets[sr.set_number] = {
          date: sr.date,
          set_number: sr.set_number,
          completed_reps: sr.completed_reps,
          weight_used: sr.weight_used,
          weight_unit: sr.weight_unit,
          actual_rir: sr.actual_rir
        };
      }
    }

    return {
      routine,
      exercises: exercises.map((re) => ({
        ...re,
        expandedExercise: re.expandedExercise ?? EXERCISE_BY_ID.get(re.exercise_id),
        setResults: setsByEx.get(re.id) ?? {},
        previousSets: priorByEx.get(re.exercise_id)?.sets ?? {}
      }))
    };
  },

  saveSet(result: ExerciseSetResult): ExerciseSetResult {
    const filtered = readStore<ExerciseSetResult[]>(DEMO_STORAGE_KEYS.SET_RESULTS, []).filter(
      (s) => !(s.routine_exercise_id === result.routine_exercise_id && s.date === result.date && s.set_number === result.set_number)
    );
    writeStore(DEMO_STORAGE_KEYS.SET_RESULTS, [...filtered, result]);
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
    const dates = generateReplicatedDates(args.startDateStr, args.endDateStr, args.selectedDaysOfWeek);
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
        newExercises.push({
          id: `re_${rId}_${idx}`,
          routine_id: rId,
          exercise_id: ex.exercise_id,
          sort_order: idx + 1,
          group_tag: ex.group_tag,
          technique: ex.technique,
          notes: ex.notes,
          target_sets: Number(ex.target_sets) || 3,
          target_reps: String(ex.target_reps || '10-12'),
          target_rir: Number(ex.target_rir ?? 2),
          target_rest_sec: Number(ex.target_rest_sec) || 90,
          target_weight: Number(ex.target_weight) || 0,
          weight_unit: ex.weight_unit,
          expandedExercise: EXERCISE_BY_ID.get(ex.exercise_id)
        });
      });
    }

    writeStore(DEMO_STORAGE_KEYS.PLANS, [plan, ...readStore<ClientPlan[]>(DEMO_STORAGE_KEYS.PLANS, [])]);
    writeStore(DEMO_STORAGE_KEYS.ROUTINES, [...newRoutines, ...readStore<DayRoutine[]>(DEMO_STORAGE_KEYS.ROUTINES, [])]);
    writeStore(DEMO_STORAGE_KEYS.ROUTINE_EXERCISES, [...newExercises, ...readStore<RoutineExercise[]>(DEMO_STORAGE_KEYS.ROUTINE_EXERCISES, [])]);
    return { plan, replicatedDays: dates.length };
  },

  reorderExercises(exercises: RoutineExercise[]): boolean {
    const orderById = new Map(exercises.map((e, idx) => [e.id, idx + 1]));
    const next = readStore<RoutineExercise[]>(DEMO_STORAGE_KEYS.ROUTINE_EXERCISES, []).map((re) => {
      const order = orderById.get(re.id);
      return order !== undefined ? { ...re, sort_order: order } : re;
    });
    writeStore(DEMO_STORAGE_KEYS.ROUTINE_EXERCISES, next);
    return true;
  },

  renameRoutine(routineId: string, routineName: string): boolean {
    const next = readStore<DayRoutine[]>(DEMO_STORAGE_KEYS.ROUTINES, []).map((r) =>
      r.id === routineId ? { ...r, routine_name: routineName } : r
    );
    writeStore(DEMO_STORAGE_KEYS.ROUTINES, next);
    return true;
  },

  createAdHocRoutine(clientId: string, dateStr: string, routineName: string): DayRoutine {
    const routines = readStore<DayRoutine[]>(DEMO_STORAGE_KEYS.ROUTINES, []);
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
    writeStore(DEMO_STORAGE_KEYS.ROUTINES, [routine, ...routines]);
    return routine;
  },

  updateRoutineExercise(reId: string, updates: Partial<RoutineExercise>): boolean {
    const next = readStore<RoutineExercise[]>(DEMO_STORAGE_KEYS.ROUTINE_EXERCISES, []).map((re) =>
      re.id === reId
        ? { ...re, ...updates, custom_name: updates.custom_name !== undefined ? updates.custom_name.trim() || undefined : re.custom_name }
        : re
    );
    writeStore(DEMO_STORAGE_KEYS.ROUTINE_EXERCISES, next);
    return true;
  },

  addExerciseToRoutine(routineId: string, exerciseId: string, params?: Partial<RoutineExercise>): RoutineExercise {
    const all = readStore<RoutineExercise[]>(DEMO_STORAGE_KEYS.ROUTINE_EXERCISES, []);
    const count = all.filter((re) => re.routine_id === routineId).length;
    const item: RoutineExercise = {
      id: `re_${routineId}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      routine_id: routineId,
      exercise_id: exerciseId,
      custom_name: params?.custom_name || undefined,
      sort_order: count + 1,
      group_tag: params?.group_tag ?? '',
      technique: params?.technique ?? 'straight',
      notes: params?.notes ?? '',
      target_sets: params?.target_sets ?? 3,
      target_reps: params?.target_reps ?? '10-12',
      target_rir: params?.target_rir ?? 2,
      target_rest_sec: params?.target_rest_sec ?? 90,
      target_weight: params?.target_weight ?? 0,
      weight_unit: params?.weight_unit ?? 'kg',
      expandedExercise: EXERCISE_BY_ID.get(exerciseId),
      setResults: {}
    };
    writeStore(DEMO_STORAGE_KEYS.ROUTINE_EXERCISES, [...all, item]);
    return item;
  },

  deleteRoutineExercise(reId: string): boolean {
    writeStore(DEMO_STORAGE_KEYS.ROUTINE_EXERCISES, readStore<RoutineExercise[]>(DEMO_STORAGE_KEYS.ROUTINE_EXERCISES, []).filter((re) => re.id !== reId));
    writeStore(DEMO_STORAGE_KEYS.SET_RESULTS, readStore<ExerciseSetResult[]>(DEMO_STORAGE_KEYS.SET_RESULTS, []).filter((s) => s.routine_exercise_id !== reId));
    return true;
  },

  deletePlan(planId: string): boolean {
    writeStore(DEMO_STORAGE_KEYS.PLANS, readStore<ClientPlan[]>(DEMO_STORAGE_KEYS.PLANS, []).filter((p) => p.id !== planId));
    const routines = readStore<DayRoutine[]>(DEMO_STORAGE_KEYS.ROUTINES, []);
    const droppedRoutines = new Set(routines.filter((r) => r.plan_id === planId).map((r) => r.id));
    writeStore(DEMO_STORAGE_KEYS.ROUTINES, routines.filter((r) => !droppedRoutines.has(r.id)));

    const exercises = readStore<RoutineExercise[]>(DEMO_STORAGE_KEYS.ROUTINE_EXERCISES, []);
    const droppedEx = new Set(exercises.filter((re) => droppedRoutines.has(re.routine_id)).map((re) => re.id));
    writeStore(DEMO_STORAGE_KEYS.ROUTINE_EXERCISES, exercises.filter((re) => !droppedEx.has(re.id)));
    writeStore(DEMO_STORAGE_KEYS.SET_RESULTS, readStore<ExerciseSetResult[]>(DEMO_STORAGE_KEYS.SET_RESULTS, []).filter((s) => !droppedEx.has(s.routine_exercise_id)));
    return true;
  },

  toggleArchivePlan(planId: string, shouldArchive: boolean): boolean {
    const next = readStore<ClientPlan[]>(DEMO_STORAGE_KEYS.PLANS, []).map((p) => {
      if (p.id !== planId) return p;
      const base = (p.notes || '').replace('[ARCHIVADO]', '').trim();
      return { ...p, notes: shouldArchive ? `[ARCHIVADO] ${base}`.trim() : base };
    });
    writeStore(DEMO_STORAGE_KEYS.PLANS, next);
    return true;
  }
};

export type PendingSetSync = SetInputPayload;
