import assert from 'node:assert/strict';
import test from 'node:test';
import {
  deriveCombinedMuscleGroups,
  resolveCombinedTitle,
  selectExercisesForCombine
} from '../shared/combine.ts';

test('resolveCombinedTitle merges distinct names cleanly and avoids duplicates', () => {
  assert.equal(
    resolveCombinedTitle('Empuje (Pecho, Hombro, Tríceps)', 'Tracción (Espalda y Bíceps)'),
    'Empuje + Tracción'
  );
  assert.equal(resolveCombinedTitle('', 'Pierna Completa'), 'Pierna Completa');
  assert.equal(resolveCombinedTitle('Push', 'push'), 'Push');
  assert.equal(resolveCombinedTitle('', '', 'Combined Session'), 'Combined Session');
});

test('deriveCombinedMuscleGroups deduplicates primary muscles preserving order', () => {
  assert.deepEqual(
    deriveCombinedMuscleGroups(['Pectoral', 'Espalda', 'Pectoral', '', null, 'Tríceps']),
    ['Pectoral', 'Espalda', 'Tríceps']
  );
  assert.deepEqual(deriveCombinedMuscleGroups([], ['Glúteo', 'Glúteo']), ['Glúteo']);
});

test('selectExercisesForCombine keeps selected target exercises, removes unselected target ones, and copies selected source without mutating inputs', () => {
  const target = [
    { id: 't1', name: 'Bench' },
    { id: 't2', name: 'Flyes' }
  ];
  const source = [
    { id: 's1', name: 'Pull-up' },
    { id: 's2', name: 'Row' },
    { id: 's3', name: 'Curl' }
  ];

  const result = selectExercisesForCombine(target, source, ['t1'], ['s1', 's3']);
  assert.deepEqual(result.keptTarget.map((e) => e.id), ['t1']);
  assert.deepEqual(result.removedTargetIds, ['t2']);
  assert.deepEqual(result.copiedSource.map((e) => e.id), ['s1', 's3']);
  assert.equal(target.length, 2);
  assert.equal(source.length, 3);
});
