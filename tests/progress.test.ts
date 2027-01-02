import assert from 'node:assert/strict';
import test from 'node:test';
import {
  type BodyMeasurementRecord,
  computeMeasurementComparison,
  convertLengthValue,
  convertWeightNumeric,
  parseOptionalPositiveFloat
} from '../shared/progress.ts';

function sampleRecord(overrides: Partial<BodyMeasurementRecord>): BodyMeasurementRecord {
  return {
    id: 'm1',
    client_id: 'c1',
    date: '2026-12-01',
    weight: null,
    weight_unit: 'kg',
    body_fat_pct: null,
    neck: null,
    shoulders: null,
    chest: null,
    waist: null,
    hips: null,
    left_arm: null,
    right_arm: null,
    left_thigh: null,
    right_thigh: null,
    left_calf: null,
    right_calf: null,
    length_unit: 'cm',
    notes: '',
    created: '2026-12-01T00:00:00.000Z',
    ...overrides
  };
}

test('convertLengthValue and convertWeightNumeric convert accurately and round cleanly', () => {
  assert.equal(convertLengthValue(100, 'cm', 'cm'), 100);
  assert.equal(convertLengthValue(25.4, 'cm', 'in'), 10);
  assert.equal(convertLengthValue(10, 'in', 'cm'), 25.4);
  assert.equal(convertWeightNumeric(100, 'kg', 'lb'), 220.5);
  assert.equal(convertWeightNumeric(220.462, 'lb', 'kg'), 100);
  assert.equal(parseOptionalPositiveFloat(''), null);
  assert.equal(parseOptionalPositiveFloat('0'), null);
  assert.equal(parseOptionalPositiveFloat('82.45'), 82.45);
});

test('computeMeasurementComparison computes normalized cross-unit deltas and omits empty metrics', () => {
  const baseline = sampleRecord({
    id: 'm1',
    date: '2026-11-01',
    weight: 80,
    weight_unit: 'kg',
    waist: 86,
    chest: 102,
    length_unit: 'cm'
  });
  const current = sampleRecord({
    id: 'm2',
    date: '2026-12-25',
    weight: 172,
    weight_unit: 'lb',
    waist: 82.5,
    chest: 104.2,
    left_arm: 38.5,
    length_unit: 'cm'
  });

  const rows = computeMeasurementComparison(baseline, current, 'kg', 'cm');
  assert.deepEqual(
    rows.map((r) => r.key),
    ['weight', 'chest', 'waist', 'left_arm']
  );

  const weightRow = rows.find((r) => r.key === 'weight');
  assert.ok(weightRow);
  assert.equal(weightRow.before, 80);
  assert.equal(weightRow.after, 78);
  assert.equal(weightRow.delta, -2);
  assert.equal(weightRow.unit, 'kg');

  const chestRow = rows.find((r) => r.key === 'chest');
  assert.ok(chestRow);
  assert.equal(chestRow.delta, 2.2);

  const armRow = rows.find((r) => r.key === 'left_arm');
  assert.ok(armRow);
  assert.equal(armRow.before, null);
  assert.equal(armRow.after, 38.5);
  assert.equal(armRow.delta, null);
});
