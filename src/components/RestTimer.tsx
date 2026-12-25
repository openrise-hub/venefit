import { useEffect, useRef, useState } from 'react';
import { Pause, Play, RotateCcw, Timer, X } from 'lucide-react';
import { useT, type Locale } from '../lib/i18n';
import { formatTime } from '../lib/utils';

interface RestTimerProps {
  initialSeconds?: number;
  exerciseLabel?: string;
  onClose: () => void;
}

type TimerPhase = 'running' | 'paused' | 'finished';

const PHASE_ACTION: Record<
  TimerPhase,
  { label: Record<Locale, string>; Icon: typeof Play; iconClass: string; btnClass: string }
> = {
  finished: {
    label: { es: 'Reiniciar temporizador', en: 'Restart timer' },
    Icon: RotateCcw,
    iconClass: 'w-4 h-4',
    btnClass: 'bg-emerald-500 text-slate-950 font-bold'
  },
  running: {
    label: { es: 'Pausar temporizador', en: 'Pause timer' },
    Icon: Pause,
    iconClass: 'w-4 h-4',
    btnClass: 'bg-surface-secondary border border-border text-foreground hover:border-foreground/30'
  },
  paused: {
    label: { es: 'Reanudar temporizador', en: 'Resume timer' },
    Icon: Play,
    iconClass: 'w-4 h-4 fill-current',
    btnClass: 'bg-emerald-500 text-slate-950 font-bold'
  }
};

function playBeep(audioCtxRef: React.RefObject<AudioContext | null>): void {
  try {
    const win = window as Window & { webkitAudioContext?: typeof AudioContext };
    const AudioCtx = window.AudioContext || win.webkitAudioContext;
    if (!AudioCtx) return;
    if (!audioCtxRef.current || audioCtxRef.current.state === 'closed') {
      audioCtxRef.current = new AudioCtx();
    }
    const ctx = audioCtxRef.current;
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, ctx.currentTime);
    gain.gain.setValueAtTime(0.25, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.65);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.65);
  } catch (e) {
    console.warn('[RestTimer] Audio notification error:', e);
  }
}

function vibrateDone(): void {
  if (typeof navigator === 'undefined' || !('vibrate' in navigator)) return;
  try {
    navigator.vibrate([180, 90, 180]);
  } catch {
    // Ignore unsupported vibration
  }
}

function resolvePhase(timeLeft: number, isRunning: boolean): TimerPhase {
  if (timeLeft === 0) return 'finished';
  return isRunning ? 'running' : 'paused';
}

export default function RestTimer({ initialSeconds = 90, exerciseLabel, onClose }: RestTimerProps) {
  const { locale, t } = useT();
  const [totalSeconds, setTotalSeconds] = useState(initialSeconds);
  const [timeLeft, setTimeLeft] = useState(initialSeconds);
  const [isRunning, setIsRunning] = useState(true);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const alertedRef = useRef(false);
  const phase = resolvePhase(timeLeft, isRunning);
  const isFinished = phase === 'finished';
  const action = PHASE_ACTION[phase];
  const ActionIcon = action.Icon;

  useEffect(() => {
    const ref = audioCtxRef;
    return () => {
      const ctx = ref.current;
      if (ctx && ctx.state !== 'closed') {
        ctx.close().catch(() => {});
      }
    };
  }, []);

  useEffect(() => {
    if (phase !== 'running') return undefined;
    const interval = setInterval(() => {
      setTimeLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(interval);
  }, [phase]);

  useEffect(() => {
    if (!isFinished || alertedRef.current) return;
    alertedRef.current = true;
    playBeep(audioCtxRef);
    vibrateDone();
  }, [isFinished]);

  const handleAdjustSeconds = (delta: number) => {
    const next = Math.max(0, timeLeft + delta);
    setTimeLeft(next);
    if (next <= 0) return;
    setTotalSeconds((tot) => Math.max(tot, next));
    if (isFinished) {
      alertedRef.current = false;
      setIsRunning(true);
    }
  };

  const handleRestart = () => {
    alertedRef.current = false;
    setTotalSeconds(initialSeconds);
    setTimeLeft(initialSeconds);
    setIsRunning(true);
  };

  const safeTotal = Math.max(1, totalSeconds);
  const progressPercent = Math.min(100, Math.max(0, ((safeTotal - timeLeft) / safeTotal) * 100));

  return (
    <div
      role="timer"
      aria-label={t('Temporizador de descanso entre series', 'Rest timer between sets')}
      aria-live="polite"
      className="fixed bottom-[68px] lg:bottom-5 left-3 right-3 sm:left-auto sm:right-5 sm:w-[376px] z-40 rounded-xl border border-border bg-surface text-foreground overflow-hidden transition-colors"
    >
      <div className="h-0.5 w-full bg-surface-secondary">
        <div
          className={`h-full w-full origin-left transition-transform duration-200 ease-out ${isFinished ? 'bg-rose-500' : 'bg-emerald-500'}`}
          style={{ transform: `scaleX(${Math.max(0, Math.min(1, progressPercent / 100))})` }}
        />
      </div>

      <div className="px-3 py-2.5 flex items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <div
            className={`w-9 h-9 rounded-lg border flex items-center justify-center shrink-0 ${
              isFinished ? 'bg-rose-500/15 border-rose-500/40 text-rose-500' : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-500'
            }`}
          >
            <Timer className="w-4 h-4" aria-hidden="true" />
          </div>

          <div className="min-w-0">
            <div className="flex items-baseline gap-1.5">
              <span className={`text-lg sm:text-xl font-black tracking-tight tabular-nums font-mono leading-none ${isFinished ? 'text-rose-500' : 'text-foreground'}`}>
                {formatTime(timeLeft)}
              </span>
              <span className={`text-[10px] font-bold uppercase tracking-wider shrink-0 ${isFinished ? 'text-rose-500 inline' : 'text-muted hidden sm:inline'}`}>
                {isFinished ? t('Listo', 'Done') : t('Descanso', 'Rest')}
              </span>
            </div>
            {exerciseLabel && <p className="text-[11px] text-muted truncate mt-0.5 leading-tight">{exerciseLabel}</p>}
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button type="button" onClick={() => handleAdjustSeconds(-15)} aria-label={t('Restar 15 segundos', 'Subtract 15 seconds')} className="h-9 px-2 rounded-lg border border-border bg-surface-secondary hover:bg-background text-[11px] font-bold text-foreground active:scale-95 transition-transform cursor-pointer tabular-nums">
            -15s
          </button>
          <button type="button" onClick={() => handleAdjustSeconds(30)} aria-label={t('Sumar 30 segundos', 'Add 30 seconds')} className="h-9 px-2 rounded-lg border border-border bg-surface-secondary hover:bg-background text-[11px] font-bold text-foreground active:scale-95 transition-transform cursor-pointer tabular-nums">
            +30s
          </button>

          <button
            type="button"
            onClick={() => (isFinished ? handleRestart() : setIsRunning((r) => !r))}
            aria-label={action.label[locale]}
            className={`w-9 h-9 rounded-lg flex items-center justify-center active:scale-95 transition-transform cursor-pointer ${action.btnClass}`}
          >
            <ActionIcon className={action.iconClass} aria-hidden="true" />
          </button>

          {!isFinished && (
            <button type="button" onClick={handleRestart} aria-label={t('Reiniciar temporizador', 'Restart timer')} title={t('Reiniciar', 'Restart')} className="hidden sm:flex w-8 h-9 rounded-lg text-muted hover:text-foreground hover:bg-surface-secondary items-center justify-center transition-colors cursor-pointer">
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          )}

          <button type="button" onClick={onClose} aria-label={t('Cerrar temporizador de descanso', 'Close rest timer')} title={t('Cerrar', 'Close')} className="w-8 h-9 rounded-lg text-muted hover:text-foreground hover:bg-surface-secondary flex items-center justify-center transition-colors cursor-pointer">
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}
