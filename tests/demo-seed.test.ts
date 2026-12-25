import assert from 'node:assert/strict';
import test from 'node:test';
import { shouldRefreshDemoSeed } from '../src/lib/demoSeedMeta.ts';

test('shouldRefreshDemoSeed refreshes missing, stale-date, or mismatched-locale pristine seeds only', () => {
  assert.equal(shouldRefreshDemoSeed(null, '2026-12-25', 'es'), true);
  assert.equal(shouldRefreshDemoSeed({ date: '2026-12-09', locale: 'es', dirty: false }, '2026-12-25', 'es'), true);
  assert.equal(shouldRefreshDemoSeed({ date: '2026-12-25', locale: 'en', dirty: false }, '2026-12-25', 'es'), true);
  assert.equal(shouldRefreshDemoSeed({ date: '2026-12-25', locale: 'es', dirty: false }, '2026-12-25', 'es'), false);
  assert.equal(shouldRefreshDemoSeed({ date: '2026-12-09', locale: 'en', dirty: true }, '2026-12-25', 'es'), false);
});
