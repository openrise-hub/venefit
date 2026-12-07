import assert from 'node:assert/strict';
import test from 'node:test';
import {
  applySetUpdate,
  buildEffectiveSets,
  computeGroupLabels,
  computeSessionStats,
  isProgressionOverPrev
} from '../src/lib/workoutSets.ts';
import type { RoutineExercise } from '../src/types/index.ts';

const SAMPLE_EX: RoutineExercise = {
  id: 're_1',
  routine_id: 'r_1',
  exercise_id: 'ex_001',
  sort_order: 1,
  group_tag: 'A',
  technique: 'dropset',
  notes: '',
  target_sets: 3,
  target_reps: '8-10',
  target_rir: 2,
  target_rest_sec: 120,
  target_weight: 80,
  weight_unit: 'kg',
  setResults: {
    1: {
      routine_exercise_id: 're_1',
      date: '2026-12-06',
      set_number: 1,
      set_type: 'normal',
      completed_reps: 10,
      weight_used: 85,
      weight_unit: 'kg',
      actual_rir: 1,
      drop_details: [],
      completed: true
    }
  }
};

test('buildEffectiveSets cascades prior set weight and marks final dropset', () => {
  const effective = buildEffectiveSets([SAMPLE_EX], {});
  assert.equal(effective.re_1?.[1]?.weight, '85');
  assert.equal(effective.re_1?.[2]?.weight, '85');
  assert.equal(effective.re_1?.[3]?.set_type, 'dropset');
  assert.equal(effective.re_1?.[2]?.completed, false);
});

test('applySetUpdate auto-fills reps on completion and supports 1-tap prefill', () => {
  const effective = buildEffectiveSets([SAMPLE_EX], {});
  const exSets = effective.re_1!;
  const completedSet2 = applySetUpdate(exSets[2]!, exSets, SAMPLE_EX, 2, { field: 'completed', value: true });
  assert.equal(completedSet2.completed, true);
  assert.equal(completedSet2.reps, '10');

  const prefilled = applySetUpdate(exSets[3]!, exSets, SAMPLE_EX, 3, {
    field: 'prefill',
    weight: '90',
    reps: '8',
    unit: 'kg',
    rir: 0
  });
  assert.equal(prefilled.weight, '90');
  assert.equal(prefilled.reps, '8');
  assert.equal(prefilled.rir, 0);
});

test('computeSessionStats, computeGroupLabels, and isProgressionOverPrev compute accurately', () => {
  const effective = buildEffectiveSets([SAMPLE_EX], {});
  const stats = computeSessionStats([SAMPLE_EX], effective);
  assert.equal(stats.totalSets, 3);
  assert.equal(stats.completedSets, 1);
  assert.equal(stats.totalVolumeKg, 850);

  assert.deepEqual(computeGroupLabels([SAMPLE_EX, { ...SAMPLE_EX, id: 're_2' }]), {
    re_1: 'A1',
    re_2: 'A2'
  });

  assert.equal(
    isProgressionOverPrev(effective.re_1?.[1], {
      date: '2026-12-01',
      set_number: 1,
      completed_reps: 10,
      weight_used: 80,
      weight_unit: 'kg',
      actual_rir: 2
    }),
    true
  );
  assert.equal(
    isProgressionOverPrev(effective.re_1?.[1], {
      date: '2026-12-01',
      set_number: 1,
      completed_reps: 10,
      weight_used: 90,
      weight_unit: 'kg',
      actual_rir: 2
    }),
    false
  );
});
