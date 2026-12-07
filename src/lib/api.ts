import { apiRequest, getAuthToken, isPreviewSession } from './auth';
import { previewStore } from './previewStore';
import { showToast } from './toastStore';
import {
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
import { DEFAULT_EXERCISES } from './exerciseCatalog';

const PENDING_SYNC_KEY = 'venefit_pending_set_syncs';

function parseRir(value: unknown, fallback = 2): number {
  if (value === '' || value === null || value === undefined) return fallback;
  const parsed = parseInt(String(value), 10);
  return Number.isNaN(parsed) ? fallback : parsed;
}

function normalizeSetPayload(input: SetInputPayload): ExerciseSetResult {
  const reps = input.completed_reps !== '' && input.completed_reps != null ? parseInt(String(input.completed_reps), 10) || 0 : 0;
  const weight = input.weight_used !== '' && input.weight_used != null ? parseFloat(String(input.weight_used)) || 0 : 0;
  return {
    id: `set_${Date.now()}_${input.set_number}`,
    routine_exercise_id: input.routine_exercise_id,
    date: input.date,
    set_number: input.set_number,
    set_type: input.set_type ?? 'normal',
    completed_reps: reps,
    weight_used: weight,
    weight_unit: input.weight_unit ?? 'kg',
    actual_rir: parseRir(input.actual_rir, 2),
    drop_details: input.drop_details ?? [],
    completed: input.completed === true
  };
}

export function filterExercisesCatalog(
  catalog: readonly Exercise[],
  muscles: readonly string[] = [],
  modality = '',
  searchQuery = '',
  includeSecondary = false
): Exercise[] {
  const q = searchQuery.trim().toLowerCase();
  const mod = modality.trim().toLowerCase();
  const targetMuscles = muscles.map((m) => m.trim().toLowerCase());

  return catalog.filter((e) => {
    if (q && ![e.name, e.primary_muscle, e.description, e.equipment].some((f) => f.toLowerCase().includes(q))) {
      return false;
    }
    if (mod && mod !== 'todos' && e.modality.toLowerCase() !== mod) return false;
    if (targetMuscles.length === 0) return true;

    const primary = e.primary_muscle.trim().toLowerCase();
    if (targetMuscles.includes(primary)) return true;
    if (!includeSecondary) return false;
    const secondary = e.muscle_groups.map((g) => g.toLowerCase());
    return targetMuscles.some((tg) => primary.includes(tg) || secondary.some((g) => g.includes(tg)));
  });
}

export async function getClients(): Promise<Client[]> {
  if (isPreviewSession()) return previewStore.getClients();
  try {
    return (await apiRequest<{ clients: Client[] }>('/api/clients')).clients;
  } catch (e) {
    console.error('[API:getClients]', e);
    return [];
  }
}

export async function createClient(input: ClientInput): Promise<Client> {
  if (isPreviewSession()) {
    const created = previewStore.createClient(input);
    showToast(`Cliente "${created.name}" agregado`, 'success');
    return created;
  }
  try {
    const { client } = await apiRequest<{ client: Client }>('/api/clients', {
      method: 'POST',
      body: JSON.stringify(input)
    });
    showToast(`Cliente "${client.name}" creado correctamente`, 'success');
    return client;
  } catch (e) {
    console.error('[API:createClient]', e);
    showToast('No se pudo guardar el cliente. Intenta de nuevo.', 'error');
    throw e;
  }
}

export async function updateClient(clientId: string, updates: Partial<Client>): Promise<Client | null> {
  if (isPreviewSession()) {
    const updated = previewStore.updateClient(clientId, updates);
    showToast('Datos del cliente actualizados', 'success');
    return updated;
  }
  try {
    const { client } = await apiRequest<{ client: Client }>(`/api/clients/${encodeURIComponent(clientId)}`, {
      method: 'PATCH',
      body: JSON.stringify(updates)
    });
    showToast('Datos del cliente actualizados', 'success');
    return client;
  } catch (e) {
    console.error('[API:updateClient]', e);
    showToast('Error al actualizar el cliente', 'error');
    return null;
  }
}

export async function deleteClient(clientId: string): Promise<boolean> {
  if (isPreviewSession()) {
    previewStore.deleteClient(clientId);
    showToast('Cliente eliminado', 'info');
    return true;
  }
  try {
    await apiRequest(`/api/clients/${encodeURIComponent(clientId)}`, { method: 'DELETE' });
    showToast('Cliente eliminado', 'info');
    return true;
  } catch (e) {
    console.error('[API:deleteClient]', e);
    showToast('Error al eliminar el cliente', 'error');
    return false;
  }
}

export async function getExercises(
  muscles: string[] = [],
  modality = '',
  searchQuery = '',
  includeSecondary = false
): Promise<Exercise[]> {
  if (isPreviewSession()) {
    return filterExercisesCatalog(DEFAULT_EXERCISES, muscles, modality, searchQuery, includeSecondary);
  }
  try {
    const params = new URLSearchParams();
    if (muscles.length > 0) params.set('muscles', muscles.join(','));
    if (modality && modality !== 'Todos') params.set('modality', modality);
    if (searchQuery.trim()) params.set('q', searchQuery.trim());
    if (includeSecondary) params.set('includeSecondary', 'true');
    const qs = params.toString();
    return (await apiRequest<{ exercises: Exercise[] }>(`/api/exercises${qs ? `?${qs}` : ''}`)).exercises;
  } catch {
    return filterExercisesCatalog(DEFAULT_EXERCISES, muscles, modality, searchQuery, includeSecondary);
  }
}

export async function getRoutineForDay(clientId: string, dateStr: string): Promise<DayWorkout | null> {
  if (isPreviewSession()) return previewStore.getWorkoutForDay(clientId, dateStr);
  try {
    const res = await apiRequest<{ data: DayWorkout | null }>(
      `/api/clients/${encodeURIComponent(clientId)}/routines?date=${encodeURIComponent(dateStr)}`
    );
    return res.data;
  } catch (e) {
    console.error('[API:getRoutineForDay]', e);
    return null;
  }
}

export async function getWeekRoutines(clientId: string, dateStrings: string[]): Promise<Record<string, DayWorkout | null>> {
  if (dateStrings.length === 0) return {};
  if (isPreviewSession()) {
    const week: Record<string, DayWorkout | null> = {};
    for (const d of dateStrings) week[d] = previewStore.getWorkoutForDay(clientId, d);
    return week;
  }
  try {
    const res = await apiRequest<{ week: Record<string, DayWorkout | null> }>(
      `/api/clients/${encodeURIComponent(clientId)}/routines?dates=${encodeURIComponent(dateStrings.join(','))}`
    );
    return res.week;
  } catch (e) {
    console.error('[API:getWeekRoutines]', e);
    return Object.fromEntries(dateStrings.map((d) => [d, null]));
  }
}

function getPendingSetSyncs(): SetInputPayload[] {
  try {
    const raw = localStorage.getItem(PENDING_SYNC_KEY);
    return raw ? (JSON.parse(raw) as SetInputPayload[]) : [];
  } catch {
    return [];
  }
}

function queuePendingSetSync(item: SetInputPayload): void {
  try {
    const next = getPendingSetSyncs().filter(
      (p) => !(p.routine_exercise_id === item.routine_exercise_id && p.date === item.date && p.set_number === item.set_number)
    );
    localStorage.setItem(PENDING_SYNC_KEY, JSON.stringify([...next, item]));
  } catch {
    // Ignore storage errors
  }
}

export async function syncPendingSets(): Promise<number> {
  if (isPreviewSession() || typeof window === 'undefined' || !navigator.onLine || !getAuthToken()) return 0;
  const pending = getPendingSetSyncs();
  if (pending.length === 0) return 0;

  const settled = await Promise.all(
    pending.map(async (item) => {
      try {
        await apiRequest('/api/sets', { method: 'PUT', body: JSON.stringify(normalizeSetPayload(item)) });
        return { ok: true as const, item };
      } catch {
        return { ok: false as const, item };
      }
    })
  );
  const synced = settled.filter((r) => r.ok).length;
  const remaining = settled.filter((r) => !r.ok).map((r) => r.item);
  try {
    localStorage.setItem(PENDING_SYNC_KEY, JSON.stringify(remaining));
  } catch {
    // Ignore storage errors
  }
  if (synced > 0) showToast(`${synced} serie${synced > 1 ? 's sincronizadas' : ' sincronizada'}`, 'success');
  return synced;
}

if (typeof window !== 'undefined') {
  window.addEventListener('online', () => {
    void syncPendingSets();
  });
}

export async function saveSetResult(input: SetInputPayload): Promise<ExerciseSetResult> {
  const normalized = normalizeSetPayload(input);
  if (isPreviewSession()) return previewStore.saveSet(normalized);

  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    queuePendingSetSync(input);
    showToast('Guardado sin conexión. Se sincronizará al volver a conectarte.', 'info');
    return normalized;
  }

  try {
    return (await apiRequest<{ set: ExerciseSetResult }>('/api/sets', { method: 'PUT', body: JSON.stringify(normalized) })).set;
  } catch (e) {
    console.error('[API:saveSetResult]', e);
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
  if (isPreviewSession()) {
    const { plan, replicatedDays } = previewStore.createAndReplicatePlan(args);
    showToast(`Plan "${args.planName}" creado y replicado en ${replicatedDays} días.`, 'success');
    return plan;
  }
  try {
    const { plan, replicatedDays } = await apiRequest<{ plan: ClientPlan; replicatedDays: number }>('/api/plans/replicate', {
      method: 'POST',
      body: JSON.stringify(args)
    });
    showToast(`Plan "${args.planName}" creado y replicado en ${replicatedDays} días.`, 'success');
    return plan;
  } catch (e) {
    console.error('[API:createAndReplicatePlan]', e);
    showToast('Error al crear y replicar el plan de entrenamiento', 'error');
    throw e;
  }
}

export async function getClientPlans(clientId: string): Promise<ClientPlan[]> {
  if (isPreviewSession()) return previewStore.getClientPlans(clientId);
  try {
    return (await apiRequest<{ plans: ClientPlan[] }>(`/api/clients/${encodeURIComponent(clientId)}/plans`)).plans;
  } catch (e) {
    console.error('[API:getClientPlans]', e);
    return [];
  }
}

export async function updateExerciseSortOrder(routineId: string, exercises: RoutineExercise[]): Promise<boolean> {
  if (isPreviewSession()) return previewStore.reorderExercises(exercises);
  try {
    await apiRequest(`/api/routines/${encodeURIComponent(routineId)}/reorder`, {
      method: 'PUT',
      body: JSON.stringify({ exerciseIds: exercises.map((e) => e.id) })
    });
    return true;
  } catch (e) {
    console.error('[API:updateExerciseSortOrder]', e);
    return false;
  }
}

export async function renameRoutine(routineId: string, routineName: string): Promise<boolean> {
  const clean = routineName.trim();
  if (!clean) return false;
  if (isPreviewSession()) {
    previewStore.renameRoutine(routineId, clean);
    showToast('Nombre de sesión actualizado', 'success');
    return true;
  }
  try {
    await apiRequest(`/api/routines/${encodeURIComponent(routineId)}`, {
      method: 'PATCH',
      body: JSON.stringify({ routine_name: clean })
    });
    showToast('Nombre de sesión actualizado', 'success');
    return true;
  } catch (e) {
    console.error('[API:renameRoutine]', e);
    showToast('No se pudo actualizar el nombre', 'error');
    return false;
  }
}

export async function createAdHocDayRoutine(clientId: string, dateStr: string, routineName = 'Sesión Libre'): Promise<DayRoutine | null> {
  if (isPreviewSession()) return previewStore.createAdHocRoutine(clientId, dateStr, routineName);
  try {
    return (
      await apiRequest<{ routine: DayRoutine }>('/api/routines/adhoc', {
        method: 'POST',
        body: JSON.stringify({ clientId, dateStr, routineName })
      })
    ).routine;
  } catch (e) {
    console.error('[API:createAdHocDayRoutine]', e);
    showToast('Error al iniciar la sesión de hoy', 'error');
    return null;
  }
}

export async function updateRoutineExercise(
  reId: string,
  updates: Partial<RoutineExercise>,
  options?: { silent?: boolean }
): Promise<boolean> {
  if (isPreviewSession()) {
    previewStore.updateRoutineExercise(reId, updates);
    if (!options?.silent) showToast('Parámetros del ejercicio actualizados', 'success');
    return true;
  }
  try {
    await apiRequest(`/api/routine-exercises/${encodeURIComponent(reId)}`, {
      method: 'PATCH',
      body: JSON.stringify(updates)
    });
    if (!options?.silent) showToast('Parámetros guardados', 'success');
    return true;
  } catch (e) {
    console.error('[API:updateRoutineExercise]', e);
    showToast('Error al actualizar parámetros', 'error');
    return false;
  }
}

export async function addExerciseToRoutine(
  routineId: string,
  exerciseId: string,
  params?: Partial<RoutineExercise>
): Promise<RoutineExercise | null> {
  if (isPreviewSession()) {
    const added = previewStore.addExerciseToRoutine(routineId, exerciseId, params);
    showToast('Ejercicio agregado a la rutina', 'success');
    return added;
  }
  try {
    const { exercise } = await apiRequest<{ exercise: RoutineExercise }>(
      `/api/routines/${encodeURIComponent(routineId)}/exercises`,
      { method: 'POST', body: JSON.stringify({ exerciseId, ...params }) }
    );
    showToast('Ejercicio agregado a la rutina', 'success');
    return exercise;
  } catch (e) {
    console.error('[API:addExerciseToRoutine]', e);
    showToast('Error al agregar el ejercicio a la rutina', 'error');
    return null;
  }
}

export async function deleteRoutineExercise(reId: string): Promise<boolean> {
  if (isPreviewSession()) {
    previewStore.deleteRoutineExercise(reId);
    showToast('Ejercicio eliminado de la rutina', 'success');
    return true;
  }
  try {
    await apiRequest(`/api/routine-exercises/${encodeURIComponent(reId)}`, { method: 'DELETE' });
    showToast('Ejercicio eliminado de la rutina', 'success');
    return true;
  } catch (e) {
    console.error('[API:deleteRoutineExercise]', e);
    showToast('Error al eliminar el ejercicio', 'error');
    return false;
  }
}

export async function deletePlan(planId: string): Promise<boolean> {
  if (isPreviewSession()) {
    previewStore.deletePlan(planId);
    showToast('Plan de entrenamiento eliminado', 'info');
    return true;
  }
  try {
    await apiRequest(`/api/plans/${encodeURIComponent(planId)}`, { method: 'DELETE' });
    showToast('Plan de entrenamiento eliminado', 'info');
    return true;
  } catch (e) {
    console.error('[API:deletePlan]', e);
    showToast('Error al eliminar el plan', 'error');
    return false;
  }
}

export async function toggleArchivePlan(planId: string, shouldArchive: boolean): Promise<boolean> {
  if (isPreviewSession()) {
    previewStore.toggleArchivePlan(planId, shouldArchive);
    showToast(shouldArchive ? 'Plan archivado' : 'Plan reactivado', 'success');
    return true;
  }
  try {
    await apiRequest(`/api/plans/${encodeURIComponent(planId)}`, {
      method: 'PATCH',
      body: JSON.stringify({ shouldArchive })
    });
    showToast(shouldArchive ? 'Plan archivado' : 'Plan reactivado', 'success');
    return true;
  } catch (e) {
    console.error('[API:toggleArchivePlan]', e);
    showToast('Error al actualizar estado del plan', 'error');
    return false;
  }
}
