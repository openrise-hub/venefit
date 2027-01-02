import type {
  BodyMeasurement,
  Client,
  ClientPlan,
  DayRoutine,
  Exercise,
  ExerciseSetResult,
  ProgramTemplate,
  ProgressPhoto,
  RoutineExercise,
  SessionCheckin,
  TrainerUser,
  TrainingTechnique,
  WeightUnit
} from '../types';
import { type DemoSeedMeta, shouldRefreshDemoSeed } from './demoSeedMeta';
import { DEFAULT_EXERCISES } from './exerciseCatalog';
import { getLocale, type Locale } from './i18n';
import { readJson, readString, writeJson, writeString } from './storage';
import { buildStressFixture, readStressMode } from './stressFixtures';
import { formatDateISO } from './utils';

export const DEMO_STORAGE_KEYS = {
  DEV_MODE: 'venefit_dev_mode',
  SEED_MODE: 'venefit_demo_seed_mode',
  SEED_META: 'venefit_demo_seed_meta',
  CLIENTS: 'venefit_mock_clients',
  PLANS: 'venefit_mock_plans',
  ROUTINES: 'venefit_mock_routines',
  ROUTINE_EXERCISES: 'venefit_mock_routine_exercises',
  SET_RESULTS: 'venefit_mock_set_results',
  MEASUREMENTS: 'venefit_mock_measurements',
  PHOTOS: 'venefit_mock_photos',
  CHECKINS: 'venefit_mock_checkins',
  CUSTOM_EXERCISES: 'venefit_mock_custom_exercises',
  TEMPLATES: 'venefit_mock_templates',
  SHARE_LINKS: 'venefit_mock_share_links'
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
  slot: number;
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

interface DayTemplate {
  name: string;
  muscles: string[];
  specs: readonly SeedExSpec[];
}

const PPL_TEMPLATES_BY_LOCALE: Record<Locale, Record<'push' | 'pull' | 'legs', DayTemplate>> = {
  es: {
    push: {
      name: 'Empuje (Pecho, Hombro, Tríceps)',
      muscles: ['Pectoral', 'Hombro', 'Tríceps'],
      specs: [
        { slot: 1, ex: 'ex_001', sets: 4, reps: '8-10', rir: 2, rest: 120, weight: 80, notes: 'Bajada controlada 2 s, pausa leve en el pecho.' },
        { slot: 2, ex: 'ex_003', sets: 3, reps: '10-12', rir: 1, rest: 90, weight: 30, group: 'A', technique: 'superset', notes: 'Superserie con aperturas en polea.' },
        { slot: 3, ex: 'ex_006', sets: 3, reps: '12-15', rir: 1, rest: 60, weight: 15, group: 'A', technique: 'superset', notes: 'Sin descanso desde el press inclinado.' },
        { slot: 4, ex: 'ex_011', sets: 3, reps: '12-15', rir: 1, rest: 60, weight: 12, technique: 'dropset', notes: 'Drop set en la última serie reduciendo 30%.' },
        { slot: 5, ex: 'ex_039', sets: 3, reps: '12-15', rir: 1, rest: 60, weight: 25 }
      ]
    },
    pull: {
      name: 'Tracción (Espalda y Bíceps)',
      muscles: ['Espalda', 'Bíceps'],
      specs: [
        { slot: 1, ex: 'ex_020', sets: 4, reps: '8-10', rir: 2, rest: 120, weight: 65, notes: 'Pecho arriba y tracción hacia clavícula.' },
        { slot: 2, ex: 'ex_017', sets: 4, reps: '8-10', rir: 2, rest: 120, weight: 70 },
        { slot: 3, ex: 'ex_029', sets: 3, reps: '10-12', rir: 1, rest: 60, weight: 14 }
      ]
    },
    legs: {
      name: 'Pierna Completa',
      muscles: ['Cuádriceps', 'Isquiotibiales', 'Glúteo'],
      specs: [
        { slot: 1, ex: 'ex_055', sets: 4, reps: '6-8', rir: 2, rest: 180, weight: 100 },
        { slot: 2, ex: 'ex_070', sets: 3, reps: '8-10', rir: 2, rest: 120, weight: 85 }
      ]
    }
  },
  en: {
    push: {
      name: 'Push (Chest, Shoulders, Triceps)',
      muscles: ['Pectoral', 'Hombro', 'Tríceps'],
      specs: [
        { slot: 1, ex: 'ex_001', sets: 4, reps: '8-10', rir: 2, rest: 120, weight: 80, notes: 'Controlled 2s eccentric, brief pause on chest.' },
        { slot: 2, ex: 'ex_003', sets: 3, reps: '10-12', rir: 1, rest: 90, weight: 30, group: 'A', technique: 'superset', notes: 'Superset directly into cable press.' },
        { slot: 3, ex: 'ex_006', sets: 3, reps: '12-15', rir: 1, rest: 60, weight: 15, group: 'A', technique: 'superset', notes: 'Zero rest after dumbbell flyes.' },
        { slot: 4, ex: 'ex_011', sets: 3, reps: '12-15', rir: 1, rest: 60, weight: 12, technique: 'dropset', notes: 'Drop set on final set reducing load by 30%.' },
        { slot: 5, ex: 'ex_039', sets: 3, reps: '12-15', rir: 1, rest: 60, weight: 25 }
      ]
    },
    pull: {
      name: 'Pull (Back & Biceps)',
      muscles: ['Espalda', 'Bíceps'],
      specs: [
        { slot: 1, ex: 'ex_020', sets: 4, reps: '8-10', rir: 2, rest: 120, weight: 65, notes: 'Chest tall, drive elbow toward hip.' },
        { slot: 2, ex: 'ex_017', sets: 4, reps: '8-10', rir: 2, rest: 120, weight: 70 },
        { slot: 3, ex: 'ex_029', sets: 3, reps: '10-12', rir: 1, rest: 60, weight: 14 }
      ]
    },
    legs: {
      name: 'Full Lower Body',
      muscles: ['Cuádriceps', 'Isquiotibiales', 'Glúteo'],
      specs: [
        { slot: 1, ex: 'ex_055', sets: 4, reps: '6-8', rir: 2, rest: 180, weight: 100 },
        { slot: 2, ex: 'ex_070', sets: 3, reps: '8-10', rir: 2, rest: 120, weight: 85 }
      ]
    }
  }
};

const MARIANA_TEMPLATE_BY_LOCALE: Record<Locale, DayTemplate> = {
  es: {
    name: 'Glúteo e Isquios (Enfoque Posterior)',
    muscles: ['Glúteo', 'Isquiotibiales'],
    specs: [
      { slot: 1, ex: 'ex_081', sets: 4, reps: '10-12', rir: 1, rest: 120, weight: 70, notes: 'Pausa de 1 segundo arriba.' },
      { slot: 2, ex: 'ex_070', sets: 3, reps: '10-12', rir: 2, rest: 90, weight: 50 }
    ]
  },
  en: {
    name: 'Glutes & Hamstrings (Posterior Focus)',
    muscles: ['Glúteo', 'Isquiotibiales'],
    specs: [
      { slot: 1, ex: 'ex_081', sets: 4, reps: '10-12', rir: 1, rest: 120, weight: 70, notes: '1-second pause at full hip lockout.' },
      { slot: 2, ex: 'ex_070', sets: 3, reps: '10-12', rir: 2, rest: 90, weight: 50 }
    ]
  }
};

function buildRoutineExercises(routineId: string, specs: readonly SeedExSpec[]): RoutineExercise[] {
  return specs.map((spec, idx) => ({
    id: `re_${routineId}_${spec.slot}`,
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

function resolvePplKind(dow: number, offset: number): 'push' | 'pull' | 'legs' {
  if (dow === 1 || offset === 0) return 'push';
  if (dow === 3) return 'pull';
  return 'legs';
}

function seedPushSets(rId: string, dateStr: string, offset: number): ExerciseSetResult[] {
  if (offset === 0) {
    return buildSets(`re_${rId}_1`, dateStr, [[10, 80, 2], [9, 80, 1]]);
  }
  if (offset < 0) {
    return [
      ...buildSets(`re_${rId}_1`, dateStr, [[10, 77.5, 2], [10, 77.5, 2], [9, 77.5, 1], [8, 77.5, 1]]),
      ...buildSets(`re_${rId}_2`, dateStr, [[12, 28, 2], [11, 28, 1], [10, 28, 1]]),
      ...buildSets(`re_${rId}_5`, dateStr, [[15, 22.5, 2], [14, 22.5, 1], [13, 22.5, 1]])
    ];
  }
  return [];
}

function buildDemoClients(locale: Locale): Client[] {
  const isEn = locale === 'en';
  return [
    {
      id: 'client_demo_1',
      name: 'Alejandro Silva',
      email: 'alejandro.silva@venefit.app',
      phone: '+34 612 345 678',
      goal: isEn ? 'Upper Hypertrophy & Pressing Strength' : 'Hipertrofia Muscular y Fuerza (Torso)',
      current_weight: 78.5,
      height: 178,
      notes: isEn
        ? 'Focus: bench progression and shoulder hypertrophy. Warm up rotator cuff.'
        : 'Objetivo: progresar en banca y ganar masa en hombros. Calentar manguito rotador.',
      created: daysAgoIso(30)
    },
    {
      id: 'client_demo_2',
      name: 'Mariana Rodríguez',
      email: 'mariana.rodriguez@venefit.app',
      phone: '+34 698 765 432',
      goal: isEn ? 'Lower Body, Glutes & Hamstrings' : 'Tonificación, Glúteo e Isquios',
      current_weight: 61.2,
      height: 165,
      notes: isEn
        ? 'Mesocycle focused on lower-body strength and posterior chain.'
        : 'Mesociclo enfocado en tren inferior y cadena posterior.',
      created: daysAgoIso(20)
    },
    {
      id: 'client_demo_3',
      name: 'David Méndez',
      email: 'david.mendez@venefit.app',
      phone: '+34 655 112 233',
      goal: isEn ? 'Functional Conditioning & Endurance' : 'Acondicionamiento Funcional y Resistencia',
      current_weight: 84,
      height: 182,
      notes: isEn ? 'Preparing for hybrid strength circuit.' : 'Preparación para circuito funcional.',
      created: daysAgoIso(10)
    }
  ];
}

function buildDemoPlans(locale: Locale, start: string, end: string): ClientPlan[] {
  const isEn = locale === 'en';
  return [
    {
      id: 'plan_demo_alejandro',
      client_id: 'client_demo_1',
      name: isEn ? 'PPL Hypertrophy Mesocycle' : 'Mesociclo Hipertrofia PPL',
      start_date: start,
      end_date: end,
      notes: isEn ? '2.5% weekly progression on compound lifts.' : 'Progresión semanal 2.5% en básicos.',
      created: daysAgoIso(14)
    },
    {
      id: 'plan_demo_mariana',
      client_id: 'client_demo_2',
      name: isEn ? 'Lower Body & Glutes Pro' : 'Tren Inferior y Glúteo Pro',
      start_date: start,
      end_date: end,
      notes: isEn ? 'Posterior chain priority.' : 'Prioridad en cadena posterior.',
      created: daysAgoIso(14)
    }
  ];
}

function buildDemoMeasurements(today: Date, locale: Locale): BodyMeasurement[] {
  const isEn = locale === 'en';
  const d42 = offsetDateIso(today, -42);
  const d21 = offsetDateIso(today, -21);
  const d0 = formatDateISO(today);
  return [
    {
      id: 'bm_demo_a_3',
      client_id: 'client_demo_1',
      date: d0,
      weight: 78.5,
      weight_unit: 'kg',
      body_fat_pct: 13.8,
      neck: 39.2,
      shoulders: 123.5,
      chest: 104.0,
      waist: 81.5,
      hips: 97.5,
      left_arm: 38.2,
      right_arm: 38.5,
      left_thigh: 59.0,
      right_thigh: 59.3,
      left_calf: 38.0,
      right_calf: 38.1,
      length_unit: 'cm',
      notes: isEn ? 'Morning check-in, fasted.' : 'Medición matutina en ayunas.',
      created: daysAgoIso(0)
    },
    {
      id: 'bm_demo_a_2',
      client_id: 'client_demo_1',
      date: d21,
      weight: 79.4,
      weight_unit: 'kg',
      body_fat_pct: 14.6,
      neck: 39.0,
      shoulders: 122.4,
      chest: 103.0,
      waist: 83.0,
      hips: 98.2,
      left_arm: 37.8,
      right_arm: 38.0,
      left_thigh: 58.6,
      right_thigh: 58.8,
      left_calf: 37.9,
      right_calf: 38.0,
      length_unit: 'cm',
      notes: isEn ? 'Mid-block check-in.' : 'Control mitad de mesociclo.',
      created: daysAgoIso(21)
    },
    {
      id: 'bm_demo_a_1',
      client_id: 'client_demo_1',
      date: d42,
      weight: 80.6,
      weight_unit: 'kg',
      body_fat_pct: 15.8,
      neck: 39.0,
      shoulders: 121.2,
      chest: 101.8,
      waist: 85.2,
      hips: 99.4,
      left_arm: 37.2,
      right_arm: 37.5,
      left_thigh: 58.0,
      right_thigh: 58.2,
      left_calf: 37.8,
      right_calf: 37.9,
      length_unit: 'cm',
      notes: isEn ? 'Initial baseline measurements.' : 'Medidas iniciales de referencia.',
      created: daysAgoIso(42)
    },
    {
      id: 'bm_demo_m_2',
      client_id: 'client_demo_2',
      date: d0,
      weight: 61.2,
      weight_unit: 'kg',
      body_fat_pct: 21.4,
      neck: null,
      shoulders: 100.5,
      chest: 89.0,
      waist: 68.0,
      hips: 98.5,
      left_arm: 29.0,
      right_arm: 29.2,
      left_thigh: 56.4,
      right_thigh: 56.6,
      left_calf: 35.2,
      right_calf: 35.3,
      length_unit: 'cm',
      notes: isEn ? 'Lower-body block progress.' : 'Progreso bloque tren inferior.',
      created: daysAgoIso(0)
    },
    {
      id: 'bm_demo_m_1',
      client_id: 'client_demo_2',
      date: d21,
      weight: 61.8,
      weight_unit: 'kg',
      body_fat_pct: 22.3,
      neck: null,
      shoulders: 99.8,
      chest: 88.5,
      waist: 69.6,
      hips: 97.4,
      left_arm: 28.8,
      right_arm: 28.9,
      left_thigh: 55.6,
      right_thigh: 55.8,
      left_calf: 35.0,
      right_calf: 35.1,
      length_unit: 'cm',
      notes: isEn ? 'Starting measurements.' : 'Medidas iniciales.',
      created: daysAgoIso(21)
    }
  ];
}

function specToBlueprintExercise(spec: SeedExSpec) {
  const meta = EXERCISE_BY_ID.get(spec.ex);
  return {
    exercise_id: spec.ex,
    name: meta ? meta.name : spec.ex,
    primary_muscle: meta ? meta.primary_muscle : undefined,
    muscle_groups: meta ? meta.muscle_groups : [],
    modality: meta ? meta.modality : undefined,
    group_tag: spec.group ?? '',
    technique: spec.technique ?? 'straight',
    notes: spec.notes ?? '',
    target_sets: spec.sets,
    target_reps: spec.reps,
    target_rir: spec.rir,
    target_rest_sec: spec.rest,
    target_weight: spec.weight,
    weight_unit: spec.unit ?? 'kg'
  };
}

function buildDemoTemplates(locale: Locale, ppl: Record<'push' | 'pull' | 'legs', DayTemplate>): ProgramTemplate[] {
  const dayConfig = (tpl: DayTemplate) => ({
    routineName: tpl.name,
    muscleGroups: tpl.muscles,
    exercises: tpl.specs.map(specToBlueprintExercise)
  });
  return [
    {
      id: 'tpl_demo_ppl',
      name: locale === 'en' ? '3-Day Push / Pull / Legs' : 'Empuje / Tracción / Pierna (3 días)',
      description:
        locale === 'en'
          ? 'Balanced 3-day hypertrophy split ready to customize.'
          : 'División balanceada de 3 días para hipertrofia lista para adaptar.',
      selectedDaysOfWeek: [1, 3, 5],
      dayRoutinesConfig: { 1: dayConfig(ppl.push), 3: dayConfig(ppl.pull), 5: dayConfig(ppl.legs) },
      created: daysAgoIso(10)
    }
  ];
}

export function generateDemoSeedData(locale: Locale = getLocale()) {
  const today = new Date();
  const start = offsetDateIso(today, -14);
  const end = offsetDateIso(today, 21);
  const pplTemplates = PPL_TEMPLATES_BY_LOCALE[locale];
  const marianaTemplate = MARIANA_TEMPLATE_BY_LOCALE[locale];

  const clients = buildDemoClients(locale);
  const plans = buildDemoPlans(locale, start, end);
  const measurements = buildDemoMeasurements(today, locale);
  const photos: ProgressPhoto[] = [];
  const checkins: SessionCheckin[] = [
    {
      id: 'chk_demo_a_today',
      client_id: 'client_demo_1',
      date: formatDateISO(today),
      sleep_score: 4,
      energy_score: 4,
      soreness_score: 2,
      session_rpe: 8,
      notes: locale === 'en' ? 'Felt strong on warm-up sets.' : 'Buenas sensaciones desde el calentamiento.',
      updated_at: daysAgoIso(0)
    }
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
      const kind = resolvePplKind(dow, offset);
      const tpl = pplTemplates[kind];
      routines.push({
        id: rId,
        plan_id: 'plan_demo_alejandro',
        client_id: 'client_demo_1',
        date: dateStr,
        day_of_week: dow,
        routine_name: tpl.name,
        muscle_groups: tpl.muscles
      });
      routineExercises.push(...buildRoutineExercises(rId, tpl.specs));
      if (kind === 'push') setResults.push(...seedPushSets(rId, dateStr, offset));
    }

    if ([2, 4, 6].includes(dow) || offset === 0) {
      const rId = `routine_c2_${dateStr}`;
      routines.push({
        id: rId,
        plan_id: 'plan_demo_mariana',
        client_id: 'client_demo_2',
        date: dateStr,
        day_of_week: dow,
        routine_name: marianaTemplate.name,
        muscle_groups: marianaTemplate.muscles
      });
      routineExercises.push(...buildRoutineExercises(rId, marianaTemplate.specs));
    }
  }

  const customExercises: Exercise[] = [];
  const templates = buildDemoTemplates(locale, pplTemplates);

  return { clients, plans, routines, routineExercises, setResults, measurements, photos, checkins, customExercises, templates };
}

export function markDemoDirty(): void {
  const existing = readJson<DemoSeedMeta | null>(DEMO_STORAGE_KEYS.SEED_META, null);
  const meta: DemoSeedMeta = {
    date: existing?.date ?? formatDateISO(new Date()),
    locale: existing?.locale ?? getLocale(),
    dirty: true
  };
  writeJson(DEMO_STORAGE_KEYS.SEED_META, meta);
}

export function initDemoStorage(force = false, mode: DemoSeedMode = 'populated'): boolean {
  const currentLocale = getLocale();
  const todayStr = formatDateISO(new Date());
  const stressMode = readStressMode();
  if (stressMode) {
    writeString(DEMO_STORAGE_KEYS.DEV_MODE, 'true');
    writeString(DEMO_STORAGE_KEYS.SEED_MODE, stressMode === 'empty' ? 'empty' : 'populated');
    const data = buildStressFixture(stressMode, currentLocale);
    writeJson(DEMO_STORAGE_KEYS.CLIENTS, data.clients);
    writeJson(DEMO_STORAGE_KEYS.PLANS, data.plans);
    writeJson(DEMO_STORAGE_KEYS.ROUTINES, data.routines);
    writeJson(DEMO_STORAGE_KEYS.ROUTINE_EXERCISES, data.routineExercises);
    writeJson(DEMO_STORAGE_KEYS.SET_RESULTS, data.setResults);
    writeJson(DEMO_STORAGE_KEYS.MEASUREMENTS, []);
    writeJson(DEMO_STORAGE_KEYS.PHOTOS, []);
    writeJson(DEMO_STORAGE_KEYS.CHECKINS, []);
    writeJson(DEMO_STORAGE_KEYS.CUSTOM_EXERCISES, []);
    writeJson(DEMO_STORAGE_KEYS.TEMPLATES, []);
    writeJson(DEMO_STORAGE_KEYS.SHARE_LINKS, {});
    writeJson(DEMO_STORAGE_KEYS.SEED_META, { date: todayStr, locale: currentLocale, dirty: true });
    return true;
  }

  const hasClients = Boolean(readString(DEMO_STORAGE_KEYS.CLIENTS));
  const meta = readJson<DemoSeedMeta | null>(DEMO_STORAGE_KEYS.SEED_META, null);
  if (!force && hasClients && !shouldRefreshDemoSeed(meta, todayStr, currentLocale)) {
    return false;
  }

  writeString(DEMO_STORAGE_KEYS.DEV_MODE, 'true');
  writeString(DEMO_STORAGE_KEYS.SEED_MODE, mode);

  const data = mode === 'empty'
    ? { clients: [], plans: [], routines: [], routineExercises: [], setResults: [], measurements: [], photos: [], checkins: [], customExercises: [], templates: [] }
    : generateDemoSeedData(currentLocale);

  writeJson(DEMO_STORAGE_KEYS.CLIENTS, data.clients);
  writeJson(DEMO_STORAGE_KEYS.PLANS, data.plans);
  writeJson(DEMO_STORAGE_KEYS.ROUTINES, data.routines);
  writeJson(DEMO_STORAGE_KEYS.ROUTINE_EXERCISES, data.routineExercises);
  writeJson(DEMO_STORAGE_KEYS.SET_RESULTS, data.setResults);
  writeJson(DEMO_STORAGE_KEYS.MEASUREMENTS, data.measurements);
  writeJson(DEMO_STORAGE_KEYS.PHOTOS, data.photos);
  writeJson(DEMO_STORAGE_KEYS.CHECKINS, data.checkins);
  writeJson(DEMO_STORAGE_KEYS.CUSTOM_EXERCISES, data.customExercises);
  writeJson(DEMO_STORAGE_KEYS.TEMPLATES, data.templates);
  writeJson(DEMO_STORAGE_KEYS.SHARE_LINKS, {});
  writeJson(DEMO_STORAGE_KEYS.SEED_META, { date: todayStr, locale: currentLocale, dirty: false });
  return true;
}

export function resetDemoDataToPopulated(): void {
  initDemoStorage(true, 'populated');
}

export function resetDemoDataToEmpty(): void {
  initDemoStorage(true, 'empty');
}

export function getDemoSeedMode(): DemoSeedMode {
  return readString(DEMO_STORAGE_KEYS.SEED_MODE) === 'empty' ? 'empty' : 'populated';
}
