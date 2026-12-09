import type { AnchorEdges, PlaneConfig, SceneConfig, WipeConfig, WipeDirection } from './scenes.ts';
import { COVER_TITLE_WINDOW, LANDING_SCENES, LANDING_WIPES } from './scenes.ts';

export interface PlaneTransform {
  tx: number;
  ty: number;
  scale: number;
}

export interface WipeState {
  active: boolean;
  progress: number;
  tx: number;
  ty: number;
  revealClipPath: string;
}

export interface SceneRenderState {
  visible: boolean;
  showMid: boolean;
  clipPath: string;
  copyOpacity: number;
  copyShiftY: number;
  scene: PlaneTransform;
  mid: PlaneTransform;
  near: PlaneTransform;
}

export interface CoverTitleState {
  visible: boolean;
  opacity: number;
  shiftY: number;
  scale: number;
  ctaOpacity: number;
}

export function clamp(value: number, min: number, max: number): number {
  if (value < min) return min;
  if (value > max) return max;
  return value;
}

export function clamp01(value: number): number {
  return clamp(value, 0, 1);
}

export function smoothstep(t: number): number {
  const u = clamp01(t);
  return u * u * (3 - 2 * u);
}

export function rangeProgress(p: number, start: number, end: number): number {
  if (end <= start) return p >= end ? 1 : 0;
  return clamp01((p - start) / (end - start));
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/**
 * Clamp a plane's percentage offset so anchored edges never pull inside the frame.
 * With transform-origin: 50% 50%, overscan margin on each edge is ((scale - 1) / 2) * 100%.
 */
export function clampAnchoredOffset(
  tx: number,
  ty: number,
  scale: number,
  anchors: AnchorEdges
): { tx: number; ty: number } {
  const margin = Math.max(0, ((scale - 1) / 2) * 100 - 0.15);
  const minX = anchors.right ? -margin : -35;
  const maxX = anchors.left ? margin : 35;
  const minY = anchors.bottom ? -margin : -35;
  const maxY = anchors.top ? margin : 35;
  return {
    tx: clamp(tx, minX, maxX),
    ty: clamp(ty, minY, maxY)
  };
}

export function computePlaneTransform(
  plane: PlaneConfig,
  localP: number,
  pointerX: number,
  pointerY: number
): PlaneTransform {
  const scale = plane.baseScale + plane.scaleDelta * localP;
  const rawTx = lerp(plane.txStart, plane.txEnd, localP) + pointerX * plane.pointerX;
  const rawTy = lerp(plane.tyStart, plane.tyEnd, localP) + pointerY * plane.pointerY;
  const clamped = clampAnchoredOffset(rawTx, rawTy, scale, plane.anchors);
  return { tx: clamped.tx, ty: clamped.ty, scale };
}

function buildWipeClipPath(direction: WipeDirection, sweepOffset: number): string {
  const center = clamp(50 + sweepOffset, 0, 100);
  if (direction === 'rtl') {
    return `inset(0% 0% 0% ${center.toFixed(2)}%)`;
  }
  if (direction === 'ltr') {
    const rightInset = clamp(100 - center, 0, 100);
    return `inset(0% ${rightInset.toFixed(2)}% 0% 0%)`;
  }
  return `inset(${center.toFixed(2)}% 0% 0% 0%)`;
}

/**
 * One-way architectural wipe: sweeps an opaque steel column or crossbeam across
 * the frame while locking the incoming scene's clip-path strictly inside the solid spine.
 */
export function computeWipeState(wipe: WipeConfig, p: number): WipeState {
  if (p < wipe.start || p > wipe.end) {
    const done = p > wipe.end;
    return {
      active: false,
      progress: done ? 1 : 0,
      tx: 0,
      ty: 0,
      revealClipPath: done ? 'none' : 'inset(100% 0% 0% 0%)'
    };
  }
  const u = smoothstep(rangeProgress(p, wipe.start, wipe.end));
  const sweepTravel = 88;
  const isHorizontal = wipe.direction === 'rtl' || wipe.direction === 'ltr';
  const signedSweep = wipe.direction === 'ltr' ? lerp(-sweepTravel, sweepTravel, u) : lerp(sweepTravel, -sweepTravel, u);
  return {
    active: true,
    progress: u,
    tx: isHorizontal ? signedSweep : 0,
    ty: isHorizontal ? 0 : signedSweep,
    revealClipPath: buildWipeClipPath(wipe.direction, signedSweep)
  };
}

export function computeCopyWindow(p: number, start: number, end: number, holdEnd: boolean): { opacity: number; shiftY: number } {
  const fadeSpan = 0.028;
  const enter = smoothstep(rangeProgress(p, start, start + fadeSpan));
  const exit = holdEnd ? 1 : 1 - smoothstep(rangeProgress(p, end - fadeSpan, end));
  const opacity = clamp01(Math.min(enter, exit));
  const shiftY = (1 - enter) * 18 - (1 - exit) * 10;
  return { opacity, shiftY };
}

export function computeCoverTitleState(p: number): CoverTitleState {
  const lift = smoothstep(rangeProgress(p, 0, COVER_TITLE_WINDOW.liftEnd));
  const fade = 1 - smoothstep(rangeProgress(p, COVER_TITLE_WINDOW.fadeStart, COVER_TITLE_WINDOW.fadeEnd));
  const ctaFade = 1 - smoothstep(rangeProgress(p, 0.032, 0.068));
  return {
    visible: fade > 0.005,
    opacity: fade,
    shiftY: -lift * 54,
    scale: 1 + lift * 0.04,
    ctaOpacity: ctaFade
  };
}

function findIncomingWipe(sceneId: SceneConfig['id']): WipeConfig | undefined {
  return LANDING_WIPES.find((wipe) => wipe.toScene === sceneId);
}

function findOutgoingWipe(sceneId: SceneConfig['id']): WipeConfig | undefined {
  return LANDING_WIPES.find((wipe) => wipe.fromScene === sceneId);
}

export function computeSceneRenderState(
  scene: SceneConfig,
  p: number,
  pointerX: number,
  pointerY: number
): SceneRenderState {
  const inWipe = findIncomingWipe(scene.id);
  const outWipe = findOutgoingWipe(scene.id);
  const visible = p >= scene.activeStart && p <= scene.activeEnd;

  if (!visible) {
    const idle: PlaneTransform = { tx: 0, ty: 0, scale: 1.07 };
    return {
      visible: false,
      showMid: false,
      clipPath: 'none',
      copyOpacity: 0,
      copyShiftY: 18,
      scene: idle,
      mid: idle,
      near: idle
    };
  }

  const localP = rangeProgress(p, scene.motionStart, scene.motionEnd);
  const clipPath = inWipe ? computeWipeState(inWipe, p).revealClipPath : 'none';
  const outWipeActive = outWipe ? p >= outWipe.start && p <= outWipe.end : false;
  const copy = computeCopyWindow(p, scene.copyStart, scene.copyEnd, scene.id === 's5');

  return {
    visible: true,
    // Keep total active <img> layers strictly <= 6 even during a wipe transition
    showMid: !outWipeActive,
    clipPath,
    copyOpacity: copy.opacity,
    copyShiftY: copy.shiftY,
    scene: computePlaneTransform(scene.scene, localP, pointerX, pointerY),
    mid: computePlaneTransform(scene.mid, localP, pointerX, pointerY),
    near: computePlaneTransform(scene.near, localP, pointerX, pointerY)
  };
}

export function countActiveImageLayers(p: number): number {
  let count = 0;
  for (const scene of LANDING_SCENES) {
    const state = computeSceneRenderState(scene, p, 0, 0);
    if (state.visible) {
      count += state.showMid ? 3 : 2;
    }
  }
  for (const wipe of LANDING_WIPES) {
    if (computeWipeState(wipe, p).active) {
      count += 1;
    }
  }
  return count;
}

export function computeHeaderVisibility(p: number): number {
  return smoothstep(rangeProgress(p, 0.036, 0.072));
}

export function formatTransformCss(t: PlaneTransform): string {
  return `translate3d(${t.tx.toFixed(3)}%, ${t.ty.toFixed(3)}%, 0) scale(${t.scale.toFixed(4)})`;
}
