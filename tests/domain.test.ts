import assert from 'node:assert/strict';
import test from 'node:test';
import {
  filterExercises,
  generatePlanDates,
  isIsoDate,
  isValidEmail,
  normalizeSetFields,
  parseNonNegativeFloat,
  parseNonNegativeInt,
  parsePositiveInt,
  parseRir,
  toKg,
  toWeightUnit
} from '../shared/domain.ts';

test('parseRir preserves 0 (failure), clamps bounds, and falls back on blank/NaN', () => {
  assert.equal(parseRir(0, 2), 0);
  assert.equal(parseRir('0', 2), 0);
  assert.equal(parseRir('', 2), 2);
  assert.equal(parseRir(undefined, 3), 3);
  assert.equal(parseRir('abc', 2), 2);
  assert.equal(parseRir(-5, 2), 0);
  assert.equal(parseRir(42, 2), 10);
});

test('isIsoDate validates calendar correctness and rejects malformed or injected dates', () => {
  assert.equal(isIsoDate('2026-12-06'), true);
  assert.equal(isIsoDate('2024-02-29'), true);
  assert.equal(isIsoDate('2026-02-29'), false);
  assert.equal(isIsoDate('2026-13-01'), false);
  assert.equal(isIsoDate('2026-12-06; DROP TABLE clients;'), false);
  assert.equal(isIsoDate(''), false);
});

test('isValidEmail validates format and length boundaries', () => {
  assert.equal(isValidEmail('coach@venefit.app'), true);
  assert.equal(isValidEmail('not-an-email'), false);
  assert.equal(isValidEmail('coach@'), false);
  assert.equal(isValidEmail(`${'a'.repeat(250)}@b.co`), false);
});

test('generatePlanDates replicates matching UTC weekdays and caps at 400 days', () => {
  const dates = generatePlanDates('2026-12-07', '2026-12-13', [1, 3, 5]);
  assert.deepEqual(dates, [
    { dateStr: '2026-12-07', dayOfWeek: 1 },
    { dateStr: '2026-12-09', dayOfWeek: 3 },
    { dateStr: '2026-12-11', dayOfWeek: 5 }
  ]);
  assert.deepEqual(generatePlanDates('2026-12-20', '2026-12-10', [1]), []);
  assert.deepEqual(generatePlanDates('invalid', '2026-12-10', [1]), []);
  const capped = generatePlanDates('2026-01-01', '2030-01-01', [0, 1, 2, 3, 4, 5, 6]);
  assert.equal(capped.length, 400);
});

test('filterExercises handles primary vs secondary muscles, modality, and query search', () => {
  const catalog = [
    {
      name: 'Press de Banca',
      primary_muscle: 'Pectoral',
      muscle_groups: ['Pectoral', 'Tríceps'],
      modality: 'Peso Libre',
      equipment: 'Barra',
      description: 'Empuje horizontal'
    },
    {
      name: 'Extensión de Tríceps',
      primary_muscle: 'Tríceps',
      muscle_groups: ['Tríceps'],
      modality: 'Poleas',
      equipment: 'Cuerda',
      description: 'Aislamiento'
    }
  ];

  assert.equal(filterExercises(catalog, { muscles: ['Tríceps'], includeSecondary: false }).length, 1);
  assert.equal(filterExercises(catalog, { muscles: ['Tríceps'], includeSecondary: true }).length, 2);
  assert.equal(filterExercises(catalog, { modality: 'Poleas' }).length, 1);
  assert.equal(filterExercises(catalog, { searchQuery: 'barra' }).length, 1);
});

test('normalizeSetFields sanitizes untrusted payloads cleanly', () => {
  const clean = normalizeSetFields({
    routine_exercise_id: ' re_1 ',
    date: '2026-12-06',
    set_number: '0',
    set_type: 'invalid_type',
    completed_reps: '12',
    weight_used: '82.5',
    weight_unit: 'lb',
    actual_rir: '0',
    completed: true
  });
  assert.equal(clean.routine_exercise_id, 're_1');
  assert.equal(clean.set_number, 1);
  assert.equal(clean.set_type, 'normal');
  assert.equal(clean.completed_reps, 12);
  assert.equal(clean.weight_used, 82.5);
  assert.equal(clean.weight_unit, 'lb');
  assert.equal(clean.actual_rir, 0);
  assert.equal(clean.completed, true);
  assert.equal(toWeightUnit('stones'), 'kg');
  assert.equal(parseNonNegativeInt('-4', 0), 0);
  assert.equal(parsePositiveInt('0', 3), 3);
  assert.equal(parseNonNegativeFloat('-2.5', 0), 0);
  assert.ok(Math.abs(toKg(220.462, 'lb') - 100) < 0.01);
});
