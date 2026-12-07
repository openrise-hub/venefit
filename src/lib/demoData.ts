import {
  Client,
  ClientPlan,
  DayRoutine,
  ExerciseSetResult,
  RoutineExercise,
  TrainerUser,
  TrainingTechnique,
  WeightUnit
} from '../types';
import { DEFAULT_EXERCISES } from './exerciseCatalog';
import { formatDateISO } from './utils';

export const DEMO_STORAGE_KEYS = {
  DEV_MODE: 'venefit_dev_mode',
  SEED_MODE: 'venefit_demo_seed_mode',
  CLIENTS: 'venefit_mock_clients',
  PLANS: 'venefit_mock_plans',
  ROUTINES: 'venefit_mock_routines',
  ROUTINE_EXERCISES: 'venefit_mock_routine_exercises',
  SET_RESULTS: 'venefit_mock_set_results'
} as const;

export type DemoSeedMode = 'populated' | 'empty';

export const DEMO_TRAINER: TrainerUser = {
  id: 'trainer_demo_001',
  email: 'carlos@venefit.app',
  name: 'Carlos Gómez'
};

const EXERCISE_BY_ID = new Map(DEFAULT_EXERCISES.map((ex) => [ex.id, ex]));

function daysAgoIso(days: number): string {
  return new Date(Date.now() - days * 86_400_000).toISOString();
}

function offsetDateIso(base: Date, deltaDays: number): string {
  const next = new Date(base);
  next.setDate(next.getDate() + deltaDays);
  return formatDateISO(next);
}

interface SeedExSpec {
  id: string;
  ex: string;
  sets: number;
  reps: string;
  rir: number;
  rest: number;
  weight: number;
  unit?: WeightUnit;
  group?: string;
  technique?: TrainingTechnique;
  notes?: string;
}

function buildRoutineExercises(routineId: string, specs: readonly SeedExSpec[]): RoutineExercise[] {
  return specs.map((spec, idx) => ({
    id: spec.id,
    routine_id: routineId,
    exercise_id: spec.ex,
    sort_order: idx + 1,
    group_tag: spec.group ?? '',
    technique: spec.technique ?? 'straight',
    notes: spec.notes ?? '',
    target_sets: spec.sets,
    target_reps: spec.reps,
    target_rir: spec.rir,
    target_rest_sec: spec.rest,
    target_weight: spec.weight,
    weight_unit: spec.unit ?? 'kg',
    expandedExercise: EXERCISE_BY_ID.get(spec.ex)
  }));
}

function buildSets(
  reId: string,
  date: string,
  rows: ReadonlyArray<readonly [reps: number, weight: number, rir: number]>
): ExerciseSetResult[] {
  return rows.map(([completed_reps, weight_used, actual_rir], idx) => ({
    id: `set_${reId}_${idx + 1}`,
    routine_exercise_id: reId,
    date,
    set_number: idx + 1,
    set_type: 'normal',
    completed_reps,
    weight_used,
    weight_unit: 'kg',
    actual_rir,
    drop_details: [],
    completed: true
  }));
}

export function generateDemoSeedData() {
  const today = new Date();
  const todayStr = formatDateISO(today);
  const start = offsetDateIso(today, -14);
  const end = offsetDateIso(today, 21);

  const clients: Client[] = [
    {
      id: 'client_demo_1',
      name: 'Alejandro Silva',
      email: 'alejandro.silva@ejemplo.com',
      phone: '+34 612 345 678',
      goal: 'Hipertrofia Muscular y Fuerza (Torso)',
      current_weight: 78.5,
      height: 178,
      notes: 'Objetivo: progresar en banca y ganar masa en hombros. Calentar manguito rotador.',
      created: daysAgoIso(30)
    },
    {
      id: 'client_demo_2',
      name: 'Mariana Rodríguez',
      email: 'mariana.rodriguez@ejemplo.com',
      phone: '+34 698 765 432',
      goal: 'Tonificación, Glúteo e Isquios',
      current_weight: 61.2,
      height: 165,
      notes: 'Mesociclo enfocado en tren inferior y cadena posterior.',
      created: daysAgoIso(20)
    },
    {
      id: 'client_demo_3',
      name: 'David Méndez',
      email: 'david.mendez@ejemplo.com',
      phone: '+34 655 112 233',
      goal: 'Acondicionamiento Funcional y Resistencia',
      current_weight: 84,
      height: 182,
      notes: 'Preparación para circuito funcional.',
      created: daysAgoIso(10)
    }
  ];

  const plans: ClientPlan[] = [
    { id: 'plan_demo_alejandro', client_id: 'client_demo_1', name: 'Mesociclo Hipertrofia PPL', start_date: start, end_date: end, notes: 'Progresión semanal 2.5% en básicos.', created: daysAgoIso(14) },
    { id: 'plan_demo_mariana', client_id: 'client_demo_2', name: 'Tren Inferior y Glúteo Pro', start_date: start, end_date: end, notes: 'Prioridad en cadena posterior.', created: daysAgoIso(14) }
  ];

  const routines: DayRoutine[] = [];
  const routineExercises: RoutineExercise[] = [];
  const setResults: ExerciseSetResult[] = [];

  for (let offset = -3; offset <= 7; offset++) {
    const d = new Date(today);
    d.setDate(today.getDate() + offset);
    const dateStr = formatDateISO(d);
    const dow = d.getDay();

    if ([1, 3, 5].includes(dow) || offset === 0) {
      const rId = `routine_c1_${dateStr}`;
      const isPush = dow === 1 || offset === 0;
      const isPull = dow === 3 && offset !== 0;

      routines.push({
        id: rId,
        plan_id: 'plan_demo_alejandro',
        client_id: 'client_demo_1',
        date: dateStr,
        day_of_week: dow,
        routine_name: isPush ? 'Empuje (Pecho, Hombro, Tríceps)' : isPull ? 'Tracción (Espalda y Bíceps)' : 'Pierna Completa',
        muscle_groups: isPush ? ['Pectoral', 'Hombro', 'Tríceps'] : isPull ? ['Espalda', 'Bíceps'] : ['Cuádriceps', 'Isquiotibiales', 'Glúteo']
      });

      const specs: SeedExSpec[] = isPush
        ? [
            { id: `re_${rId}_1`, ex: 'ex_001', sets: 4, reps: '8-10', rir: 2, rest: 120, weight: 80, notes: 'Bajada controlada 2 s, pausa leve en el pecho.' },
            { id: `re_${rId}_2`, ex: 'ex_003', sets: 3, reps: '10-12', rir: 1, rest: 90, weight: 30, group: 'A', technique: 'superset', notes: 'Superserie con aperturas en polea.' },
            { id: `re_${rId}_3`, ex: 'ex_006', sets: 3, reps: '12-15', rir: 1, rest: 60, weight: 15, group: 'A', technique: 'superset', notes: 'Sin descanso desde el press inclinado.' },
            { id: `re_${rId}_4`, ex: 'ex_011', sets: 3, reps: '12-15', rir: 1, rest: 60, weight: 12, technique: 'dropset', notes: 'Drop set en la última serie reduciendo 30%.' },
            { id: `re_${rId}_5`, ex: 'ex_039', sets: 3, reps: '12-15', rir: 1, rest: 60, weight: 25 }
          ]
        : isPull
        ? [
            { id: `re_${rId}_1`, ex: 'ex_020', sets: 4, reps: '8-10', rir: 2, rest: 120, weight: 65, notes: 'Pecho arriba y tracción hacia clavícula.' },
            { id: `re_${rId}_2`, ex: 'ex_017', sets: 4, reps: '8-10', rir: 2, rest: 120, weight: 70 },
            { id: `re_${rId}_3`, ex: 'ex_029', sets: 3, reps: '10-12', rir: 1, rest: 60, weight: 14 }
          ]
        : [
            { id: `re_${rId}_1`, ex: 'ex_055', sets: 4, reps: '6-8', rir: 2, rest: 180, weight: 100 },
            { id: `re_${rId}_2`, ex: 'ex_070', sets: 3, reps: '8-10', rir: 2, rest: 120, weight: 85 }
          ];

      routineExercises.push(...buildRoutineExercises(rId, specs));
      if (offset === 0 && isPush) {
        setResults.push(...buildSets(`re_${rId}_1`, todayStr, [[10, 80, 2], [9, 80, 1]]));
      } else if (offset < 0 && isPush) {
        setResults.push(
          ...buildSets(`re_${rId}_1`, dateStr, [[10, 77.5, 2], [10, 77.5, 2], [9, 77.5, 1], [8, 77.5, 1]]),
          ...buildSets(`re_${rId}_2`, dateStr, [[12, 28, 2], [11, 28, 1], [10, 28, 1]]),
          ...buildSets(`re_${rId}_5`, dateStr, [[15, 22.5, 2], [14, 22.5, 1], [13, 22.5, 1]])
        );
      }
    }

    if ([2, 4, 6].includes(dow) || offset === 0) {
      const rId = `routine_c2_${dateStr}`;
      routines.push({
        id: rId,
        plan_id: 'plan_demo_mariana',
        client_id: 'client_demo_2',
        date: dateStr,
        day_of_week: dow,
        routine_name: 'Glúteo e Isquios (Enfoque Posterior)',
        muscle_groups: ['Glúteo', 'Isquiotibiales']
      });
      routineExercises.push(
        ...buildRoutineExercises(rId, [
          { id: `re_${rId}_1`, ex: 'ex_081', sets: 4, reps: '10-12', rir: 1, rest: 120, weight: 70, notes: 'Pausa de 1 segundo arriba.' },
          { id: `re_${rId}_2`, ex: 'ex_070', sets: 3, reps: '10-12', rir: 2, rest: 90, weight: 50 }
        ])
      );
    }
  }

  return { clients, plans, routines, routineExercises, setResults };
}

export function initDemoStorage(force = false, mode: DemoSeedMode = 'populated'): void {
  const existing = localStorage.getItem(DEMO_STORAGE_KEYS.CLIENTS);
  if (!force && existing) return;

  localStorage.setItem(DEMO_STORAGE_KEYS.DEV_MODE, 'true');
  localStorage.setItem(DEMO_STORAGE_KEYS.SEED_MODE, mode);

  if (mode === 'empty') {
    localStorage.setItem(DEMO_STORAGE_KEYS.CLIENTS, '[]');
    localStorage.setItem(DEMO_STORAGE_KEYS.PLANS, '[]');
    localStorage.setItem(DEMO_STORAGE_KEYS.ROUTINES, '[]');
    localStorage.setItem(DEMO_STORAGE_KEYS.ROUTINE_EXERCISES, '[]');
    localStorage.setItem(DEMO_STORAGE_KEYS.SET_RESULTS, '[]');
    return;
  }

  const data = generateDemoSeedData();
  localStorage.setItem(DEMO_STORAGE_KEYS.CLIENTS, JSON.stringify(data.clients));
  localStorage.setItem(DEMO_STORAGE_KEYS.PLANS, JSON.stringify(data.plans));
  localStorage.setItem(DEMO_STORAGE_KEYS.ROUTINES, JSON.stringify(data.routines));
  localStorage.setItem(DEMO_STORAGE_KEYS.ROUTINE_EXERCISES, JSON.stringify(data.routineExercises));
  localStorage.setItem(DEMO_STORAGE_KEYS.SET_RESULTS, JSON.stringify(data.setResults));
}

export function resetDemoDataToPopulated(): void {
  initDemoStorage(true, 'populated');
}

export function resetDemoDataToEmpty(): void {
  initDemoStorage(true, 'empty');
}

export function getDemoSeedMode(): DemoSeedMode {
  return (localStorage.getItem(DEMO_STORAGE_KEYS.SEED_MODE) as DemoSeedMode) || 'populated';
}
