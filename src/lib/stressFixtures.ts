import type {
  Client,
  ClientPlan,
  DayRoutine,
  ExerciseSetResult,
  RoutineExercise,
  TrainingTechnique
} from '../types';
import { DEFAULT_EXERCISES } from './exerciseCatalog';
import type { Locale } from './i18n';
import { formatDateISO } from './utils';

export type StressMode = 'worst' | 'empty' | 'one' | 'many';

const EXERCISE_BY_ID = new Map(DEFAULT_EXERCISES.map((ex) => [ex.id, ex]));

export function readStressMode(): StressMode | null {
  if (!import.meta.env.DEV || typeof window === 'undefined') return null;
  const raw = new URLSearchParams(window.location.search).get('stress');
  if (raw === 'worst' || raw === 'empty' || raw === 'one' || raw === 'many') return raw;
  return null;
}

export interface StressSeedPayload {
  clients: Client[];
  plans: ClientPlan[];
  routines: DayRoutine[];
  routineExercises: RoutineExercise[];
  setResults: ExerciseSetResult[];
}

function resolveWorstTechnique(idx: number): TrainingTechnique {
  if (idx === 0) return 'superset';
  if (idx === 11) return 'dropset';
  return 'straight';
}

function buildWorstFixture(todayStr: string, locale: Locale): StressSeedPayload {
  const client: Client = {
    id: 'stress_worst_1',
    name: 'Maximiliano Alejandrino de la Concepción-Valderrama',
    email: 'maximiliano.alejandrino.longtoken1234567890abcdef@strengthperformance.example.com',
    phone: '+34 600 123 456',
    goal:
      locale === 'es'
        ? 'Preparación integral de fuerza máxima, hipertrofia de tren superior, estabilidad escapular y resistencia anaeróbica durante un bloque competitivo de 16 semanas.'
        : 'Full maximal strength peaking, upper-body hypertrophy, scapular stability, and anaerobic work capacity across a 16-week competitive training block.',
    current_weight: 999.5,
    height: 215.5,
    notes: 'unbreakablenotestringwithoutanyspacesforhorizontaloverflowtesting1234567890abcdef',
    created: new Date().toISOString()
  };

  const plan: ClientPlan = {
    id: 'stress_plan_worst',
    client_id: client.id,
    name: 'Mesociclo Extremo de Fuerza e Hipertrofia Progresiva Competitiva 2026',
    start_date: todayStr,
    end_date: todayStr,
    notes: '',
    created: new Date().toISOString()
  };

  const routineId = `stress_r_worst_${todayStr}`;
  const routine: DayRoutine = {
    id: routineId,
    plan_id: plan.id,
    client_id: client.id,
    date: todayStr,
    day_of_week: new Date(`${todayStr}T00:00:00`).getDay(),
    routine_name: 'Empuje Máximo Supercomplejo Con Pausa Prolongada y Carga Excéntrica Controlada',
    muscle_groups: ['Pectoral', 'Hombro', 'Tríceps', 'Core']
  };

  const routineExercises: RoutineExercise[] = DEFAULT_EXERCISES.slice(0, 12).map((ex, idx) => ({
    id: `stress_re_worst_${idx + 1}`,
    routine_id: routineId,
    exercise_id: ex.id,
    sort_order: idx + 1,
    group_tag: idx < 2 ? 'A' : '',
    technique: resolveWorstTechnique(idx),
    notes:
      locale === 'es'
        ? 'Mantener control excéntrico de 3 segundos, pausa isométrica en el punto más bajo y respiración diafragmática continua sin perder alineación lumbar.'
        : 'Hold a 3-second eccentric tempo, brief isometric pause at the bottom range, and brace continuously without losing neutral lumbar alignment.',
    target_sets: 4,
    target_reps: '8-10',
    target_rir: 1,
    target_rest_sec: 180,
    target_weight: 999.5,
    weight_unit: 'kg',
    expandedExercise: ex
  }));

  return { clients: [client], plans: [plan], routines: [routine], routineExercises, setResults: [] };
}

function buildOneFixture(todayStr: string, locale: Locale): StressSeedPayload {
  const client: Client = {
    id: 'stress_one_1',
    name: 'Sofía Luna',
    email: 'sofia@venefit.app',
    phone: '+34 611 222 333',
    goal: locale === 'es' ? 'Fuerza base' : 'Base strength',
    current_weight: 62,
    height: 168,
    notes: '',
    created: new Date().toISOString()
  };

  const plan: ClientPlan = {
    id: 'stress_plan_one',
    client_id: client.id,
    name: locale === 'es' ? 'Bloque Inicial' : 'Starter Block',
    start_date: todayStr,
    end_date: todayStr,
    notes: '',
    created: new Date().toISOString()
  };

  const routineId = `stress_r_one_${todayStr}`;
  const routine: DayRoutine = {
    id: routineId,
    plan_id: plan.id,
    client_id: client.id,
    date: todayStr,
    day_of_week: new Date(`${todayStr}T00:00:00`).getDay(),
    routine_name: locale === 'es' ? 'Sesión Única' : 'Single Session',
    muscle_groups: ['Pectoral']
  };

  const firstEx = DEFAULT_EXERCISES[0];
  const routineExercises: RoutineExercise[] = firstEx
    ? [
        {
          id: 'stress_re_one_1',
          routine_id: routineId,
          exercise_id: firstEx.id,
          sort_order: 1,
          group_tag: '',
          technique: 'straight',
          notes: '',
          target_sets: 1,
          target_reps: '10',
          target_rir: 2,
          target_rest_sec: 90,
          target_weight: 40,
          weight_unit: 'kg',
          expandedExercise: EXERCISE_BY_ID.get(firstEx.id)
        }
      ]
    : [];

  return { clients: [client], plans: [plan], routines: [routine], routineExercises, setResults: [] };
}

function buildManyFixture(todayStr: string, locale: Locale): StressSeedPayload {
  const clients: Client[] = Array.from({ length: 220 }, (_, i) => ({
    id: `stress_many_${i + 1}`,
    name: `Atleta ${String(i + 1).padStart(3, '0')} - ${i % 2 === 0 ? 'Elena Torres' : 'Mateo Rojas'}`,
    email: `athlete${i + 1}@venefit.app`,
    phone: '',
    goal: locale === 'es' ? `Bloque hipertrofia #${i + 1}` : `Hypertrophy block #${i + 1}`,
    current_weight: 60 + (i % 35),
    height: 160 + (i % 30),
    notes: '',
    created: new Date(Date.now() - i * 3_600_000).toISOString()
  }));

  const first = clients[0];
  if (!first) return { clients: [], plans: [], routines: [], routineExercises: [], setResults: [] };
  const one = buildOneFixture(todayStr, locale);
  const firstRoutine = one.routines[0];
  const firstPlan = one.plans[0];
  return {
    clients,
    plans: firstPlan ? [{ ...firstPlan, client_id: first.id }] : [],
    routines: firstRoutine ? [{ ...firstRoutine, client_id: first.id }] : [],
    routineExercises: one.routineExercises,
    setResults: []
  };
}

export function buildStressFixture(mode: StressMode, locale: Locale): StressSeedPayload {
  const todayStr = formatDateISO(new Date());
  if (mode === 'empty') {
    return { clients: [], plans: [], routines: [], routineExercises: [], setResults: [] };
  }
  if (mode === 'one') return buildOneFixture(todayStr, locale);
  if (mode === 'many') return buildManyFixture(todayStr, locale);
  return buildWorstFixture(todayStr, locale);
}
