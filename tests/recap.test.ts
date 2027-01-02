import assert from 'node:assert/strict';
import test from 'node:test';
import {
  formatDailySessionRecap,
  formatMeasurementsComparisonRecap,
  formatWeeklyPlanRecap
} from '../src/lib/recapFormatter.ts';

test('formatDailySessionRecap outputs clean WhatsApp-ready ES/EN text with zero em dashes', () => {
  const es = formatDailySessionRecap({
    clientName: 'Alejandro Silva',
    dateStr: '2026-04-12',
    routineName: 'Empuje',
    exercises: [
      {
        name: 'Press de banca',
        targetSets: 4,
        targetReps: '8-10',
        loggedSets: [
          { weight: 80, unit: 'kg', reps: 10, completed: true },
          { weight: 80, unit: 'kg', reps: 9, completed: true }
        ]
      }
    ],
    completedSets: 2,
    totalSets: 4,
    totalVolumeKg: 1520,
    locale: 'es'
  });

  assert.ok(es.includes('Alejandro Silva - Empuje (2026-04-12)'));
  assert.ok(es.includes('80kg x 10, 80kg x 9'));
  assert.ok(es.includes('Series: 2/4 | Vol: 1520 kg'));
  assert.equal(es.includes('\u2014'), false);
});

test('formatWeeklyPlanRecap skips rest days and formats scheduled sessions cleanly', () => {
  const en = formatWeeklyPlanRecap({
    clientName: 'Alex',
    days: [
      {
        dateStr: '2026-04-13',
        dayName: 'Mon',
        routineName: 'Push',
        exercises: [{ name: 'Bench Press', targetSets: 4, targetReps: '8-10' }]
      },
      { dateStr: '2026-04-14', dayName: 'Tue', routineName: null, exercises: [] }
    ],
    locale: 'en'
  });

  assert.ok(en.includes('Weekly Plan - Alex'));
  assert.ok(en.includes('Mon (2026-04-13): Push'));
  assert.ok(!en.includes('Tue'));
  assert.equal(en.includes('\u2014'), false);
});

test('formatMeasurementsComparisonRecap includes both dates and signed deltas with zero em dashes', () => {
  const text = formatMeasurementsComparisonRecap({
    clientName: 'Alejandro',
    beforeDate: '2026-03-01',
    afterDate: '2026-04-12',
    rows: [
      { key: 'weight', before: 80.5, after: 78.5, delta: -2, unit: 'kg' },
      { key: 'chest', before: 102, after: 104, delta: 2, unit: 'cm' }
    ],
    locale: 'es'
  });

  assert.ok(text.includes('2026-03-01 -> 2026-04-12'));
  assert.ok(text.includes('Peso: 80.5 -> 78.5 kg (-2 kg)'));
  assert.ok(text.includes('Pecho: 102 -> 104 cm (+2 cm)'));
  assert.equal(text.includes('\u2014'), false);
});
