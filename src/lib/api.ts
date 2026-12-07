import { filterExercises, normalizeSetFields } from '../../shared/domain';
import { apiRequest, getAuthSession, isPreviewSession } from './auth';
import { DEFAULT_EXERCISES } from './exerciseCatalog';
import { previewStore } from './previewStore';
import { readJson, writeJson } from './storage';
import { showToast, type ToastType } from './toastStore';
import type {
  Client,
  ClientInput,
  ClientPlan,
  DayRoutine,
  DayRoutineConfig,
  DayWorkout,
  Exercise,
  ExerciseSetResult,
  RoutineExercise,
  SetInputPayload
} from '../types';

const PENDING_SYNC_KEY = 'venefit_pending_set_syncs';

interface ActionOptions<T> {
  tag: string;
  preview: () => T;
  cloud: () => Promise<T>;
  successToast?: string | ((result: T) => string | null);
  successType?: ToastType;
  errorToast?: string;
  fallback?: T;
}

async function runApiAction<T>(opts: ActionOptions<T>): Promise<T> {
  const notifySuccess = (result: T) => {
    const msg = typeof opts.successToast === 'function' ? opts.successToast(result) : opts.successToast;
    if (msg) showToast(msg, opts.successType ?? 'success');
  };

  if (isPreviewSession()) {
    const result = opts.preview();
    notifySuccess(result);
    return result;
  }

  try {
    const result = await opts.cloud();
    notifySuccess(result);
    return result;
  } catch (error) {
    console.error(`[API:${opts.tag}]`, error);
    if (opts.errorToast) showToast(opts.errorToast, 'error');
    if ('fallback' in opts) return opts.fallback as T;
    throw error;
  }
}

export function filterExercisesCatalog(
  catalog: readonly Exercise[],
  muscles: readonly string[] = [],
  modality = '',
  searchQuery = '',
  includeSecondary = false
): Exercise[] {
  return filterExercises(catalog, { muscles, modality, searchQuery, includeSecondary });
}

export const getClients = (): Promise<Client[]> =>
  runApiAction({
    tag: 'getClients',
    preview: () => previewStore.getClients(),
    cloud: async () => (await apiRequest<{ clients: Client[] }>('/api/clients')).clients,
    fallback: []
  });

export const createClient = (input: ClientInput): Promise<Client> =>
  runApiAction({
    tag: 'createClient',
    preview: () => previewStore.createClient(input),
    cloud: async () =>
      (await apiRequest<{ client: Client }>('/api/clients', { method: 'POST', body: JSON.stringify(input) })).client,
    successToast: (c) => `Cliente "${c.name}" guardado correctamente`,
    errorToast: 'No se pudo guardar el cliente. Intenta de nuevo.'
  });

export const updateClient = (clientId: string, updates: Partial<Client>): Promise<Client | null> =>
  runApiAction({
    tag: 'updateClient',
    preview: () => previewStore.updateClient(clientId, updates),
    cloud: async () =>
      (
        await apiRequest<{ client: Client }>(`/api/clients/${encodeURIComponent(clientId)}`, {
          method: 'PATCH',
          body: JSON.stringify(updates)
        })
      ).client,
    successToast: 'Datos del cliente actualizados',
    errorToast: 'Error al actualizar el cliente',
    fallback: null
  });

export const deleteClient = (clientId: string): Promise<boolean> =>
  runApiAction({
    tag: 'deleteClient',
    preview: () => previewStore.deleteClient(clientId),
    cloud: async () => {
      await apiRequest(`/api/clients/${encodeURIComponent(clientId)}`, { method: 'DELETE' });
      return true;
    },
    successToast: 'Cliente eliminado',
    successType: 'info',
    errorToast: 'Error al eliminar el cliente',
    fallback: false
  });

export function getExercises(
  muscles: string[] = [],
  modality = '',
  searchQuery = '',
  includeSecondary = false
): Promise<Exercise[]> {
  const localFiltered = () =>
    filterExercises(DEFAULT_EXERCISES, { muscles, modality, searchQuery, includeSecondary });

  return runApiAction({
    tag: 'getExercises',
    preview: localFiltered,
    cloud: async () => {
      const params = new URLSearchParams();
      if (muscles.length > 0) params.set('muscles', muscles.join(','));
      if (modality && modality !== 'Todos') params.set('modality', modality);
      if (searchQuery.trim()) params.set('q', searchQuery.trim());
      if (includeSecondary) params.set('includeSecondary', 'true');
      const qs = params.toString();
      return (await apiRequest<{ exercises: Exercise[] }>(`/api/exercises${qs ? `?${qs}` : ''}`)).exercises;
    },
    fallback: localFiltered()
  });
}

export const getRoutineForDay = (clientId: string, dateStr: string): Promise<DayWorkout | null> =>
  runApiAction({
    tag: 'getRoutineForDay',
    preview: () => previewStore.getWorkoutForDay(clientId, dateStr),
    cloud: async () =>
      (
        await apiRequest<{ data: DayWorkout | null }>(
          `/api/clients/${encodeURIComponent(clientId)}/routines?date=${encodeURIComponent(dateStr)}`
        )
      ).data,
    fallback: null
  });

export async function getWeekRoutines(
  clientId: string,
  dateStrings: string[]
): Promise<Record<string, DayWorkout | null>> {
  if (dateStrings.length === 0) return {};
  return await runApiAction({
    tag: 'getWeekRoutines',
    preview: () => Object.fromEntries(dateStrings.map((d) => [d, previewStore.getWorkoutForDay(clientId, d)])),
    cloud: async () =>
      (
        await apiRequest<{ week: Record<string, DayWorkout | null> }>(
          `/api/clients/${encodeURIComponent(clientId)}/routines?dates=${encodeURIComponent(dateStrings.join(','))}`
        )
      ).week,
    fallback: Object.fromEntries(dateStrings.map((d) => [d, null]))
  });
}

function toSetResult(input: SetInputPayload): ExerciseSetResult {
  return {
    id: `set_${Date.now()}_${input.set_number}`,
    ...normalizeSetFields(input)
  };
}

function queuePendingSetSync(item: SetInputPayload): void {
  const next = readJson<SetInputPayload[]>(PENDING_SYNC_KEY, []).filter(
    (p) => !(p.routine_exercise_id === item.routine_exercise_id && p.date === item.date && p.set_number === item.set_number)
  );
  writeJson(PENDING_SYNC_KEY, [...next, item]);
}

export async function syncPendingSets(): Promise<number> {
  if (getAuthSession().kind !== 'cloud' || typeof window === 'undefined' || !navigator.onLine) return 0;
  const pending = readJson<SetInputPayload[]>(PENDING_SYNC_KEY, []);
  if (pending.length === 0) return 0;

  const settled = await Promise.all(
    pending.map(async (item) => {
      try {
        await apiRequest('/api/sets', { method: 'PUT', body: JSON.stringify(toSetResult(item)) });
        return { ok: true as const, item };
      } catch {
        return { ok: false as const, item };
      }
    })
  );
  const synced = settled.filter((r) => r.ok).length;
  writeJson(PENDING_SYNC_KEY, settled.filter((r) => !r.ok).map((r) => r.item));
  if (synced > 0) showToast(`${synced} serie${synced > 1 ? 's sincronizadas' : ' sincronizada'}`, 'success');
  return synced;
}

if (typeof window !== 'undefined') {
  window.addEventListener('online', () => {
    void syncPendingSets();
  });
}

export async function saveSetResult(input: SetInputPayload): Promise<ExerciseSetResult> {
  const normalized = toSetResult(input);
  if (isPreviewSession()) return previewStore.saveSet(normalized);

  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    queuePendingSetSync(input);
    showToast('Guardado sin conexión. Se sincronizará al volver a conectarte.', 'info');
    return normalized;
  }

  try {
    return (await apiRequest<{ set: ExerciseSetResult }>('/api/sets', { method: 'PUT', body: JSON.stringify(normalized) })).set;
  } catch (error) {
    console.error('[API:saveSetResult]', error);
    queuePendingSetSync(input);
    showToast('Guardado sin conexión. Se sincronizará al volver a conectarte.', 'info');
    return normalized;
  }
}

export async function createAndReplicatePlan(args: {
  clientId: string;
  planName: string;
  startDateStr: string;
  endDateStr: string;
  selectedDaysOfWeek: number[];
  dayRoutinesConfig: Record<number, DayRoutineConfig>;
}): Promise<ClientPlan> {
  const res = await runApiAction({
    tag: 'createAndReplicatePlan',
    preview: () => previewStore.createAndReplicatePlan(args),
    cloud: () =>
      apiRequest<{ plan: ClientPlan; replicatedDays: number }>('/api/plans/replicate', {
        method: 'POST',
        body: JSON.stringify(args)
      }),
    successToast: ({ replicatedDays }) => `Plan "${args.planName}" creado y replicado en ${replicatedDays} días.`,
    errorToast: 'Error al crear y replicar el plan de entrenamiento'
  });
  return res.plan;
}

export const getClientPlans = (clientId: string): Promise<ClientPlan[]> =>
  runApiAction({
    tag: 'getClientPlans',
    preview: () => previewStore.getClientPlans(clientId),
    cloud: async () =>
      (await apiRequest<{ plans: ClientPlan[] }>(`/api/clients/${encodeURIComponent(clientId)}/plans`)).plans,
    fallback: []
  });

export const updateExerciseSortOrder = (routineId: string, exercises: RoutineExercise[]): Promise<boolean> =>
  runApiAction({
    tag: 'updateExerciseSortOrder',
    preview: () => previewStore.reorderExercises(exercises),
    cloud: async () => {
      await apiRequest(`/api/routines/${encodeURIComponent(routineId)}/reorder`, {
        method: 'PUT',
        body: JSON.stringify({ exerciseIds: exercises.map((e) => e.id) })
      });
      return true;
    },
    fallback: false
  });

export async function renameRoutine(routineId: string, routineName: string): Promise<boolean> {
  const clean = routineName.trim();
  if (!clean) return false;
  return await runApiAction({
    tag: 'renameRoutine',
    preview: () => previewStore.renameRoutine(routineId, clean),
    cloud: async () => {
      await apiRequest(`/api/routines/${encodeURIComponent(routineId)}`, {
        method: 'PATCH',
        body: JSON.stringify({ routine_name: clean })
      });
      return true;
    },
    successToast: 'Nombre de sesión actualizado',
    errorToast: 'No se pudo actualizar el nombre',
    fallback: false
  });
}

export const createAdHocDayRoutine = (
  clientId: string,
  dateStr: string,
  routineName = 'Sesión Libre'
): Promise<DayRoutine | null> =>
  runApiAction({
    tag: 'createAdHocDayRoutine',
    preview: () => previewStore.createAdHocRoutine(clientId, dateStr, routineName),
    cloud: async () =>
      (
        await apiRequest<{ routine: DayRoutine }>('/api/routines/adhoc', {
          method: 'POST',
          body: JSON.stringify({ clientId, dateStr, routineName })
        })
      ).routine,
    errorToast: 'Error al iniciar la sesión de hoy',
    fallback: null
  });

export const updateRoutineExercise = (
  reId: string,
  updates: Partial<RoutineExercise>,
  options?: { silent?: boolean }
): Promise<boolean> =>
  runApiAction({
    tag: 'updateRoutineExercise',
    preview: () => previewStore.updateRoutineExercise(reId, updates),
    cloud: async () => {
      await apiRequest(`/api/routine-exercises/${encodeURIComponent(reId)}`, {
        method: 'PATCH',
        body: JSON.stringify(updates)
      });
      return true;
    },
    successToast: options?.silent ? undefined : 'Parámetros guardados',
    errorToast: 'Error al actualizar parámetros',
    fallback: false
  });

export const addExerciseToRoutine = (
  routineId: string,
  exerciseId: string,
  params?: Partial<RoutineExercise>
): Promise<RoutineExercise | null> =>
  runApiAction({
    tag: 'addExerciseToRoutine',
    preview: () => previewStore.addExerciseToRoutine(routineId, exerciseId, params),
    cloud: async () =>
      (
        await apiRequest<{ exercise: RoutineExercise }>(
          `/api/routines/${encodeURIComponent(routineId)}/exercises`,
          { method: 'POST', body: JSON.stringify({ exerciseId, ...params }) }
        )
      ).exercise,
    successToast: 'Ejercicio agregado a la rutina',
    errorToast: 'Error al agregar el ejercicio a la rutina',
    fallback: null
  });

export const deleteRoutineExercise = (reId: string): Promise<boolean> =>
  runApiAction({
    tag: 'deleteRoutineExercise',
    preview: () => previewStore.deleteRoutineExercise(reId),
    cloud: async () => {
      await apiRequest(`/api/routine-exercises/${encodeURIComponent(reId)}`, { method: 'DELETE' });
      return true;
    },
    successToast: 'Ejercicio eliminado de la rutina',
    errorToast: 'Error al eliminar el ejercicio',
    fallback: false
  });

export const deletePlan = (planId: string): Promise<boolean> =>
  runApiAction({
    tag: 'deletePlan',
    preview: () => previewStore.deletePlan(planId),
    cloud: async () => {
      await apiRequest(`/api/plans/${encodeURIComponent(planId)}`, { method: 'DELETE' });
      return true;
    },
    successToast: 'Plan de entrenamiento eliminado',
    successType: 'info',
    errorToast: 'Error al eliminar el plan',
    fallback: false
  });

export const toggleArchivePlan = (planId: string, shouldArchive: boolean): Promise<boolean> =>
  runApiAction({
    tag: 'toggleArchivePlan',
    preview: () => previewStore.toggleArchivePlan(planId, shouldArchive),
    cloud: async () => {
      await apiRequest(`/api/plans/${encodeURIComponent(planId)}`, {
        method: 'PATCH',
        body: JSON.stringify({ shouldArchive })
      });
      return true;
    },
    successToast: shouldArchive ? 'Plan archivado' : 'Plan reactivado',
    errorToast: 'Error al actualizar estado del plan',
    fallback: false
  });
