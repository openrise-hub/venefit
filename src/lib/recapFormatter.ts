import type { MeasurementComparisonRow, MeasurementMetricKey } from '../../shared/progress.ts';
import type { Locale } from './i18n.ts';

const METRIC_LABELS: Record<Locale, Record<MeasurementMetricKey, string>> = {
  es: {
    weight: 'Peso',
    body_fat_pct: 'Grasa corporal',
    neck: 'Cuello',
    shoulders: 'Hombros',
    chest: 'Pecho',
    waist: 'Cintura',
    hips: 'Cadera',
    left_arm: 'Brazo izq.',
    right_arm: 'Brazo der.',
    left_thigh: 'Muslo izq.',
    right_thigh: 'Muslo der.',
    left_calf: 'Pantorrilla izq.',
    right_calf: 'Pantorrilla der.'
  },
  en: {
    weight: 'Weight',
    body_fat_pct: 'Body fat',
    neck: 'Neck',
    shoulders: 'Shoulders',
    chest: 'Chest',
    waist: 'Waist',
    hips: 'Hips',
    left_arm: 'Left arm',
    right_arm: 'Right arm',
    left_thigh: 'Left thigh',
    right_thigh: 'Right thigh',
    left_calf: 'Left calf',
    right_calf: 'Right calf'
  }
};

export interface DailyRecapExerciseItem {
  name: string;
  targetSets: number;
  targetReps: string;
  loggedSets: Array<{ weight: number; unit: string; reps: number; completed: boolean }>;
}

export function formatDailySessionRecap(input: {
  clientName?: string;
  dateStr: string;
  routineName: string;
  exercises: readonly DailyRecapExerciseItem[];
  completedSets: number;
  totalSets: number;
  totalVolumeKg: number;
  locale: Locale;
}): string {
  const isEn = input.locale === 'en';
  const header = input.clientName
    ? `${input.clientName} - ${input.routineName} (${input.dateStr})`
    : `${input.routineName} (${input.dateStr})`;

  const lines: string[] = [header, ''];
  for (const [idx, ex] of input.exercises.entries()) {
    const done = ex.loggedSets.filter((s) => s.completed);
    if (done.length > 0) {
      const setsText = done.map((s) => `${s.weight}${s.unit} x ${s.reps}`).join(', ');
      lines.push(`${idx + 1}. ${ex.name}: ${setsText}`);
    } else {
      lines.push(`${idx + 1}. ${ex.name}: ${ex.targetSets}x${ex.targetReps}`);
    }
  }

  lines.push('');
  const setsLine = isEn
    ? `Sets: ${input.completedSets}/${input.totalSets}`
    : `Series: ${input.completedSets}/${input.totalSets}`;
  const volSuffix = input.totalVolumeKg > 0 ? ` | Vol: ${input.totalVolumeKg} kg` : '';
  lines.push(`${setsLine}${volSuffix}`);
  return lines.join('\n');
}

export interface WeeklyRecapDayItem {
  dateStr: string;
  dayName: string;
  routineName: string | null;
  exercises: Array<{ name: string; targetSets: number; targetReps: string }>;
}

function formatRecapHeading(baseEs: string, baseEn: string, clientName: string | undefined, locale: Locale): string {
  const base = locale === 'en' ? baseEn : baseEs;
  return clientName ? `${base} - ${clientName}` : base;
}

export function formatWeeklyPlanRecap(input: {
  clientName?: string;
  days: readonly WeeklyRecapDayItem[];
  locale: Locale;
}): string {
  const title = formatRecapHeading('Plan Semanal', 'Weekly Plan', input.clientName, input.locale);

  const lines: string[] = [title, ''];
  for (const day of input.days) {
    if (!day.routineName) continue;
    lines.push(`${day.dayName} (${day.dateStr}): ${day.routineName}`);
    for (const ex of day.exercises) {
      lines.push(`  - ${ex.name} (${ex.targetSets}x${ex.targetReps})`);
    }
    lines.push('');
  }
  return lines.join('\n').trim();
}

export function formatMeasurementsComparisonRecap(input: {
  clientName?: string;
  beforeDate: string | null;
  afterDate: string | null;
  rows: readonly MeasurementComparisonRow[];
  locale: Locale;
}): string {
  const heading = formatRecapHeading('Medidas Corporales', 'Body Measurements', input.clientName, input.locale);

  const range =
    input.beforeDate && input.afterDate
      ? `${input.beforeDate} -> ${input.afterDate}`
      : input.afterDate || '';

  const lines: string[] = range ? [heading, range, ''] : [heading, ''];
  for (const row of input.rows) {
    const label = METRIC_LABELS[input.locale][row.key];
    const current = row.after !== null ? `${row.after} ${row.unit}` : '--';
    if (row.before !== null && row.delta !== null) {
      const sign = row.delta > 0 ? '+' : '';
      lines.push(`- ${label}: ${row.before} -> ${current} (${sign}${row.delta} ${row.unit})`);
    } else {
      lines.push(`- ${label}: ${current}`);
    }
  }
  return lines.join('\n');
}
