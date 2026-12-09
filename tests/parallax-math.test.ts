import assert from 'node:assert/strict';
import test from 'node:test';
import {
  clampAnchoredOffset,
  computeCoverTitleState,
  computeHeaderVisibility,
  computeSceneRenderState,
  computeWipeState,
  countActiveImageLayers
} from '../src/components/landing/parallaxMath.ts';
import { LANDING_SCENES, LANDING_WIPES } from '../src/components/landing/scenes.ts';

test('anchored edges never pull inside the overscan frame', () => {
  const clamped = clampAnchoredOffset(-20, 20, 1.08, { right: true, bottom: true, top: true, left: true });
  const maxMargin = ((1.08 - 1) / 2) * 100 - 0.15;
  assert.ok(clamped.tx >= -maxMargin && clamped.tx <= maxMargin);
  assert.ok(clamped.ty >= -maxMargin && clamped.ty <= maxMargin);
});

test('header chrome is completely hidden at p=0 and reveals smoothly after scrolling', () => {
  assert.equal(computeHeaderVisibility(0), 0);
  assert.equal(computeHeaderVisibility(0.02), 0);
  assert.ok(computeHeaderVisibility(0.055) > 0.3);
  assert.equal(computeHeaderVisibility(0.09), 1);
});

test('cover title is fully opaque at p=0 and fades out cleanly before chapter 1 thesis', () => {
  const atStart = computeCoverTitleState(0);
  assert.equal(atStart.visible, true);
  assert.equal(atStart.opacity, 1);
  assert.equal(atStart.ctaOpacity, 1);

  const atThesis = computeCoverTitleState(0.11);
  assert.equal(atThesis.visible, false);
  assert.equal(atThesis.opacity, 0);
});

test('active image layer count stays strictly <= 6 across the entire scroll range', () => {
  for (let i = 0; i <= 200; i += 1) {
    const p = i / 200;
    const layers = countActiveImageLayers(p);
    assert.ok(layers >= 3 && layers <= 6, `Expected 3..6 layers at p=${p}, got ${layers}`);
  }
});

test('wipes sweep strictly inside [start, end] and clip incoming scenes without crossfade', () => {
  for (const wipe of LANDING_WIPES) {
    const before = computeWipeState(wipe, wipe.start - 0.01);
    assert.equal(before.active, false);

    const mid = computeWipeState(wipe, (wipe.start + wipe.end) / 2);
    assert.equal(mid.active, true);
    assert.ok(mid.revealClipPath.startsWith('inset('), `Expected inset clip-path, got ${mid.revealClipPath}`);

    const after = computeWipeState(wipe, wipe.end + 0.01);
    assert.equal(after.active, false);
    assert.equal(after.revealClipPath, 'none');
  }
});

test('every scene reaches full copy opacity inside its beat and finale holds at p=1', () => {
  for (const scene of LANDING_SCENES) {
    const midCopyP = scene.id === 's5' ? 0.98 : (scene.copyStart + scene.copyEnd) / 2;
    const state = computeSceneRenderState(scene, midCopyP, 0, 0);
    assert.equal(state.visible, true);
    assert.equal(state.copyOpacity, 1);
  }
  const finale = LANDING_SCENES[LANDING_SCENES.length - 1];
  assert.ok(finale);
  const atEnd = computeSceneRenderState(finale, 1, 0, 0);
  assert.equal(atEnd.copyOpacity, 1);
});
