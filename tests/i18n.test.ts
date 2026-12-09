import assert from 'node:assert/strict';
import test from 'node:test';
import { DEFAULT_EXERCISES } from '../src/lib/exerciseCatalog.ts';
import { detectBrowserLocale, getWeekdayLabel, getWeekdayOptions, parseLocaleTag } from '../src/lib/i18n.ts';
import {
  getExerciseSearchText,
  registerExerciseCatalogLookup,
  translateExercise,
  translateExerciseName,
  translateModality,
  translateMuscle
} from '../src/lib/i18nCatalog.ts';

test('parseLocaleTag and detectBrowserLocale match preferred Spanish or English browser locales', () => {
  assert.equal(parseLocaleTag('es-VE'), 'es');
  assert.equal(parseLocaleTag('en-US'), 'en');
  assert.equal(parseLocaleTag('fr-FR'), null);

  assert.equal(detectBrowserLocale(['es-419', 'en-US']), 'es');
  assert.equal(detectBrowserLocale(['en-GB', 'es-ES']), 'en');
  assert.equal(detectBrowserLocale(['fr-FR', 'es-MX']), 'es');
  assert.equal(detectBrowserLocale(['de-DE', 'ja-JP']), 'en');
  assert.equal(detectBrowserLocale([]), 'en');
});

test('weekday helpers return Monday-first labels in both ES and EN', () => {
  const esDays = getWeekdayOptions('es');
  const enDays = getWeekdayOptions('en');
  assert.deepEqual(esDays.map((d) => d.short), ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom']);
  assert.deepEqual(enDays.map((d) => d.short), ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']);
  assert.equal(getWeekdayLabel(1, 'en', true), 'Monday');
  assert.equal(getWeekdayLabel(0, 'es', true), 'Domingo');
});

test('exercise catalog has English translations for all 98 default exercises and bilingual search', () => {
  registerExerciseCatalogLookup(DEFAULT_EXERCISES);
  assert.equal(DEFAULT_EXERCISES.length, 98);

  for (const exercise of DEFAULT_EXERCISES) {
    const translated = translateExercise(exercise, 'en');
    assert.ok(translated.name.length > 0, `Missing EN name for ${exercise.id}`);
    assert.notEqual(translated.name, exercise.name, `Untranslated EN name for ${exercise.id}: ${exercise.name}`);
  }

  assert.equal(translateMuscle('Pectoral', 'en'), 'Chest');
  assert.equal(translateModality('Peso Libre', 'en'), 'Free Weights');
  assert.equal(translateExerciseName('Press de banca plano con barra', 'en'), 'Flat Barbell Bench Press');
  const bench = DEFAULT_EXERCISES[0];
  assert.ok(bench);
  const searchBlob = getExerciseSearchText(bench);
  assert.ok(searchBlob.includes('bench press') && searchBlob.includes('press de banca'));
});
