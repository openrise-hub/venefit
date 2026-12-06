import { getPocketBaseClient, getCurrentTrainer, isDevSession } from './pocketbase';
import { generateReplicatedDates } from './utils';
import { showToast } from './toastStore';
import { Client, Exercise, RoutineExercise, ExerciseSetResult, ClientPlan, DayRoutine, DayRoutineConfig } from '../types';
import { DEFAULT_EXERCISES } from './exerciseCatalog';
import { DEMO_STORAGE_KEYS, initDemoStorage } from './demoData';

function sanitizeFilter(value: any): string {
  if (value == null) return '';
  return String(value).replace(/"/g, '\\"');
}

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
  } catch {}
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
    list = list.filter(e => {
      const nameMatch = e.name.toLowerCase().includes(q);
      const muscleMatch = e.primary_muscle ? e.primary_muscle.toLowerCase().includes(q) : false;
      const descMatch = e.description ? e.description.toLowerCase().includes(q) : false;
      const equipMatch = e.equipment ? e.equipment.toLowerCase().includes(q) : false;
      return nameMatch || muscleMatch || descMatch || equipMatch;
    });
  }

  if (modalityFilter && modalityFilter.trim().length > 0 && modalityFilter !== 'Todos') {
    const m = modalityFilter.trim().toLowerCase();
    list = list.filter(e => e.modality && e.modality.toLowerCase() === m);
  }

  if (muscleGroupsFilter && muscleGroupsFilter.length > 0) {
    list = list.filter(e => {
      const primary = e.primary_muscle ? e.primary_muscle.trim().toLowerCase() : '';
      const groups = (e.muscle_groups || []).map(g => g.toLowerCase());
      return muscleGroupsFilter.some(targetGroup => {
        const tg = targetGroup.trim().toLowerCase();
        if (primary === tg) return true;
        if (!includeSecondary) return false;
        return primary.includes(tg) || groups.some(g => g.includes(tg));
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

  const pb = getPocketBaseClient();
  try {
    const list = await pb.collection('clients').getFullList({
      batch: 200,
      sort: '-created'
    });
    return list as unknown as Client[];
  } catch (e) {
    console.error('[API:getClients] Failed to fetch clients list from PocketBase:', e);
    initDemoStorage(false);
    return getLocalMock<Client[]>(DEMO_STORAGE_KEYS.CLIENTS, []);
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
    showToast(`Cliente "${newClient.name}" guardado localmente`, 'success');
    return newClient;
  }

  const pb = getPocketBaseClient();
  try {
    const currentTrainer = getCurrentTrainer();
    const payload: Record<string, any> = {
      name: clientData.name,
      phone: clientData.phone || '',
      goal: clientData.goal || '',
      current_weight: clientData.current_weight || 0,
      height: clientData.height || 0,
      notes: clientData.notes || '',
      trainer: currentTrainer ? currentTrainer.id : null
    };

    if (clientData.email && clientData.email.trim().length > 0) {
      payload.email = clientData.email.trim();
    }

    const record = await pb.collection('clients').create(payload);
    showToast(`Cliente "${clientData.name}" creado correctamente`, 'success');
    return record as unknown as Client;
  } catch (e) {
    console.error('[API:createClient] Failed to create client in PocketBase:', e);
    const existing = getLocalMock<Client[]>(DEMO_STORAGE_KEYS.CLIENTS, []);
    setLocalMock(DEMO_STORAGE_KEYS.CLIENTS, [newClient, ...existing]);
    showToast(`Cliente "${newClient.name}" guardado localmente (modo offline)`, 'success');
    return newClient;
  }
}

export async function updateClient(clientId: string, updates: Partial<Client>): Promise<Client | null> {
  if (isDevSession()) {
    const existing = getLocalMock<Client[]>(DEMO_STORAGE_KEYS.CLIENTS, []);
    let updatedClient: Client | null = null;
    const nextClients = existing.map(c => {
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

  const pb = getPocketBaseClient();
  try {
    const sanitizedId = sanitizeFilter(clientId);
    const payload: Record<string, any> = {};
    if (updates.name !== undefined) payload.name = updates.name.trim();
    if (updates.email !== undefined) payload.email = updates.email.trim();
    if (updates.phone !== undefined) payload.phone = updates.phone.trim();
    if (updates.goal !== undefined) payload.goal = updates.goal.trim();
    if (updates.current_weight !== undefined) payload.current_weight = Number(updates.current_weight);
    if (updates.height !== undefined) payload.height = Number(updates.height);
    if (updates.notes !== undefined) payload.notes = updates.notes;

    const record = await pb.collection('clients').update(sanitizedId, payload);
    showToast('Datos del cliente actualizados', 'success');
    return record as unknown as Client;
  } catch (e) {
    console.error('[API:updateClient] Failed to update client in PocketBase:', e);
    const existing = getLocalMock<Client[]>(DEMO_STORAGE_KEYS.CLIENTS, []);
    let updatedClient: Client | null = null;
    const nextClients = existing.map(c => {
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
    showToast('Datos del cliente guardados localmente (modo offline)', 'info');
    return updatedClient;
  }
}

export async function deleteClient(clientId: string): Promise<boolean> {
  if (isDevSession()) {
    const existing = getLocalMock<Client[]>(DEMO_STORAGE_KEYS.CLIENTS, []);
    setLocalMock(DEMO_STORAGE_KEYS.CLIENTS, existing.filter(c => c.id !== clientId));
    showToast('Cliente eliminado', 'info');
    return true;
  }

  const pb = getPocketBaseClient();
  try {
    const sanitizedId = sanitizeFilter(clientId);
    await pb.collection('clients').delete(sanitizedId);
    showToast('Cliente eliminado de la base de datos', 'info');
    return true;
  } catch (e) {
    console.error('[API:deleteClient] Failed to delete client from PocketBase:', e);
    const existing = getLocalMock<Client[]>(DEMO_STORAGE_KEYS.CLIENTS, []);
    setLocalMock(DEMO_STORAGE_KEYS.CLIENTS, existing.filter(c => c.id !== clientId));
    showToast('Cliente eliminado localmente', 'info');
    return true;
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

  const pb = getPocketBaseClient();
  try {
    const filterClauses: string[] = [];

    if (searchQuery && searchQuery.trim().length > 0) {
      const cleanQuery = sanitizeFilter(searchQuery.trim());
      filterClauses.push(`name ~ "${cleanQuery}"`);
    }

    if (modalityFilter && modalityFilter.trim().length > 0 && modalityFilter !== 'Todos') {
      const cleanModality = sanitizeFilter(modalityFilter.trim());
      filterClauses.push(`modality = "${cleanModality}"`);
    }

    if (muscleGroupsFilter && muscleGroupsFilter.length > 0) {
      const groupConditions = muscleGroupsFilter.map(group => {
        const cleanGroup = sanitizeFilter(group);
        if (includeSecondary) {
          return `(primary_muscle ~ "${cleanGroup}" || muscle_groups ~ "${cleanGroup}")`;
        }
        return `primary_muscle = "${cleanGroup}"`;
      });
      filterClauses.push(`(${groupConditions.join(' || ')})`);
    }

    const filterString = filterClauses.join(' && ');

    const list = await pb.collection('exercises').getFullList({
      batch: 300,
      sort: 'primary_muscle,name',
      filter: filterString || undefined
    });

    return list as unknown as Exercise[];
  } catch (e) {
    console.warn('[API:getExercises] PocketBase unreachable, serving fallback catalog:', e);
    return filterExercisesCatalog(DEFAULT_EXERCISES, muscleGroupsFilter, modalityFilter, searchQuery, includeSecondary);
  }
}

export async function getRoutineForDay(clientId: string, dateStr: string): Promise<{ routine: DayRoutine; exercises: RoutineExercise[] } | null> {
  if (isDevSession()) {
    initDemoStorage(false);
    const routines = getLocalMock<DayRoutine[]>(DEMO_STORAGE_KEYS.ROUTINES, []);
    const routine = routines.find(r => (r.client === clientId || r.client_id === clientId) && (r.date === dateStr || r.date_iso === dateStr));
    if (!routine) return null;

    const allRoutineExercises = getLocalMock<RoutineExercise[]>(DEMO_STORAGE_KEYS.ROUTINE_EXERCISES, []);
    const routineExercises = allRoutineExercises
      .filter(re => re.routine === routine.id || re.routine_id === routine.id)
      .sort((a, b) => a.sort_order - b.sort_order);

    const allSetResults = getLocalMock<ExerciseSetResult[]>(DEMO_STORAGE_KEYS.SET_RESULTS, []);
    const daySetResults = allSetResults.filter(s => s.date === dateStr);

    const setResultsByExercise: Record<string, Record<number, ExerciseSetResult>> = {};
    daySetResults.forEach(sr => {
      const exId = sr.routine_exercise || sr.routine_exercise_id || '';
      if (!setResultsByExercise[exId]) {
        setResultsByExercise[exId] = {};
      }
      setResultsByExercise[exId][sr.set_number] = sr;
    });

    return {
      routine,
      exercises: routineExercises.map(re => {
        const exerciseMeta = re.expandedExercise || DEFAULT_EXERCISES.find(e => e.id === re.exercise || e.id === re.exercise_id);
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

  const pb = getPocketBaseClient();
  try {
    const sanitizedClientId = sanitizeFilter(clientId);
    const sanitizedDate = sanitizeFilter(dateStr);

    const routineRecord = await pb.collection('plan_routines').getFirstListItem(
      `client = "${sanitizedClientId}" && date = "${sanitizedDate}"`
    ).catch(() => null);

    if (!routineRecord) {
      return null;
    }

    const sanitizedRoutineId = sanitizeFilter(routineRecord.id);

    const exercisesList = await pb.collection('routine_exercises').getFullList({
      batch: 200,
      filter: `routine = "${sanitizedRoutineId}"`,
      expand: 'exercise',
      sort: 'sort_order'
    });

    const setResultsList = await pb.collection('daily_set_results').getFullList({
      batch: 200,
      filter: `date = "${sanitizedDate}"`
    });

    const setResultsByExercise: Record<string, Record<number, ExerciseSetResult>> = {};
    setResultsList.forEach(sr => {
      const exId = sr.routine_exercise || sr.routine_exercise_id;
      if (!setResultsByExercise[exId]) {
        setResultsByExercise[exId] = {};
      }
      setResultsByExercise[exId][sr.set_number] = {
        id: sr.id,
        routine_exercise: sr.routine_exercise || sr.routine_exercise_id,
        routine_exercise_id: sr.routine_exercise || sr.routine_exercise_id,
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
        drop_details: sr.drop_details || [],
        completed: sr.completed === true
      };
    });

    const formattedExercises: RoutineExercise[] = exercisesList.map(re => {
      const expandedExercise = re.expand && (re.expand.exercise || re.expand.exercise_id) ? (re.expand.exercise || re.expand.exercise_id) : null;
      const { customName, cleanNotes } = extractCustomName(re.custom_name, re.notes);
      return {
        id: re.id,
        routine: re.routine || re.routine_id,
        routine_id: re.routine || re.routine_id,
        exercise: re.exercise || re.exercise_id,
        exercise_id: re.exercise || re.exercise_id,
        custom_name: customName,
        sort_order: re.sort_order,
        group_tag: re.group_tag || '',
        technique: re.technique || 'straight',
        notes: cleanNotes,
        target_sets: re.target_sets,
        target_reps: re.target_reps,
        target_rir: re.target_rir,
        target_rest_sec: re.target_rest_sec,
        target_weight: re.target_weight,
        weight_unit: re.weight_unit || 'kg',
        expandedExercise: expandedExercise ? {
          id: expandedExercise.id,
          name: expandedExercise.name,
          primary_muscle: expandedExercise.primary_muscle,
          muscle_groups: expandedExercise.muscle_groups,
          modality: expandedExercise.modality,
          equipment: expandedExercise.equipment,
          description: expandedExercise.description
        } : undefined,
        setResults: setResultsByExercise[re.id] || {}
      };
    });

    return {
      routine: {
        id: routineRecord.id,
        plan: routineRecord.plan,
        plan_id: routineRecord.plan,
        client: routineRecord.client,
        client_id: routineRecord.client,
        date: routineRecord.date,
        date_iso: routineRecord.date,
        day_of_week: routineRecord.day_of_week,
        routine_name: routineRecord.routine_name,
        muscle_groups: routineRecord.muscle_groups || []
      },
      exercises: formattedExercises
    };
  } catch (e) {
    console.error('[API:getRoutineForDay] Failed to load day workout from PocketBase:', e);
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
      p => !(p.routine_exercise_id === setData.routine_exercise_id && p.date === setData.date && p.set_number === setData.set_number)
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

  const pb = getPocketBaseClient();
  if (!pb.authStore.isValid) return 0;

  let syncedCount = 0;
  const remaining: any[] = [];

  for (const item of pending) {
    try {
      const sanitizedExId = sanitizeFilter(item.routine_exercise_id);
      const sanitizedDate = sanitizeFilter(item.date);
      const setNum = item.set_number;

      const existingRecord = await pb.collection('daily_set_results').getFirstListItem(
        `routine_exercise = "${sanitizedExId}" && date = "${sanitizedDate}" && set_number = ${setNum}`
      ).catch(() => null);

      const payload = {
        routine_exercise: item.routine_exercise_id,
        date: item.date,
        set_number: item.set_number,
        set_type: item.set_type || 'normal',
        completed_reps: item.completed_reps !== '' && item.completed_reps != null ? parseInt(String(item.completed_reps), 10) : 0,
        weight_used: item.weight_used !== '' && item.weight_used != null ? parseFloat(String(item.weight_used)) : 0,
        weight_unit: item.weight_unit || 'kg',
        actual_rir: parseRirValue(item.actual_rir, 2),
        drop_details: item.drop_details || [],
        completed: item.completed === true
      };

      if (existingRecord) {
        await pb.collection('daily_set_results').update(existingRecord.id, payload);
      } else {
        await pb.collection('daily_set_results').create(payload);
      }
      syncedCount++;
    } catch {
      remaining.push(item);
    }
  }

  try {
    localStorage.setItem(PENDING_SYNC_KEY, JSON.stringify(remaining));
  } catch {}

  if (syncedCount > 0) {
    showToast(`${syncedCount} serie${syncedCount > 1 ? 's sincronizadas' : ' sincronizada'} con la nube`, 'success');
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
    completed_reps: setData.completed_reps !== '' && setData.completed_reps != null ? parseInt(String(setData.completed_reps), 10) : 0,
    reps: setData.completed_reps !== '' && setData.completed_reps != null ? parseInt(String(setData.completed_reps), 10) : 0,
    weight_used: setData.weight_used !== '' && setData.weight_used != null ? parseFloat(String(setData.weight_used)) : 0,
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
    const filtered = existing.filter(s => !(s.routine_exercise === setData.routine_exercise_id && s.date === setData.date && s.set_number === setData.set_number));
    setLocalMock(DEMO_STORAGE_KEYS.SET_RESULTS, [...filtered, result]);
    return result;
  }

  // If client is known to be offline before attempting PocketBase call
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    queuePendingSetSync(setData);
    const existing = getLocalMock<ExerciseSetResult[]>(DEMO_STORAGE_KEYS.SET_RESULTS, []);
    const filtered = existing.filter(s => !(s.routine_exercise === setData.routine_exercise_id && s.date === setData.date && s.set_number === setData.set_number));
    setLocalMock(DEMO_STORAGE_KEYS.SET_RESULTS, [...filtered, result]);
    showToast('Guardado localmente (sin conexión)', 'info');
    return result;
  }

  const pb = getPocketBaseClient();
  try {
    const sanitizedExId = sanitizeFilter(setData.routine_exercise_id);
    const sanitizedDate = sanitizeFilter(setData.date);
    const setNum = setData.set_number;

    const existingRecord = await pb.collection('daily_set_results').getFirstListItem(
      `routine_exercise = "${sanitizedExId}" && date = "${sanitizedDate}" && set_number = ${setNum}`
    ).catch(() => null);

    const payload = {
      routine_exercise: setData.routine_exercise_id,
      date: setData.date,
      set_number: setData.set_number,
      set_type: setData.set_type || 'normal',
      completed_reps: setData.completed_reps !== '' && setData.completed_reps != null ? parseInt(String(setData.completed_reps), 10) : 0,
      weight_used: setData.weight_used !== '' && setData.weight_used != null ? parseFloat(String(setData.weight_used)) : 0,
      weight_unit: setData.weight_unit || 'kg',
      actual_rir: parseRirValue(setData.actual_rir, 2),
      drop_details: setData.drop_details || [],
      completed: setData.completed === true
    };

    if (existingRecord) {
      const updated = await pb.collection('daily_set_results').update(existingRecord.id, payload);
      return updated as unknown as ExerciseSetResult;
    } else {
      const created = await pb.collection('daily_set_results').create(payload);
      return created as unknown as ExerciseSetResult;
    }
  } catch (e) {
    console.error('[API:saveSetResult] Failed to persist set result in PocketBase:', e);
    queuePendingSetSync(setData);
    const existing = getLocalMock<ExerciseSetResult[]>(DEMO_STORAGE_KEYS.SET_RESULTS, []);
    const filtered = existing.filter(s => !(s.routine_exercise === setData.routine_exercise_id && s.date === setData.date && s.set_number === setData.set_number));
    setLocalMock(DEMO_STORAGE_KEYS.SET_RESULTS, [...filtered, result]);
    showToast('Guardado localmente (sin conexión)', 'info');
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
          const matchedCatalogEx = DEFAULT_EXERCISES.find(e => e.id === ex.exercise_id);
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

  const pb = getPocketBaseClient();
  try {
    const planRecord = await pb.collection('workout_plans').create({
      client: clientId,
      name: planName,
      start_date: startDateStr,
      end_date: endDateStr,
      notes: ''
    });

    for (const item of datesToReplicate) {
      const dayOfWeek = item.dayOfWeek;
      const dateIso = item.dateStr;
      const config = dayRoutinesConfig[dayOfWeek];

      if (!config) continue;

      const routineRecord = await pb.collection('plan_routines').create({
        plan: planRecord.id,
        client: clientId,
        date: dateIso,
        day_of_week: dayOfWeek,
        routine_name: config.routineName || 'Rutina del Día',
        muscle_groups: config.muscleGroups || []
      });

      if (config.exercises && config.exercises.length > 0) {
        for (let idx = 0; idx < config.exercises.length; idx++) {
          const ex = config.exercises[idx];
          await pb.collection('routine_exercises').create({
            routine: routineRecord.id,
            exercise: ex.exercise_id,
            sort_order: idx + 1,
            group_tag: ex.group_tag || '',
            technique: ex.technique || 'straight',
            notes: ex.notes || '',
            target_sets: parseInt(String(ex.target_sets || 3), 10),
            target_reps: String(ex.target_reps || '10-12'),
            target_rir: parseRirValue(ex.target_rir, 2),
            target_rest_sec: parseInt(String(ex.target_rest_sec || 90), 10),
            target_weight: parseFloat(String(ex.target_weight || 0)),
            weight_unit: ex.weight_unit || 'kg'
          });
        }
      }
    }

    showToast(`Plan "${planName}" creado y replicado en ${datesToReplicate.length} días.`, 'success');
    return {
      id: planRecord.id,
      client: planRecord.client,
      client_id: planRecord.client,
      name: planRecord.name,
      plan_name: planRecord.name,
      start_date: planRecord.start_date,
      end_date: planRecord.end_date,
      created: planRecord.created
    };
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
    return plans.filter(p => p.client === clientId || p.client_id === clientId);
  }

  const pb = getPocketBaseClient();
  try {
    const sanitizedId = sanitizeFilter(clientId);
    const list = await pb.collection('workout_plans').getFullList({
      batch: 200,
      filter: `client = "${sanitizedId}"`,
      sort: '-created'
    });
    return list.map(p => ({
      id: p.id,
      client: p.client,
      client_id: p.client,
      name: p.name,
      plan_name: p.name,
      start_date: p.start_date,
      end_date: p.end_date,
      notes: p.notes,
      created: p.created
    }));
  } catch (e) {
    console.error('[API:getClientPlans] Failed to fetch client plans from PocketBase:', e);
    const plans = getLocalMock<ClientPlan[]>(DEMO_STORAGE_KEYS.PLANS, []);
    return plans.filter(p => p.client === clientId || p.client_id === clientId);
  }
}

export async function updateExerciseSortOrder(routineId: string, exercisesList: RoutineExercise[]): Promise<boolean> {
  if (isDevSession()) {
    const all = getLocalMock<RoutineExercise[]>(DEMO_STORAGE_KEYS.ROUTINE_EXERCISES, []);
    const updated = all.map(re => {
      const matchIdx = exercisesList.findIndex(e => e.id === re.id);
      if (matchIdx >= 0) {
        return { ...re, sort_order: matchIdx + 1 };
      }
      return re;
    });
    setLocalMock(DEMO_STORAGE_KEYS.ROUTINE_EXERCISES, updated);
    return true;
  }

  const pb = getPocketBaseClient();
  try {
    for (let idx = 0; idx < exercisesList.length; idx++) {
      const item = exercisesList[idx];
      await pb.collection('routine_exercises').update(item.id, {
        sort_order: idx + 1
      });
    }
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
      r => (r.client === clientId || r.client_id === clientId) && (r.date === dateStr || r.date_iso === dateStr)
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

  const pb = getPocketBaseClient();
  try {
    const record = await pb.collection('plan_routines').create({
      client: clientId,
      date: dateStr,
      day_of_week: dayOfWeek,
      routine_name: routineName,
      muscle_groups: []
    });
    return {
      id: record.id,
      plan: record.plan,
      plan_id: record.plan,
      client: record.client,
      client_id: record.client,
      date: record.date,
      date_iso: record.date,
      day_of_week: record.day_of_week,
      routine_name: record.routine_name,
      muscle_groups: record.muscle_groups || []
    };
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
    const updated = all.map(re => {
      if (re.id === routineExId) {
        return {
          ...re,
          ...updates,
          custom_name: updates.custom_name !== undefined ? (updates.custom_name.trim() || undefined) : re.custom_name,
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

  const pb = getPocketBaseClient();
  try {
    const payload: Record<string, any> = {};
    if (updates.target_sets != null) payload.target_sets = Number(updates.target_sets);
    if (updates.target_reps != null) payload.target_reps = String(updates.target_reps);
    if (updates.target_rir != null) payload.target_rir = parseRirValue(updates.target_rir, 2);
    if (updates.target_weight != null) payload.target_weight = Number(updates.target_weight);
    if (updates.weight_unit != null) payload.weight_unit = updates.weight_unit;
    if (updates.target_rest_sec != null) payload.target_rest_sec = Number(updates.target_rest_sec);
    if (updates.notes != null) payload.notes = String(updates.notes);
    if (updates.custom_name !== undefined) {
      payload.custom_name = updates.custom_name.trim();
    }

    try {
      await pb.collection('routine_exercises').update(routineExId, payload);
    } catch {
      // Fallback: embed or strip [NOMBRE: ...] in notes if custom_name column not present on remote
      if (updates.custom_name !== undefined) {
        delete payload.custom_name;
        const baseNotes = (payload.notes ?? '').replace(/\[NOMBRE:\s*[^\]]+\]/gi, '').trim();
        const trimmedName = updates.custom_name.trim();
        payload.notes = trimmedName ? `[NOMBRE: ${trimmedName}] ${baseNotes}`.trim() : baseNotes;
        await pb.collection('routine_exercises').update(routineExId, payload);
      } else {
        throw new Error('Failed to update routine exercise');
      }
    }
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
    const routineExs = routineExercises.filter(re => re.routine === routineId || re.routine_id === routineId);
    const nextSortOrder = routineExs.length + 1;
    const matchedCatalogEx = DEFAULT_EXERCISES.find(e => e.id === exerciseId);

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

  const pb = getPocketBaseClient();
  try {
    const existing = await pb.collection('routine_exercises').getList(1, 1, {
      filter: `routine = "${sanitizeFilter(routineId)}"`,
      sort: '-sort_order'
    }).catch(() => null);
    const nextSortOrder = (existing?.items?.[0]?.sort_order || 0) + 1;

    const payload = {
      routine: routineId,
      exercise: exerciseId,
      sort_order: nextSortOrder,
      group_tag: customParams?.group_tag || '',
      technique: customParams?.technique || 'straight',
      notes: customParams?.notes || '',
      target_sets: Number(customParams?.target_sets ?? 3),
      target_reps: String(customParams?.target_reps || '10-12'),
      target_rir: Number(customParams?.target_rir ?? 2),
      target_rest_sec: Number(customParams?.target_rest_sec ?? 90),
      target_weight: Number(customParams?.target_weight ?? 0),
      weight_unit: customParams?.weight_unit || 'kg'
    };
    if (customParams?.custom_name) {
      (payload as any).custom_name = customParams.custom_name.trim();
    }

    const record = await pb.collection('routine_exercises').create(payload, {
      expand: 'exercise'
    });

    showToast('Ejercicio agregado a la rutina', 'success');
    return record as unknown as RoutineExercise;
  } catch (e) {
    console.error('[API:addExerciseToRoutine] Failed to add exercise to routine:', e);
    showToast('Error al agregar el ejercicio a la rutina', 'error');
    return null;
  }
}

export async function deleteRoutineExercise(routineExId: string): Promise<boolean> {
  if (isDevSession()) {
    const all = getLocalMock<RoutineExercise[]>(DEMO_STORAGE_KEYS.ROUTINE_EXERCISES, []);
    const filtered = all.filter(re => re.id !== routineExId);
    setLocalMock(DEMO_STORAGE_KEYS.ROUTINE_EXERCISES, filtered);

    const setResults = getLocalMock<ExerciseSetResult[]>(DEMO_STORAGE_KEYS.SET_RESULTS, []);
    const filteredSets = setResults.filter(
      s => s.routine_exercise !== routineExId && s.routine_exercise_id !== routineExId
    );
    setLocalMock(DEMO_STORAGE_KEYS.SET_RESULTS, filteredSets);

    showToast('Ejercicio eliminado de la rutina', 'success');
    return true;
  }

  const pb = getPocketBaseClient();
  try {
    await pb.collection('routine_exercises').delete(routineExId);

    // Delete associated set results
    try {
      const sets = await pb.collection('daily_set_results').getFullList({
        filter: `routine_exercise = "${sanitizeFilter(routineExId)}"`
      });
      for (const s of sets) {
        await pb.collection('daily_set_results').delete(s.id).catch(() => {});
      }
    } catch {}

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
  const results: Record<string, { routine: DayRoutine; exercises: RoutineExercise[] } | null> = {};
  await Promise.all(
    dateStrings.map(async (dStr) => {
      try {
        const res = await getRoutineForDay(clientId, dStr);
        results[dStr] = res;
      } catch {
        results[dStr] = null;
      }
    })
  );
  return results;
}

export async function deletePlan(planId: string): Promise<boolean> {
  if (isDevSession()) {
    const plans = getLocalMock<ClientPlan[]>(DEMO_STORAGE_KEYS.PLANS, []);
    setLocalMock(DEMO_STORAGE_KEYS.PLANS, plans.filter(p => p.id !== planId));

    const routines = getLocalMock<DayRoutine[]>(DEMO_STORAGE_KEYS.ROUTINES, []);
    const matchingRoutines = routines.filter(r => r.plan === planId || r.plan_id === planId);
    const routineIds = new Set(matchingRoutines.map(r => r.id));

    setLocalMock(DEMO_STORAGE_KEYS.ROUTINES, routines.filter(r => !routineIds.has(r.id)));

    const routineExercises = getLocalMock<RoutineExercise[]>(DEMO_STORAGE_KEYS.ROUTINE_EXERCISES, []);
    const matchingExercises = routineExercises.filter(re => routineIds.has(re.routine) || routineIds.has(re.routine_id || ''));
    const exIds = new Set(matchingExercises.map(e => e.id));

    setLocalMock(DEMO_STORAGE_KEYS.ROUTINE_EXERCISES, routineExercises.filter(re => !exIds.has(re.id)));

    const setResults = getLocalMock<ExerciseSetResult[]>(DEMO_STORAGE_KEYS.SET_RESULTS, []);
    setLocalMock(
      DEMO_STORAGE_KEYS.SET_RESULTS,
      setResults.filter(s => !exIds.has(s.routine_exercise) && !exIds.has(s.routine_exercise_id || ''))
    );

    showToast('Plan de entrenamiento eliminado', 'info');
    return true;
  }

  const pb = getPocketBaseClient();
  try {
    const sanitizedId = sanitizeFilter(planId);
    await pb.collection('workout_plans').delete(sanitizedId);
    showToast('Plan de entrenamiento eliminado', 'info');
    return true;
  } catch (e) {
    console.error('[API:deletePlan] Failed to delete plan in PocketBase:', e);
    const plans = getLocalMock<ClientPlan[]>(DEMO_STORAGE_KEYS.PLANS, []);
    setLocalMock(DEMO_STORAGE_KEYS.PLANS, plans.filter(p => p.id !== planId));
    showToast('Plan eliminado localmente', 'info');
    return true;
  }
}

export async function toggleArchivePlan(planId: string, shouldArchive: boolean): Promise<boolean> {
  if (isDevSession()) {
    const plans = getLocalMock<ClientPlan[]>(DEMO_STORAGE_KEYS.PLANS, []);
    const updated = plans.map(p => {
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

  const pb = getPocketBaseClient();
  try {
    const sanitizedId = sanitizeFilter(planId);
    const record = await pb.collection('workout_plans').getOne(sanitizedId);
    let currentNotes = record.notes || '';
    if (shouldArchive) {
      if (!currentNotes.includes('[ARCHIVADO]')) {
        currentNotes = `[ARCHIVADO] ${currentNotes}`.trim();
      }
    } else {
      currentNotes = currentNotes.replace('[ARCHIVADO]', '').trim();
    }
    await pb.collection('workout_plans').update(sanitizedId, { notes: currentNotes });
    showToast(shouldArchive ? 'Plan archivado' : 'Plan reactivado', 'success');
    return true;
  } catch (e) {
    console.error('[API:toggleArchivePlan] Failed to update plan archive status in PocketBase:', e);
    showToast('Error al actualizar estado del plan', 'error');
    return false;
  }
}

