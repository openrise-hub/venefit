import { apiRequest, getAuthToken, isDevSession } from './pocketbase';
import { generateReplicatedDates } from './utils';
import { showToast } from './toastStore';
import {
  Client,
  Exercise,
  RoutineExercise,
  ExerciseSetResult,
  ClientPlan,
  DayRoutine,
  DayRoutineConfig
} from '../types';
import { DEFAULT_EXERCISES } from './exerciseCatalog';
import { DEMO_STORAGE_KEYS, initDemoStorage } from './demoData';

function parseRirValue(value: unknown, fallback: number = 2): number {
  if (value === '' || value === null || value === undefined) return fallback;
  const parsed = parseInt(String(value), 10);
  return Number.isNaN(parsed) ? fallback : parsed;
}

function extractCustomName(customName?: string, notes?: string): { customName?: string; cleanNotes: string } {
  let resolvedName = customName?.trim() || undefined;
  let cleanNotes = notes || '';
  if (!resolvedName && cleanNotes) {
    const match = cleanNotes.match(/\[NOMBRE:\s*([^\]]+)\]/i);
    if (match) resolvedName = match[1].trim();
  }
  cleanNotes = cleanNotes.replace(/\[NOMBRE:\s*[^\]]+\]/gi, '').trim();
  return { customName: resolvedName, cleanNotes };
}

function getLocalMock<T>(key: string, defaultVal: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : defaultVal;
  } catch {
    return defaultVal;
  }
}

function setLocalMock<T>(key: string, val: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(val));
  } catch {
    // Ignore storage quota errors
  }
}

export function filterExercisesCatalog(
  catalog: Exercise[],
  muscleGroupsFilter: string[] = [],
  modalityFilter: string = '',
  searchQuery: string = '',
  includeSecondary: boolean = false
): Exercise[] {
  let list = [...catalog];

  if (searchQuery && searchQuery.trim().length > 0) {
    const q = searchQuery.trim().toLowerCase();
    list = list.filter((e) => {
      const nameMatch = e.name.toLowerCase().includes(q);
      const muscleMatch = e.primary_muscle ? e.primary_muscle.toLowerCase().includes(q) : false;
      const descMatch = e.description ? e.description.toLowerCase().includes(q) : false;
      const equipMatch = e.equipment ? e.equipment.toLowerCase().includes(q) : false;
      return nameMatch || muscleMatch || descMatch || equipMatch;
    });
  }

  if (modalityFilter && modalityFilter.trim().length > 0 && modalityFilter !== 'Todos') {
    const m = modalityFilter.trim().toLowerCase();
    list = list.filter((e) => e.modality && e.modality.toLowerCase() === m);
  }

  if (muscleGroupsFilter && muscleGroupsFilter.length > 0) {
    list = list.filter((e) => {
      const primary = e.primary_muscle ? e.primary_muscle.trim().toLowerCase() : '';
      const groups = (e.muscle_groups || []).map((g) => g.toLowerCase());
      return muscleGroupsFilter.some((targetGroup) => {
        const tg = targetGroup.trim().toLowerCase();
        if (primary === tg) return true;
        if (!includeSecondary) return false;
        return primary.includes(tg) || groups.some((g) => g.includes(tg));
      });
    });
  }

  return list;
}

export async function getClients(): Promise<Client[]> {
  if (isDevSession()) {
    initDemoStorage(false);
    return getLocalMock<Client[]>(DEMO_STORAGE_KEYS.CLIENTS, []);
  }

  try {
    const res = await apiRequest<{ clients: Client[] }>('/api/clients');
    return res.clients || [];
  } catch (e) {
    console.error('[API:getClients] Failed to fetch clients:', e);
    return [];
  }
}

export async function createClient(clientData: Partial<Client>): Promise<Client> {
  const newClient: Client = {
    id: `client_${Date.now()}`,
    name: clientData.name || 'Cliente sin nombre',
    email: clientData.email || '',
    phone: clientData.phone || '',
    goal: clientData.goal || '',
    current_weight: clientData.current_weight || 0,
    height: clientData.height || 0,
    notes: clientData.notes || '',
    created: new Date().toISOString()
  };

  if (isDevSession()) {
    const existing = getLocalMock<Client[]>(DEMO_STORAGE_KEYS.CLIENTS, []);
    setLocalMock(DEMO_STORAGE_KEYS.CLIENTS, [newClient, ...existing]);
    showToast(`Cliente "${newClient.name}" agregado`, 'success');
    return newClient;
  }

  try {
    const res = await apiRequest<{ client: Client }>('/api/clients', {
      method: 'POST',
      body: JSON.stringify({
        name: clientData.name,
        email: clientData.email?.trim() || '',
        phone: clientData.phone || '',
        goal: clientData.goal || '',
        current_weight: clientData.current_weight || 0,
        height: clientData.height || 0,
        notes: clientData.notes || ''
      })
    });
    showToast(`Cliente "${res.client.name}" creado correctamente`, 'success');
    return res.client;
  } catch (e) {
    console.error('[API:createClient] Failed to create client:', e);
    showToast('No se pudo guardar el cliente. Intenta de nuevo.', 'error');
    throw e;
  }
}

export async function updateClient(clientId: string, updates: Partial<Client>): Promise<Client | null> {
  if (isDevSession()) {
    const existing = getLocalMock<Client[]>(DEMO_STORAGE_KEYS.CLIENTS, []);
    let updatedClient: Client | null = null;
    const nextClients = existing.map((c) => {
      if (c.id === clientId) {
        updatedClient = {
          ...c,
          ...updates,
          current_weight: updates.current_weight != null ? Number(updates.current_weight) : c.current_weight,
          height: updates.height != null ? Number(updates.height) : c.height,
          updated: new Date().toISOString()
        };
        return updatedClient;
      }
      return c;
    });
    setLocalMock(DEMO_STORAGE_KEYS.CLIENTS, nextClients);
    showToast('Datos del cliente actualizados', 'success');
    return updatedClient;
  }

  try {
    const payload: Record<string, any> = {};
    if (updates.name !== undefined) payload.name = updates.name.trim();
    if (updates.email !== undefined) payload.email = updates.email.trim();
    if (updates.phone !== undefined) payload.phone = updates.phone.trim();
    if (updates.goal !== undefined) payload.goal = updates.goal.trim();
    if (updates.current_weight !== undefined) payload.current_weight = Number(updates.current_weight);
    if (updates.height !== undefined) payload.height = Number(updates.height);
    if (updates.notes !== undefined) payload.notes = updates.notes;

    const res = await apiRequest<{ client: Client }>(`/api/clients/${encodeURIComponent(clientId)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload)
    });
    showToast('Datos del cliente actualizados', 'success');
    return res.client;
  } catch (e) {
    console.error('[API:updateClient] Failed to update client:', e);
    showToast('Error al actualizar el cliente', 'error');
    return null;
  }
}

export async function deleteClient(clientId: string): Promise<boolean> {
  if (isDevSession()) {
    const existing = getLocalMock<Client[]>(DEMO_STORAGE_KEYS.CLIENTS, []);
    setLocalMock(DEMO_STORAGE_KEYS.CLIENTS, existing.filter((c) => c.id !== clientId));
    showToast('Cliente eliminado', 'info');
    return true;
  }

  try {
    await apiRequest(`/api/clients/${encodeURIComponent(clientId)}`, {
      method: 'DELETE'
    });
    showToast('Cliente eliminado', 'info');
    return true;
  } catch (e) {
    console.error('[API:deleteClient] Failed to delete client:', e);
    showToast('Error al eliminar el cliente', 'error');
    return false;
  }
}

export async function getExercises(
  muscleGroupsFilter: string[] = [],
  modalityFilter: string = '',
  searchQuery: string = '',
  includeSecondary: boolean = false
): Promise<Exercise[]> {
  if (isDevSession()) {
    return filterExercisesCatalog(DEFAULT_EXERCISES, muscleGroupsFilter, modalityFilter, searchQuery, includeSecondary);
  }

  try {
    const params = new URLSearchParams();
    if (muscleGroupsFilter.length > 0) params.set('muscles', muscleGroupsFilter.join(','));
    if (modalityFilter && modalityFilter !== 'Todos') params.set('modality', modalityFilter);
    if (searchQuery.trim()) params.set('q', searchQuery.trim());
    if (includeSecondary) params.set('includeSecondary', 'true');

    const qs = params.toString();
    const res = await apiRequest<{ exercises: Exercise[] }>(`/api/exercises${qs ? `?${qs}` : ''}`);
    return res.exercises || [];
  } catch (e) {
    console.warn('[API:getExercises] Falling back to local exercise catalog:', e);
    return filterExercisesCatalog(DEFAULT_EXERCISES, muscleGroupsFilter, modalityFilter, searchQuery, includeSecondary);
  }
}

export async function getRoutineForDay(
  clientId: string,
  dateStr: string
): Promise<{ routine: DayRoutine; exercises: RoutineExercise[] } | null> {
  if (isDevSession()) {
    initDemoStorage(false);
    const routines = getLocalMock<DayRoutine[]>(DEMO_STORAGE_KEYS.ROUTINES, []);
    const routine = routines.find(
      (r) => (r.client === clientId || r.client_id === clientId) && (r.date === dateStr || r.date_iso === dateStr)
    );
    if (!routine) return null;

    const allRoutineExercises = getLocalMock<RoutineExercise[]>(DEMO_STORAGE_KEYS.ROUTINE_EXERCISES, []);
    const routineExercises = allRoutineExercises
      .filter((re) => re.routine === routine.id || re.routine_id === routine.id)
      .sort((a, b) => a.sort_order - b.sort_order);

    const allSetResults = getLocalMock<ExerciseSetResult[]>(DEMO_STORAGE_KEYS.SET_RESULTS, []);
    const daySetResults = allSetResults.filter((s) => s.date === dateStr);

    const setResultsByExercise: Record<string, Record<number, ExerciseSetResult>> = {};
    daySetResults.forEach((sr) => {
      const exId = sr.routine_exercise || sr.routine_exercise_id || '';
      if (!setResultsByExercise[exId]) {
        setResultsByExercise[exId] = {};
      }
      setResultsByExercise[exId][sr.set_number] = sr;
    });

    return {
      routine,
      exercises: routineExercises.map((re) => {
        const exerciseMeta =
          re.expandedExercise || DEFAULT_EXERCISES.find((e) => e.id === re.exercise || e.id === re.exercise_id);
        const { customName, cleanNotes } = extractCustomName(re.custom_name, re.notes);
        return {
          ...re,
          custom_name: customName,
          notes: cleanNotes,
          expandedExercise: exerciseMeta,
          setResults: setResultsByExercise[re.id] || {}
        };
      })
    };
  }

  try {
    const res = await apiRequest<{ data: { routine: DayRoutine; exercises: RoutineExercise[] } | null }>(
      `/api/clients/${encodeURIComponent(clientId)}/routines?date=${encodeURIComponent(dateStr)}`
    );
    return res.data ?? null;
  } catch (e) {
    console.error('[API:getRoutineForDay] Failed to load day workout:', e);
    return null;
  }
}

const PENDING_SYNC_KEY = 'venefit_pending_set_syncs';

export function getPendingSetSyncs(): any[] {
  try {
    const raw = localStorage.getItem(PENDING_SYNC_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function queuePendingSetSync(setData: any): void {
  try {
    const pending = getPendingSetSyncs();
    const filtered = pending.filter(
      (p) =>
        !(
          p.routine_exercise_id === setData.routine_exercise_id &&
          p.date === setData.date &&
          p.set_number === setData.set_number
        )
    );
    filtered.push(setData);
    localStorage.setItem(PENDING_SYNC_KEY, JSON.stringify(filtered));
  } catch (err) {
    console.warn('[API:queuePendingSetSync] Failed to queue pending set sync:', err);
  }
}

export async function syncPendingSets(): Promise<number> {
  if (isDevSession() || typeof window === 'undefined' || !navigator.onLine) {
    return 0;
  }
  const pending = getPendingSetSyncs();
  if (pending.length === 0) return 0;
  if (!getAuthToken()) return 0;

  let syncedCount = 0;
  const remaining: any[] = [];

  for (const item of pending) {
    try {
      await apiRequest('/api/sets', {
        method: 'PUT',
        body: JSON.stringify({
          routine_exercise_id: item.routine_exercise_id,
          date: item.date,
          set_number: item.set_number,
          set_type: item.set_type || 'normal',
          completed_reps:
            item.completed_reps !== '' && item.completed_reps != null ? parseInt(String(item.completed_reps), 10) : 0,
          weight_used: item.weight_used !== '' && item.weight_used != null ? parseFloat(String(item.weight_used)) : 0,
          weight_unit: item.weight_unit || 'kg',
          actual_rir: parseRirValue(item.actual_rir, 2),
          drop_details: item.drop_details || [],
          completed: item.completed === true
        })
      });
      syncedCount++;
    } catch {
      remaining.push(item);
    }
  }

  try {
    localStorage.setItem(PENDING_SYNC_KEY, JSON.stringify(remaining));
  } catch {
    // Ignore storage quota errors
  }

  if (syncedCount > 0) {
    showToast(`${syncedCount} serie${syncedCount > 1 ? 's sincronizadas' : ' sincronizada'}`, 'success');
  }

  return syncedCount;
}

if (typeof window !== 'undefined') {
  window.addEventListener('online', () => {
    syncPendingSets().catch(() => {});
  });
}

export async function saveSetResult(setData: {
  routine_exercise_id: string;
  date: string;
  set_number: number;
  set_type?: string;
  completed_reps?: number | string;
  weight_used?: number | string;
  weight_unit?: string;
  actual_rir?: number;
  drop_details?: any[];
  completed?: boolean;
}): Promise<ExerciseSetResult | null> {
  const result: ExerciseSetResult = {
    id: `set_${Date.now()}_${setData.set_number}`,
    routine_exercise: setData.routine_exercise_id,
    routine_exercise_id: setData.routine_exercise_id,
    date: setData.date,
    set_number: setData.set_number,
    set_type: setData.set_type || 'normal',
    completed_reps:
      setData.completed_reps !== '' && setData.completed_reps != null ? parseInt(String(setData.completed_reps), 10) : 0,
    reps:
      setData.completed_reps !== '' && setData.completed_reps != null ? parseInt(String(setData.completed_reps), 10) : 0,
    weight_used:
      setData.weight_used !== '' && setData.weight_used != null ? parseFloat(String(setData.weight_used)) : 0,
    weight: setData.weight_used !== '' && setData.weight_used != null ? parseFloat(String(setData.weight_used)) : 0,
    unit: (setData.weight_unit as any) || 'kg',
    weight_unit: (setData.weight_unit as any) || 'kg',
    actual_rir: parseRirValue(setData.actual_rir, 2),
    rir: parseRirValue(setData.actual_rir, 2),
    drop_details: setData.drop_details || [],
    completed: setData.completed === true
  };

  if (isDevSession()) {
    const existing = getLocalMock<ExerciseSetResult[]>(DEMO_STORAGE_KEYS.SET_RESULTS, []);
    const filtered = existing.filter(
      (s) => !(s.routine_exercise === setData.routine_exercise_id && s.date === setData.date && s.set_number === setData.set_number)
    );
    setLocalMock(DEMO_STORAGE_KEYS.SET_RESULTS, [...filtered, result]);
    return result;
  }

  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    queuePendingSetSync(setData);
    showToast('Guardado sin conexión. Se sincronizará al volver a conectarte.', 'info');
    return result;
  }

  try {
    const res = await apiRequest<{ set: ExerciseSetResult }>('/api/sets', {
      method: 'PUT',
      body: JSON.stringify({
        routine_exercise_id: setData.routine_exercise_id,
        date: setData.date,
        set_number: setData.set_number,
        set_type: setData.set_type || 'normal',
        completed_reps: result.completed_reps,
        weight_used: result.weight_used,
        weight_unit: result.weight_unit,
        actual_rir: result.actual_rir,
        drop_details: result.drop_details,
        completed: result.completed
      })
    });
    return res.set;
  } catch (e) {
    console.error('[API:saveSetResult] Failed to persist set result:', e);
    queuePendingSetSync(setData);
    showToast('Guardado sin conexión. Se sincronizará al volver a conectarte.', 'info');
    return result;
  }
}

export async function createAndReplicatePlan({
  clientId,
  planName,
  startDateStr,
  endDateStr,
  selectedDaysOfWeek,
  dayRoutinesConfig
}: {
  clientId: string;
  planName: string;
  startDateStr: string;
  endDateStr: string;
  selectedDaysOfWeek: number[];
  dayRoutinesConfig: Record<number, DayRoutineConfig>;
}): Promise<ClientPlan> {
  const planId = `plan_${Date.now()}`;
  const datesToReplicate = generateReplicatedDates(startDateStr, endDateStr, selectedDaysOfWeek);

  if (isDevSession()) {
    const plans = getLocalMock<ClientPlan[]>(DEMO_STORAGE_KEYS.PLANS, []);
    const newPlan: ClientPlan = {
      id: planId,
      client: clientId,
      client_id: clientId,
      name: planName,
      plan_name: planName,
      start_date: startDateStr,
      end_date: endDateStr,
      created: new Date().toISOString()
    };
    setLocalMock(DEMO_STORAGE_KEYS.PLANS, [newPlan, ...plans]);

    const routines = getLocalMock<DayRoutine[]>(DEMO_STORAGE_KEYS.ROUTINES, []);
    const routineExercises = getLocalMock<RoutineExercise[]>(DEMO_STORAGE_KEYS.ROUTINE_EXERCISES, []);

    const newRoutines: DayRoutine[] = [];
    const newRoutineExercises: RoutineExercise[] = [];

    for (const item of datesToReplicate) {
      const dayOfWeek = item.dayOfWeek;
      const dateIso = item.dateStr;
      const config = dayRoutinesConfig[dayOfWeek];
      if (!config) continue;

      const rId = `routine_${dateIso}_${dayOfWeek}_${Date.now()}`;
      newRoutines.push({
        id: rId,
        plan: planId,
        plan_id: planId,
        client: clientId,
        client_id: clientId,
        date: dateIso,
        date_iso: dateIso,
        day_of_week: dayOfWeek,
        routine_name: config.routineName || 'Rutina del Día',
        muscle_groups: config.muscleGroups || []
      });

      if (config.exercises && config.exercises.length > 0) {
        config.exercises.forEach((ex, idx) => {
          const matchedCatalogEx = DEFAULT_EXERCISES.find((e) => e.id === ex.exercise_id);
          newRoutineExercises.push({
            id: `re_${rId}_${idx}`,
            routine: rId,
            routine_id: rId,
            exercise: ex.exercise_id,
            exercise_id: ex.exercise_id,
            sort_order: idx + 1,
            group_tag: ex.group_tag || '',
            technique: ex.technique || 'straight',
            notes: ex.notes || '',
            target_sets: parseInt(String(ex.target_sets || 3), 10),
            target_reps: String(ex.target_reps || '10-12'),
            target_rir: parseRirValue(ex.target_rir, 2),
            target_rest_sec: parseInt(String(ex.target_rest_sec || 90), 10),
            target_weight: parseFloat(String(ex.target_weight || 0)),
            weight_unit: ex.weight_unit || 'kg',
            expandedExercise: matchedCatalogEx || {
              id: ex.exercise_id,
              name: ex.name,
              primary_muscle: ex.primary_muscle,
              muscle_groups: ex.muscle_groups || []
            }
          });
        });
      }
    }

    setLocalMock(DEMO_STORAGE_KEYS.ROUTINES, [...newRoutines, ...routines]);
    setLocalMock(DEMO_STORAGE_KEYS.ROUTINE_EXERCISES, [...newRoutineExercises, ...routineExercises]);

    showToast(`Plan "${planName}" creado y replicado en ${datesToReplicate.length} días.`, 'success');
    return newPlan;
  }

  try {
    const res = await apiRequest<{ plan: ClientPlan; replicatedDays: number }>('/api/plans/replicate', {
      method: 'POST',
      body: JSON.stringify({
        clientId,
        planName,
        startDateStr,
        endDateStr,
        selectedDaysOfWeek,
        dayRoutinesConfig
      })
    });
    showToast(`Plan "${planName}" creado y replicado en ${res.replicatedDays} días.`, 'success');
    return res.plan;
  } catch (e) {
    console.error('[API:createAndReplicatePlan] Failed to replicate plan:', e);
    showToast('Error al crear y replicar el plan de entrenamiento', 'error');
    throw e;
  }
}

export async function getClientPlans(clientId: string): Promise<ClientPlan[]> {
  if (isDevSession()) {
    initDemoStorage(false);
    const plans = getLocalMock<ClientPlan[]>(DEMO_STORAGE_KEYS.PLANS, []);
    return plans.filter((p) => p.client === clientId || p.client_id === clientId);
  }

  try {
    const res = await apiRequest<{ plans: ClientPlan[] }>(`/api/clients/${encodeURIComponent(clientId)}/plans`);
    return res.plans || [];
  } catch (e) {
    console.error('[API:getClientPlans] Failed to fetch client plans:', e);
    return [];
  }
}

export async function updateExerciseSortOrder(routineId: string, exercisesList: RoutineExercise[]): Promise<boolean> {
  if (isDevSession()) {
    const all = getLocalMock<RoutineExercise[]>(DEMO_STORAGE_KEYS.ROUTINE_EXERCISES, []);
    const updated = all.map((re) => {
      const matchIdx = exercisesList.findIndex((e) => e.id === re.id);
      if (matchIdx >= 0) {
        return { ...re, sort_order: matchIdx + 1 };
      }
      return re;
    });
    setLocalMock(DEMO_STORAGE_KEYS.ROUTINE_EXERCISES, updated);
    return true;
  }

  try {
    await apiRequest(`/api/routines/${encodeURIComponent(routineId)}/reorder`, {
      method: 'PUT',
      body: JSON.stringify({
        exerciseIds: exercisesList.map((e) => e.id)
      })
    });
    return true;
  } catch (e) {
    console.error('[API:updateExerciseSortOrder] Failed to update exercise sort order:', e);
    return false;
  }
}

export async function createAdHocDayRoutine(
  clientId: string,
  dateStr: string,
  routineName: string = 'Sesión Libre'
): Promise<DayRoutine | null> {
  const dateObj = new Date(dateStr + 'T00:00:00');
  const dayOfWeek = dateObj.getDay();

  if (isDevSession()) {
    const routines = getLocalMock<DayRoutine[]>(DEMO_STORAGE_KEYS.ROUTINES, []);
    const existing = routines.find(
      (r) => (r.client === clientId || r.client_id === clientId) && (r.date === dateStr || r.date_iso === dateStr)
    );
    if (existing) return existing;

    const newRoutine: DayRoutine = {
      id: `routine_adhoc_${dateStr}_${Date.now()}`,
      client: clientId,
      client_id: clientId,
      date: dateStr,
      date_iso: dateStr,
      day_of_week: dayOfWeek,
      routine_name: routineName,
      muscle_groups: []
    };
    setLocalMock(DEMO_STORAGE_KEYS.ROUTINES, [newRoutine, ...routines]);
    return newRoutine;
  }

  try {
    const res = await apiRequest<{ routine: DayRoutine }>('/api/routines/adhoc', {
      method: 'POST',
      body: JSON.stringify({ clientId, dateStr, routineName })
    });
    return res.routine;
  } catch (e) {
    console.error('[API:createAdHocDayRoutine] Failed to create ad-hoc day routine:', e);
    showToast('Error al iniciar la sesión de hoy', 'error');
    return null;
  }
}

export async function updateRoutineExercise(
  routineExId: string,
  updates: Partial<RoutineExercise>,
  options?: { silent?: boolean }
): Promise<boolean> {
  if (isDevSession()) {
    const all = getLocalMock<RoutineExercise[]>(DEMO_STORAGE_KEYS.ROUTINE_EXERCISES, []);
    const updated = all.map((re) => {
      if (re.id === routineExId) {
        return {
          ...re,
          ...updates,
          custom_name: updates.custom_name !== undefined ? updates.custom_name.trim() || undefined : re.custom_name,
          target_sets: updates.target_sets != null ? Number(updates.target_sets) : re.target_sets,
          target_reps: updates.target_reps != null ? String(updates.target_reps) : re.target_reps,
          target_rir: updates.target_rir != null ? parseRirValue(updates.target_rir, re.target_rir) : re.target_rir,
          target_weight: updates.target_weight != null ? Number(updates.target_weight) : re.target_weight,
          target_rest_sec: updates.target_rest_sec != null ? Number(updates.target_rest_sec) : re.target_rest_sec,
          notes: updates.notes != null ? String(updates.notes) : re.notes
        };
      }
      return re;
    });
    setLocalMock(DEMO_STORAGE_KEYS.ROUTINE_EXERCISES, updated);
    if (!options?.silent) {
      showToast('Parámetros del ejercicio actualizados', 'success');
    }
    return true;
  }

  try {
    const payload: Record<string, any> = {};
    if (updates.target_sets != null) payload.target_sets = Number(updates.target_sets);
    if (updates.target_reps != null) payload.target_reps = String(updates.target_reps);
    if (updates.target_rir != null) payload.target_rir = parseRirValue(updates.target_rir, 2);
    if (updates.target_weight != null) payload.target_weight = Number(updates.target_weight);
    if (updates.weight_unit != null) payload.weight_unit = updates.weight_unit;
    if (updates.target_rest_sec != null) payload.target_rest_sec = Number(updates.target_rest_sec);
    if (updates.notes != null) payload.notes = String(updates.notes);
    if (updates.custom_name !== undefined) payload.custom_name = updates.custom_name.trim();

    await apiRequest(`/api/routine-exercises/${encodeURIComponent(routineExId)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload)
    });

    if (!options?.silent) {
      showToast('Parámetros guardados', 'success');
    }
    return true;
  } catch (e) {
    console.error('[API:updateRoutineExercise] Failed to update exercise:', e);
    showToast('Error al actualizar parámetros', 'error');
    return false;
  }
}

export async function addExerciseToRoutine(
  routineId: string,
  exerciseId: string,
  customParams?: Partial<RoutineExercise>
): Promise<RoutineExercise | null> {
  if (isDevSession()) {
    const routineExercises = getLocalMock<RoutineExercise[]>(DEMO_STORAGE_KEYS.ROUTINE_EXERCISES, []);
    const routineExs = routineExercises.filter((re) => re.routine === routineId || re.routine_id === routineId);
    const nextSortOrder = routineExs.length + 1;
    const matchedCatalogEx = DEFAULT_EXERCISES.find((e) => e.id === exerciseId);

    const newRoutineEx: RoutineExercise = {
      id: `re_${routineId}_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      routine: routineId,
      routine_id: routineId,
      exercise: exerciseId,
      exercise_id: exerciseId,
      custom_name: customParams?.custom_name || undefined,
      sort_order: nextSortOrder,
      group_tag: customParams?.group_tag || '',
      technique: customParams?.technique || 'straight',
      notes: customParams?.notes || '',
      target_sets: customParams?.target_sets ?? 3,
      target_reps: customParams?.target_reps || '10-12',
      target_rir: customParams?.target_rir ?? 2,
      target_rest_sec: customParams?.target_rest_sec ?? 90,
      target_weight: customParams?.target_weight ?? 0,
      weight_unit: customParams?.weight_unit || 'kg',
      expandedExercise: matchedCatalogEx || {
        id: exerciseId,
        name: customParams?.custom_name || 'Ejercicio',
        primary_muscle: 'General',
        muscle_groups: []
      },
      setResults: {}
    };

    setLocalMock(DEMO_STORAGE_KEYS.ROUTINE_EXERCISES, [...routineExercises, newRoutineEx]);
    showToast('Ejercicio agregado a la rutina', 'success');
    return newRoutineEx;
  }

  try {
    const res = await apiRequest<{ exercise: RoutineExercise }>(
      `/api/routines/${encodeURIComponent(routineId)}/exercises`,
      {
        method: 'POST',
        body: JSON.stringify({
          exerciseId,
          custom_name: customParams?.custom_name || '',
          group_tag: customParams?.group_tag || '',
          technique: customParams?.technique || 'straight',
          notes: customParams?.notes || '',
          target_sets: Number(customParams?.target_sets ?? 3),
          target_reps: String(customParams?.target_reps || '10-12'),
          target_rir: parseRirValue(customParams?.target_rir, 2),
          target_rest_sec: Number(customParams?.target_rest_sec ?? 90),
          target_weight: Number(customParams?.target_weight ?? 0),
          weight_unit: customParams?.weight_unit || 'kg'
        })
      }
    );
    showToast('Ejercicio agregado a la rutina', 'success');
    return res.exercise;
  } catch (e) {
    console.error('[API:addExerciseToRoutine] Failed to add exercise to routine:', e);
    showToast('Error al agregar el ejercicio a la rutina', 'error');
    return null;
  }
}

export async function deleteRoutineExercise(routineExId: string): Promise<boolean> {
  if (isDevSession()) {
    const all = getLocalMock<RoutineExercise[]>(DEMO_STORAGE_KEYS.ROUTINE_EXERCISES, []);
    const filtered = all.filter((re) => re.id !== routineExId);
    setLocalMock(DEMO_STORAGE_KEYS.ROUTINE_EXERCISES, filtered);

    const setResults = getLocalMock<ExerciseSetResult[]>(DEMO_STORAGE_KEYS.SET_RESULTS, []);
    const filteredSets = setResults.filter(
      (s) => s.routine_exercise !== routineExId && s.routine_exercise_id !== routineExId
    );
    setLocalMock(DEMO_STORAGE_KEYS.SET_RESULTS, filteredSets);

    showToast('Ejercicio eliminado de la rutina', 'success');
    return true;
  }

  try {
    await apiRequest(`/api/routine-exercises/${encodeURIComponent(routineExId)}`, {
      method: 'DELETE'
    });
    showToast('Ejercicio eliminado de la rutina', 'success');
    return true;
  } catch (e) {
    console.error('[API:deleteRoutineExercise] Failed to delete routine exercise:', e);
    showToast('Error al eliminar el ejercicio', 'error');
    return false;
  }
}

export async function getWeekRoutines(
  clientId: string,
  dateStrings: string[]
): Promise<Record<string, { routine: DayRoutine; exercises: RoutineExercise[] } | null>> {
  if (dateStrings.length === 0) return {};

  if (isDevSession()) {
    const results: Record<string, { routine: DayRoutine; exercises: RoutineExercise[] } | null> = {};
    await Promise.all(
      dateStrings.map(async (dStr) => {
        try {
          results[dStr] = await getRoutineForDay(clientId, dStr);
        } catch {
          results[dStr] = null;
        }
      })
    );
    return results;
  }

  try {
    const res = await apiRequest<{
      week: Record<string, { routine: DayRoutine; exercises: RoutineExercise[] } | null>;
    }>(`/api/clients/${encodeURIComponent(clientId)}/routines?dates=${encodeURIComponent(dateStrings.join(','))}`);
    return res.week || {};
  } catch (e) {
    console.error('[API:getWeekRoutines] Failed to load week routines:', e);
    const empty: Record<string, null> = {};
    dateStrings.forEach((d) => {
      empty[d] = null;
    });
    return empty;
  }
}

export async function deletePlan(planId: string): Promise<boolean> {
  if (isDevSession()) {
    const plans = getLocalMock<ClientPlan[]>(DEMO_STORAGE_KEYS.PLANS, []);
    setLocalMock(DEMO_STORAGE_KEYS.PLANS, plans.filter((p) => p.id !== planId));

    const routines = getLocalMock<DayRoutine[]>(DEMO_STORAGE_KEYS.ROUTINES, []);
    const matchingRoutines = routines.filter((r) => r.plan === planId || r.plan_id === planId);
    const routineIds = new Set(matchingRoutines.map((r) => r.id));

    setLocalMock(DEMO_STORAGE_KEYS.ROUTINES, routines.filter((r) => !routineIds.has(r.id)));

    const routineExercises = getLocalMock<RoutineExercise[]>(DEMO_STORAGE_KEYS.ROUTINE_EXERCISES, []);
    const matchingExercises = routineExercises.filter(
      (re) => routineIds.has(re.routine) || routineIds.has(re.routine_id || '')
    );
    const exIds = new Set(matchingExercises.map((e) => e.id));

    setLocalMock(DEMO_STORAGE_KEYS.ROUTINE_EXERCISES, routineExercises.filter((re) => !exIds.has(re.id)));

    const setResults = getLocalMock<ExerciseSetResult[]>(DEMO_STORAGE_KEYS.SET_RESULTS, []);
    setLocalMock(
      DEMO_STORAGE_KEYS.SET_RESULTS,
      setResults.filter((s) => !exIds.has(s.routine_exercise) && !exIds.has(s.routine_exercise_id || ''))
    );

    showToast('Plan de entrenamiento eliminado', 'info');
    return true;
  }

  try {
    await apiRequest(`/api/plans/${encodeURIComponent(planId)}`, {
      method: 'DELETE'
    });
    showToast('Plan de entrenamiento eliminado', 'info');
    return true;
  } catch (e) {
    console.error('[API:deletePlan] Failed to delete plan:', e);
    showToast('Error al eliminar el plan', 'error');
    return false;
  }
}

export async function toggleArchivePlan(planId: string, shouldArchive: boolean): Promise<boolean> {
  if (isDevSession()) {
    const plans = getLocalMock<ClientPlan[]>(DEMO_STORAGE_KEYS.PLANS, []);
    const updated = plans.map((p) => {
      if (p.id === planId) {
        let currentNotes = p.notes || '';
        if (shouldArchive) {
          if (!currentNotes.includes('[ARCHIVADO]')) {
            currentNotes = `[ARCHIVADO] ${currentNotes}`.trim();
          }
        } else {
          currentNotes = currentNotes.replace('[ARCHIVADO]', '').trim();
        }
        return {
          ...p,
          notes: currentNotes
        };
      }
      return p;
    });
    setLocalMock(DEMO_STORAGE_KEYS.PLANS, updated);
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
    console.error('[API:toggleArchivePlan] Failed to update plan archive status:', e);
    showToast('Error al actualizar estado del plan', 'error');
    return false;
  }
}
