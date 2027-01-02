import { filterExercises, normalizeSetFields } from '../../shared/domain';
import { apiRequest, getAuthSession, isPreviewSession } from './auth';
import { DEFAULT_EXERCISES } from './exerciseCatalog';
import { formatPlural, pickText } from './i18n';
import { previewStore } from './previewStore';
import { readJson, writeJson } from './storage';
import { showToast, type ToastType } from './toastStore';
import type {
  AdherenceSummary,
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
    cloud: async () => (await apiRequest<{ clients: Client[] }>('/api/clients')).clients
  });

export const createClient = (input: ClientInput): Promise<Client> =>
  runApiAction({
    tag: 'createClient',
    preview: () => previewStore.createClient(input),
    cloud: async () =>
      (await apiRequest<{ client: Client }>('/api/clients', { method: 'POST', body: JSON.stringify(input) })).client,
    successToast: (c) => pickText(`Cliente "${c.name}" guardado correctamente`, `Client "${c.name}" saved`),
    errorToast: pickText('No se pudo guardar el cliente. Intenta de nuevo.', 'Could not save client. Please try again.')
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
    successToast: pickText('Datos del cliente actualizados', 'Client profile updated'),
    errorToast: pickText('Error al actualizar el cliente', 'Error updating client'),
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
    successToast: pickText('Cliente eliminado', 'Client deleted'),
    successType: 'info',
    errorToast: pickText('Error al eliminar el cliente', 'Error deleting client'),
    fallback: false
  });

export function getExercises(
  muscles: string[] = [],
  modality = '',
  searchQuery = '',
  includeSecondary = false
): Promise<Exercise[]> {
  const localFiltered = () =>
    filterExercises(previewStore.getAllExercises(), { muscles, modality, searchQuery, includeSecondary });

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
    fallback: filterExercises(DEFAULT_EXERCISES, { muscles, modality, searchQuery, includeSecondary })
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
      ).data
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
      ).week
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
  if (synced > 0) {
    showToast(
      formatPlural(synced, {
        es: ['serie sincronizada', 'series sincronizadas'],
        en: ['set synced', 'sets synced']
      }),
      'success'
    );
  }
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
    showToast(
      pickText(
        'Guardado sin conexión. Se sincronizará al volver a conectarte.',
        'Saved offline. Will sync automatically when reconnected.'
      ),
      'info'
    );
    return normalized;
  }

  try {
    return (await apiRequest<{ set: ExerciseSetResult }>('/api/sets', { method: 'PUT', body: JSON.stringify(normalized) })).set;
  } catch (error) {
    console.error('[API:saveSetResult]', error);
    queuePendingSetSync(input);
    showToast(
      pickText(
        'Guardado sin conexión. Se sincronizará al volver a conectarte.',
        'Saved offline. Will sync automatically when reconnected.'
      ),
      'info'
    );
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
    successToast: ({ replicatedDays }) =>
      pickText(
        `Plan "${args.planName}" creado y replicado en ${replicatedDays} días.`,
        `Plan "${args.planName}" created and replicated across ${replicatedDays} days.`
      ),
    errorToast: pickText('Error al crear y replicar el plan de entrenamiento', 'Error creating and replicating training plan')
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
    successToast: pickText('Nombre de sesión actualizado', 'Session name updated'),
    errorToast: pickText('No se pudo actualizar el nombre', 'Could not update session name'),
    fallback: false
  });
}

export const createAdHocDayRoutine = (
  clientId: string,
  dateStr: string,
  routineName?: string
): Promise<DayRoutine | null> => {
  const resolvedName = routineName ?? pickText('Sesión Libre', 'Freestyle Session');
  return runApiAction({
    tag: 'createAdHocDayRoutine',
    preview: () => previewStore.createAdHocRoutine(clientId, dateStr, resolvedName),
    cloud: async () =>
      (
        await apiRequest<{ routine: DayRoutine }>('/api/routines/adhoc', {
          method: 'POST',
          body: JSON.stringify({ clientId, dateStr, routineName: resolvedName })
        })
      ).routine,
    errorToast: pickText('Error al iniciar la sesión de hoy', 'Error starting today’s session'),
    fallback: null
  });
};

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
    successToast: options?.silent ? undefined : pickText('Parámetros guardados', 'Targets saved'),
    errorToast: pickText('Error al actualizar parámetros', 'Error updating targets'),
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
    successToast: pickText('Ejercicio agregado a la rutina', 'Exercise added to workout'),
    errorToast: pickText('Error al agregar el ejercicio a la rutina', 'Error adding exercise to workout'),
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
    successToast: pickText('Ejercicio eliminado de la rutina', 'Exercise removed from workout'),
    errorToast: pickText('Error al eliminar el ejercicio', 'Error removing exercise'),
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
    successToast: pickText('Plan de entrenamiento eliminado', 'Training plan deleted'),
    successType: 'info',
    errorToast: pickText('Error al eliminar el plan', 'Error deleting plan'),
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
    successToast: shouldArchive
      ? pickText('Plan archivado', 'Plan archived')
      : pickText('Plan reactivado', 'Plan restored'),
    errorToast: pickText('Error al actualizar estado del plan', 'Error updating plan status'),
    fallback: false
  });

export const getClientMeasurements = (clientId: string): Promise<BodyMeasurement[]> =>
  runApiAction({
    tag: 'getClientMeasurements',
    preview: () => previewStore.getMeasurements(clientId),
    cloud: async () =>
      (await apiRequest<{ measurements: BodyMeasurement[] }>(`/api/clients/${encodeURIComponent(clientId)}/measurements`))
        .measurements
  });

export const createClientMeasurement = (
  clientId: string,
  input: BodyMeasurementInput
): Promise<BodyMeasurement> =>
  runApiAction({
    tag: 'createClientMeasurement',
    preview: () => previewStore.createMeasurement(clientId, input),
    cloud: async () =>
      (
        await apiRequest<{ measurement: BodyMeasurement }>(
          `/api/clients/${encodeURIComponent(clientId)}/measurements`,
          { method: 'POST', body: JSON.stringify(input) }
        )
      ).measurement,
    successToast: pickText('Medidas guardadas', 'Measurements saved'),
    errorToast: pickText('No se pudieron guardar las medidas', 'Could not save measurements')
  });

export const deleteClientMeasurement = (measurementId: string): Promise<boolean> =>
  runApiAction({
    tag: 'deleteClientMeasurement',
    preview: () => previewStore.deleteMeasurement(measurementId),
    cloud: async () => {
      await apiRequest(`/api/measurements/${encodeURIComponent(measurementId)}`, { method: 'DELETE' });
      return true;
    },
    successToast: pickText('Registro eliminado', 'Measurement deleted'),
    successType: 'info',
    errorToast: pickText('No se pudo eliminar el registro', 'Could not delete measurement'),
    fallback: false
  });

export const getClientPhotos = (clientId: string): Promise<ProgressPhoto[]> =>
  runApiAction({
    tag: 'getClientPhotos',
    preview: () => previewStore.getPhotos(clientId),
    cloud: async () =>
      (await apiRequest<{ photos: ProgressPhoto[] }>(`/api/clients/${encodeURIComponent(clientId)}/photos`)).photos
  });

export const uploadClientPhoto = (
  clientId: string,
  payload: { date: string; angle: PhotoAngle; notes: string; imageBase64: string; dataUrl: string; contentType: string }
): Promise<ProgressPhoto> =>
  runApiAction({
    tag: 'uploadClientPhoto',
    preview: () => previewStore.uploadPhoto(clientId, payload),
    cloud: async () =>
      (
        await apiRequest<{ photo: ProgressPhoto }>(`/api/clients/${encodeURIComponent(clientId)}/photos`, {
          method: 'POST',
          body: JSON.stringify({
            date: payload.date,
            angle: payload.angle,
            notes: payload.notes,
            imageBase64: payload.imageBase64,
            contentType: payload.contentType
          })
        })
      ).photo,
    successToast: pickText('Foto guardada', 'Photo saved'),
    errorToast: pickText('No se pudo subir la foto', 'Could not upload photo')
  });

export const deleteClientPhoto = (photoId: string): Promise<boolean> =>
  runApiAction({
    tag: 'deleteClientPhoto',
    preview: () => previewStore.deletePhoto(photoId),
    cloud: async () => {
      await apiRequest(`/api/photos/${encodeURIComponent(photoId)}`, { method: 'DELETE' });
      return true;
    },
    successToast: pickText('Foto eliminada', 'Photo deleted'),
    successType: 'info',
    errorToast: pickText('No se pudo eliminar la foto', 'Could not delete photo'),
    fallback: false
  });

export const combineDayWorkouts = (
  clientId: string,
  payload: CombineDaysPayload
): Promise<DayWorkout | null> =>
  runApiAction({
    tag: 'combineDayWorkouts',
    preview: () => previewStore.combineDayWorkouts(clientId, payload),
    cloud: async () =>
      (
        await apiRequest<{ data: DayWorkout | null }>(
          `/api/clients/${encodeURIComponent(clientId)}/routines/combine`,
          { method: 'POST', body: JSON.stringify(payload) }
        )
      ).data,
    successToast: pickText(
      'Sesión combinada solo para esta fecha',
      'Workouts combined for this date only'
    ),
    errorToast: pickText('No se pudieron combinar los días', 'Could not combine workouts')
  });

export const getSessionCheckin = (clientId: string, dateStr: string): Promise<SessionCheckin | null> =>
  runApiAction({
    tag: 'getSessionCheckin',
    preview: () => previewStore.getSessionCheckin(clientId, dateStr),
    cloud: async () =>
      (
        await apiRequest<{ checkin: SessionCheckin | null }>(
          `/api/clients/${encodeURIComponent(clientId)}/checkins?date=${encodeURIComponent(dateStr)}`
        )
      ).checkin,
    fallback: null
  });

export const saveSessionCheckin = (
  clientId: string,
  input: SessionCheckinInput
): Promise<SessionCheckin> =>
  runApiAction({
    tag: 'saveSessionCheckin',
    preview: () => previewStore.saveSessionCheckin(clientId, input),
    cloud: async () =>
      (
        await apiRequest<{ checkin: SessionCheckin }>(
          `/api/clients/${encodeURIComponent(clientId)}/checkins`,
          { method: 'PUT', body: JSON.stringify(input) }
        )
      ).checkin,
    successToast: pickText('Check-in de sesión guardado', 'Session check-in saved'),
    errorToast: pickText('No se pudo guardar el check-in', 'Could not save check-in')
  });

export const getExerciseHistory = (clientId: string, exerciseId: string): Promise<ExerciseHistoryResponse> =>
  runApiAction({
    tag: 'getExerciseHistory',
    preview: () => previewStore.getExerciseHistory(clientId, exerciseId),
    cloud: async () =>
      (
        await apiRequest<{ history: ExerciseHistoryResponse }>(
          `/api/clients/${encodeURIComponent(clientId)}/exercises/${encodeURIComponent(exerciseId)}/history`
        )
      ).history
  });

export const getClientPrs = (clientId: string): Promise<ExercisePrEntry[]> =>
  runApiAction({
    tag: 'getClientPrs',
    preview: () => previewStore.getClientPrs(clientId),
    cloud: async () =>
      (await apiRequest<{ prs: ExercisePrEntry[] }>(`/api/clients/${encodeURIComponent(clientId)}/prs`)).prs
  });

export const getClientAdherence = (clientId: string): Promise<AdherenceSummary> =>
  runApiAction({
    tag: 'getClientAdherence',
    preview: () => previewStore.getClientAdherence(clientId),
    cloud: async () =>
      (await apiRequest<{ adherence: AdherenceSummary }>(`/api/clients/${encodeURIComponent(clientId)}/adherence`))
        .adherence
  });

export const createCustomExercise = (input: CustomExerciseInput): Promise<Exercise> =>
  runApiAction({
    tag: 'createCustomExercise',
    preview: () => previewStore.createCustomExercise(input),
    cloud: async () =>
      (await apiRequest<{ exercise: Exercise }>('/api/exercises', { method: 'POST', body: JSON.stringify(input) }))
        .exercise,
    successToast: (ex) => pickText(`Ejercicio "${ex.name}" agregado`, `Custom exercise "${ex.name}" added`),
    errorToast: pickText('No se pudo crear el ejercicio', 'Could not create exercise')
  });

export const deleteCustomExercise = (exerciseId: string): Promise<boolean> =>
  runApiAction({
    tag: 'deleteCustomExercise',
    preview: () => previewStore.deleteCustomExercise(exerciseId),
    cloud: async () => {
      await apiRequest(`/api/exercises/${encodeURIComponent(exerciseId)}`, { method: 'DELETE' });
      return true;
    },
    successToast: pickText('Ejercicio eliminado', 'Custom exercise deleted'),
    successType: 'info',
    errorToast: pickText('No se pudo eliminar el ejercicio', 'Could not delete exercise'),
    fallback: false
  });

export const getProgramTemplates = (): Promise<ProgramTemplate[]> =>
  runApiAction({
    tag: 'getProgramTemplates',
    preview: () => previewStore.getTemplates(),
    cloud: async () => (await apiRequest<{ templates: ProgramTemplate[] }>('/api/templates')).templates,
    fallback: []
  });

export const createProgramTemplate = (input: ProgramBlueprint & { description?: string }): Promise<ProgramTemplate> =>
  runApiAction({
    tag: 'createProgramTemplate',
    preview: () => previewStore.createTemplate(input),
    cloud: async () =>
      (
        await apiRequest<{ template: ProgramTemplate }>('/api/templates', {
          method: 'POST',
          body: JSON.stringify(input)
        })
      ).template,
    successToast: (tpl) => pickText(`Plantilla "${tpl.name}" guardada`, `Template "${tpl.name}" saved`),
    errorToast: pickText('No se pudo guardar la plantilla', 'Could not save template')
  });

export const deleteProgramTemplate = (templateId: string): Promise<boolean> =>
  runApiAction({
    tag: 'deleteProgramTemplate',
    preview: () => previewStore.deleteTemplate(templateId),
    cloud: async () => {
      await apiRequest(`/api/templates/${encodeURIComponent(templateId)}`, { method: 'DELETE' });
      return true;
    },
    successToast: pickText('Plantilla eliminada', 'Template deleted'),
    successType: 'info',
    errorToast: pickText('No se pudo eliminar la plantilla', 'Could not delete template'),
    fallback: false
  });

export const getPlanBlueprint = (planId: string): Promise<ProgramBlueprint | null> =>
  runApiAction({
    tag: 'getPlanBlueprint',
    preview: () => previewStore.getPlanBlueprint(planId),
    cloud: async () =>
      (
        await apiRequest<{ blueprint: ProgramBlueprint }>(
          `/api/plans/${encodeURIComponent(planId)}/blueprint`
        )
      ).blueprint,
    errorToast: pickText('No se pudo leer el mesociclo', 'Could not load program blueprint'),
    fallback: null
  });

export const getClientShareLink = (clientId: string): Promise<ShareLinkRecord | null> =>
  runApiAction({
    tag: 'getClientShareLink',
    preview: () => previewStore.getShareLink(clientId),
    cloud: async () =>
      (await apiRequest<{ shareLink: ShareLinkRecord | null }>(`/api/clients/${encodeURIComponent(clientId)}/share`))
        .shareLink,
    fallback: null
  });

export const createClientShareLink = (clientId: string): Promise<ShareLinkRecord> =>
  runApiAction({
    tag: 'createClientShareLink',
    preview: () => previewStore.createShareLink(clientId),
    cloud: async () =>
      (
        await apiRequest<{ shareLink: ShareLinkRecord }>(
          `/api/clients/${encodeURIComponent(clientId)}/share`,
          { method: 'POST' }
        )
      ).shareLink,
    successToast: pickText('Enlace de solo lectura generado', 'Read-only share link created'),
    errorToast: pickText('No se pudo generar el enlace', 'Could not create share link')
  });

export const revokeClientShareLink = (clientId: string): Promise<boolean> =>
  runApiAction({
    tag: 'revokeClientShareLink',
    preview: () => previewStore.revokeShareLink(clientId),
    cloud: async () => {
      await apiRequest(`/api/clients/${encodeURIComponent(clientId)}/share`, { method: 'DELETE' });
      return true;
    },
    successToast: pickText('Enlace revocado', 'Share link revoked'),
    successType: 'info',
    errorToast: pickText('No se pudo revocar el enlace', 'Could not revoke link'),
    fallback: false
  });

export async function getPublicSharedClient(token: string): Promise<SharedClientPayload | null> {
  if (token.startsWith('preview_')) {
    return previewStore.getSharedClientData(token);
  }
  const response = await fetch(`/api/share/${encodeURIComponent(token)}`, {
    headers: { Accept: 'application/json' }
  });
  if (!response.ok) return null;
  const payload = (await response.json()) as { shared?: SharedClientPayload };
  return payload.shared ?? null;
}
