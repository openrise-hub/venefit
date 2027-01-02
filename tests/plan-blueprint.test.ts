import assert from 'node:assert/strict';
import test from 'node:test';
import { applyBlueprintProgression, isSafeVideoUrl, type ProgramBlueprint } from '../shared/blueprint.ts';

test('isSafeVideoUrl allows blank and https URLs while blocking unsafe protocols', () => {
  assert.equal(isSafeVideoUrl(''), true);
  assert.equal(isSafeVideoUrl('https://youtu.be/dQw4w9WgXcQ'), true);
  assert.equal(isSafeVideoUrl('http://example.com/demo'), false);
  assert.equal(isSafeVideoUrl('javascript:alert(1)'), false);
  assert.equal(isSafeVideoUrl('not-a-url'), false);
});

test('applyBlueprintProgression scales load in kg and lb, adjusts sets within bounds, and keeps input immutable', () => {
  const source: ProgramBlueprint = {
    name: 'Block 1',
    selectedDaysOfWeek: [1, 3],
    dayRoutinesConfig: {
      1: {
        routineName: 'Push',
        muscleGroups: ['Pectoral'],
        exercises: [
          {
            exercise_id: 'ex_001',
            name: 'Bench',
            primary_muscle: 'Pectoral',
            muscle_groups: ['Pectoral'],
            group_tag: '',
            technique: 'straight',
            notes: '',
            target_sets: 3,
            target_reps: '8-10',
            target_rir: 2,
            target_rest_sec: 120,
            target_weight: 80,
            weight_unit: 'kg'
          },
          {
            exercise_id: 'ex_011',
            name: 'Lateral Raise',
            primary_muscle: 'Hombro',
            muscle_groups: ['Hombro'],
            group_tag: '',
            technique: 'straight',
            notes: '',
            target_sets: 1,
            target_reps: '12-15',
            target_rir: 1,
            target_rest_sec: 60,
            target_weight: 20,
            weight_unit: 'lb'
          }
        ]
      }
    }
  };

  const next = applyBlueprintProgression(source, { weightDeltaKg: 2.5, setDelta: 1, nameOverride: 'Block 2' });
  assert.equal(next.name, 'Block 2');
  assert.equal(next.dayRoutinesConfig[1]?.exercises[0]?.target_weight, 82.5);
  assert.equal(next.dayRoutinesConfig[1]?.exercises[0]?.target_sets, 4);
  assert.equal(next.dayRoutinesConfig[1]?.exercises[1]?.target_weight, 25.5);
  assert.equal(source.dayRoutinesConfig[1]?.exercises[0]?.target_weight, 80);
  assert.equal(source.dayRoutinesConfig[1]?.exercises[0]?.target_sets, 3);
});
