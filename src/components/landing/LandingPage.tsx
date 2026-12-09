import { useCallback, useEffect, useRef, useState } from 'react';
import LandingHeader from './LandingHeader';
import LandingReducedMotion from './LandingReducedMotion';
import LandingStage from './LandingStage';
import { clamp01, computeHeaderVisibility } from './parallaxMath';
import { WARM_PRELOAD_ASSETS } from './scenes';

interface LandingPageProps {
  onRegister: () => void;
  onLogin: () => void;
  onPreview: () => void;
}

interface QueryOptions {
  lockedProgress: number | null;
  forceReducedMotion: boolean;
  isScreenshotMode: boolean;
}

function readQueryOptions(): QueryOptions {
  const params = new URLSearchParams(window.location.search);
  const rawP = params.get('p');
  const parsedP = rawP !== null ? Number(rawP) : Number.NaN;
  return {
    lockedProgress: Number.isFinite(parsedP) ? clamp01(parsedP) : null,
    forceReducedMotion: params.get('reducedMotion') === '1',
    isScreenshotMode: params.get('screenshot') === '1'
  };
}

function readScrollProgress(): number {
  const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
  return clamp01(window.scrollY / maxScroll);
}

function usePrefersReducedMotion(forceReduced: boolean): boolean {
  const [mqPrefers, setMqPrefers] = useState(
    () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );

  useEffect(() => {
    if (forceReduced) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = (event: MediaQueryListEvent) => setMqPrefers(event.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, [forceReduced]);

  return forceReduced || mqPrefers;
}

function decodeImageAsset(src: string): Promise<void> {
  const img = new Image();
  img.src = src;
  return img.decode().catch(() => {});
}

function useWarmPreload(enabled: boolean): void {
  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;

    const timer = window.setTimeout(() => {
      void WARM_PRELOAD_ASSETS.reduce<Promise<void>>(
        (chain, src) => chain.then(() => (cancelled ? undefined : decodeImageAsset(src))),
        Promise.resolve()
      );
    }, 350);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [enabled]);
}

function useLandingEngine(options: QueryOptions, reducedMotion: boolean): {
  progress: number;
  pointerX: number;
  pointerY: number;
} {
  const [frame, setFrame] = useState({
    progress: options.lockedProgress ?? 0,
    pointerX: 0,
    pointerY: 0
  });
  const targetRef = useRef({ progress: options.lockedProgress ?? 0, pointerX: 0, pointerY: 0 });
  const currentRef = useRef({ progress: options.lockedProgress ?? 0, pointerX: 0, pointerY: 0 });

  useEffect(() => {
    if (reducedMotion || options.lockedProgress !== null) return;

    const isFinePointer = !options.isScreenshotMode && window.matchMedia('(pointer: fine)').matches;
    let rafId = 0;

    const syncScroll = () => {
      targetRef.current.progress = readScrollProgress();
    };

    const syncPointer = (event: PointerEvent) => {
      const nx = (event.clientX / Math.max(1, window.innerWidth) - 0.5) * 2;
      const ny = (event.clientY / Math.max(1, window.innerHeight) - 0.5) * 2;
      targetRef.current.pointerX = Math.max(-1, Math.min(1, nx));
      targetRef.current.pointerY = Math.max(-1, Math.min(1, ny));
    };

    const tick = () => {
      const cur = currentRef.current;
      const tgt = targetRef.current;
      const dp = tgt.progress - cur.progress;
      const dx = tgt.pointerX - cur.pointerX;
      const dy = tgt.pointerY - cur.pointerY;

      if (Math.abs(dp) > 0.00015 || Math.abs(dx) > 0.0005 || Math.abs(dy) > 0.0005) {
        cur.progress = Math.abs(dp) > 0.00015 ? cur.progress + dp * 0.16 : tgt.progress;
        cur.pointerX = Math.abs(dx) > 0.0005 ? cur.pointerX + dx * 0.08 : tgt.pointerX;
        cur.pointerY = Math.abs(dy) > 0.0005 ? cur.pointerY + dy * 0.08 : tgt.pointerY;
        setFrame({ progress: cur.progress, pointerX: cur.pointerX, pointerY: cur.pointerY });
      }
      rafId = window.requestAnimationFrame(tick);
    };

    syncScroll();
    window.addEventListener('scroll', syncScroll, { passive: true });
    window.addEventListener('resize', syncScroll, { passive: true });
    if (isFinePointer) {
      window.addEventListener('pointermove', syncPointer, { passive: true });
    }
    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', syncScroll);
      window.removeEventListener('resize', syncScroll);
      if (isFinePointer) {
        window.removeEventListener('pointermove', syncPointer);
      }
    };
  }, [options.isScreenshotMode, options.lockedProgress, reducedMotion]);

  return frame;
}

export default function LandingPage({ onRegister, onLogin, onPreview }: LandingPageProps) {
  const [options] = useState<QueryOptions>(() => readQueryOptions());
  const reducedMotion = usePrefersReducedMotion(options.forceReducedMotion);
  const frame = useLandingEngine(options, reducedMotion);

  useWarmPreload(!reducedMotion);

  const handleScrollTop = useCallback(() => {
    window.scrollTo({ top: 0, behavior: reducedMotion ? 'instant' : 'smooth' });
  }, [reducedMotion]);

  if (reducedMotion) {
    return <LandingReducedMotion onRegister={onRegister} onLogin={onLogin} onPreview={onPreview} />;
  }

  return (
    <div className="relative bg-[#0c0d10] text-[#f2f2ee] selection:bg-[#10b981] selection:text-[#041510]">
      <LandingHeader
        visibility={computeHeaderVisibility(frame.progress)}
        onScrollTop={handleScrollTop}
        onLogin={onLogin}
        onRegister={onRegister}
      />

      <LandingStage
        progress={frame.progress}
        pointerX={frame.pointerX}
        pointerY={frame.pointerY}
        onRegister={onRegister}
        onLogin={onLogin}
        onPreview={onPreview}
      />

      {/* Scroll runway driving the 5 reversible 2.5D parallax chapters */}
      <div aria-hidden="true" className="h-[740dvh] w-full pointer-events-none" />
    </div>
  );
}
