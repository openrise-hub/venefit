import assert from 'node:assert/strict';
import test from 'node:test';
import {
  computeAdherenceSummary,
  computeWeeklyMuscleVolume,
  estimateOneRepMaxKg,
  summarizeExerciseHistory
} from '../shared/analytics.ts';

test('estimateOneRepMaxKg computes Epley 1RM accurately and guards bounds', () => {
  assert.equal(estimateOneRepMaxKg(100, 1), 100);
  assert.equal(estimateOneRepMaxKg(100, 10), 133.3);
  assert.equal(estimateOneRepMaxKg(0, 10), 0);
  assert.equal(estimateOneRepMaxKg(80, 0), 0);
  assert.equal(estimateOneRepMaxKg(80, 35), 0);
});

test('summarizeExerciseHistory extracts dated PR highlights and groups sessions newest-first', () => {
  const summary = summarizeExerciseHistory([
    { date: '2026-04-01', set_number: 1, completed_reps: 10, weight_used: 80, weight_unit: 'kg', actual_rir: 2 },
    { date: '2026-04-01', set_number: 2, completed_reps: 10, weight_used: 80, weight_unit: 'kg', actual_rir: 1 },
    { date: '2026-04-08', set_number: 1, completed_reps: 5, weight_used: 95, weight_unit: 'kg', actual_rir: 1 },
    { date: '2026-04-08', set_number: 2, completed_reps: 8, weight_used: 85, weight_unit: 'kg', actual_rir: 1 }
  ]);

  assert.equal(summary.sessions.length, 2);
  assert.equal(summary.sessions[0]?.date, '2026-04-08');
  assert.equal(summary.prs.heaviestLoad?.weightKg, 95);
  assert.equal(summary.prs.heaviestLoad?.date, '2026-04-08');
  assert.equal(summary.prs.bestE1rm?.e1rmKg, 110.8);
  assert.equal(summary.prs.bestE1rm?.date, '2026-04-08');
  assert.equal(summary.prs.bestSessionVolume?.volumeKg, 1600);
  assert.equal(summary.prs.bestSessionVolume?.date, '2026-04-01');
});

test('computeWeeklyMuscleVolume aggregates planned and completed working sets per primary muscle', () => {
  const rows = computeWeeklyMuscleVolume([
    { primaryMuscle: 'Pectoral', plannedSets: 4, completedSets: 4 },
    { primaryMuscle: 'Pectoral', plannedSets: 3, completedSets: 2 },
    { primaryMuscle: 'Espalda', plannedSets: 8, completedSets: 4 },
    { primaryMuscle: '', plannedSets: 3, completedSets: 0 }
  ]);

  assert.deepEqual(rows, [
    { muscle: 'Espalda', plannedSets: 8, completedSets: 4 },
    { muscle: 'Pectoral', plannedSets: 7, completedSets: 6 }
  ]);
});

test('computeAdherenceSummary ignores future days, computes 30-day rate, last trained date, and week streak', () => {
  const summary = computeAdherenceSummary(
    [
      { date: '2026-04-15', routineName: 'Future Push', completedSets: 0, totalSets: 12 },
      { date: '2026-04-10', routineName: 'Pull', completedSets: 10, totalSets: 10 },
      { date: '2026-04-08', routineName: 'Push', completedSets: 0, totalSets: 12 },
      { date: '2026-04-03', routineName: 'Legs', completedSets: 8, totalSets: 8 },
      { date: '2026-03-27', routineName: 'Push', completedSets: 9, totalSets: 12 }
    ],
    '2026-04-12'
  );

  assert.equal(summary.window30d.scheduled, 4);
  assert.equal(summary.window30d.completed, 3);
  assert.equal(summary.window30d.ratePct, 75);
  assert.equal(summary.lastTrainedDate, '2026-04-10');
  assert.equal(summary.currentWeekStreak, 3);
});
