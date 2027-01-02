import { LB_PER_KG, type WeightUnit } from './domain.ts';

export const LENGTH_UNITS = ['cm', 'in'] as const;
export type LengthUnit = (typeof LENGTH_UNITS)[number];

export const PHOTO_ANGLES = ['front', 'side', 'back'] as const;
export type PhotoAngle = (typeof PHOTO_ANGLES)[number];

export const CM_PER_IN = 2.54;

export const MEASUREMENT_METRIC_KEYS = [
  'weight',
  'body_fat_pct',
  'neck',
  'shoulders',
  'chest',
  'waist',
  'hips',
  'left_arm',
  'right_arm',
  'left_thigh',
  'right_thigh',
  'left_calf',
  'right_calf'
] as const;

export type MeasurementMetricKey = (typeof MEASUREMENT_METRIC_KEYS)[number];

export interface BodyMeasurementRecord {
  id: string;
  client_id: string;
  date: string;
  weight: number | null;
  weight_unit: WeightUnit;
  body_fat_pct: number | null;
  neck: number | null;
  shoulders: number | null;
  chest: number | null;
  waist: number | null;
  hips: number | null;
  left_arm: number | null;
  right_arm: number | null;
  left_thigh: number | null;
  right_thigh: number | null;
  left_calf: number | null;
  right_calf: number | null;
  length_unit: LengthUnit;
  notes: string;
  created: string;
}

export interface MeasurementComparisonRow {
  key: MeasurementMetricKey;
  unit: WeightUnit | LengthUnit | '%';
  before: number | null;
  after: number | null;
  delta: number | null;
}

export function toLengthUnit(value: unknown): LengthUnit {
  return value === 'in' ? 'in' : 'cm';
}

export function toPhotoAngle(value: unknown): PhotoAngle {
  if (value === 'side' || value === 'back') return value;
  return 'front';
}

export function parseOptionalPositiveFloat(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null;
  const parsed = Number.parseFloat(String(value));
  if (Number.isNaN(parsed) || parsed <= 0) return null;
  return Math.round(parsed * 100) / 100;
}

export function convertWeightNumeric(value: number, from: WeightUnit, to: WeightUnit): number {
  if (from === to) return Math.round(value * 10) / 10;
  const converted = from === 'kg' ? value * LB_PER_KG : value / LB_PER_KG;
  return Math.round(converted * 10) / 10;
}

export function convertLengthValue(value: number, from: LengthUnit, to: LengthUnit): number {
  if (from === to) return Math.round(value * 10) / 10;
  const converted = from === 'cm' ? value / CM_PER_IN : value * CM_PER_IN;
  return Math.round(converted * 10) / 10;
}

function normalizeMetricValue(
  record: BodyMeasurementRecord | null,
  key: MeasurementMetricKey,
  displayWeightUnit: WeightUnit,
  displayLengthUnit: LengthUnit
): number | null {
  if (!record) return null;
  const raw = record[key];
  if (raw === null || raw === undefined) return null;
  if (key === 'weight') return convertWeightNumeric(raw, record.weight_unit, displayWeightUnit);
  if (key === 'body_fat_pct') return Math.round(raw * 10) / 10;
  return convertLengthValue(raw, record.length_unit, displayLengthUnit);
}

function resolveMetricUnit(
  key: MeasurementMetricKey,
  displayWeightUnit: WeightUnit,
  displayLengthUnit: LengthUnit
): WeightUnit | LengthUnit | '%' {
  if (key === 'weight') return displayWeightUnit;
  if (key === 'body_fat_pct') return '%';
  return displayLengthUnit;
}

export function computeMeasurementComparison(
  beforeRecord: BodyMeasurementRecord | null,
  afterRecord: BodyMeasurementRecord | null,
  displayWeightUnit: WeightUnit,
  displayLengthUnit: LengthUnit
): MeasurementComparisonRow[] {
  const rows: MeasurementComparisonRow[] = [];
  for (const key of MEASUREMENT_METRIC_KEYS) {
    const before = normalizeMetricValue(beforeRecord, key, displayWeightUnit, displayLengthUnit);
    const after = normalizeMetricValue(afterRecord, key, displayWeightUnit, displayLengthUnit);
    if (before === null && after === null) continue;
    const delta =
      before !== null && after !== null ? Math.round((after - before) * 10) / 10 : null;
    rows.push({
      key,
      unit: resolveMetricUnit(key, displayWeightUnit, displayLengthUnit),
      before,
      after,
      delta
    });
  }
  return rows;
}
