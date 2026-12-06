import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Play, Pause, RotateCcw, X, Timer } from 'lucide-react';
import { formatTime } from '../lib/utils';

interface RestTimerProps {
  initialSeconds?: number;
  exerciseLabel?: string;
  triggerId?: number;
  onClose: () => void;
}

export default function RestTimer({
  initialSeconds = 90,
  exerciseLabel,
  triggerId = 0,
  onClose
}: RestTimerProps) {
  const [totalSeconds, setTotalSeconds] = useState(initialSeconds);
  const [timeLeft, setTimeLeft] = useState(initialSeconds);
  const [isRunning, setIsRunning] = useState(true);
  const [isFinished, setIsFinished] = useState(false);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const alertedRef = useRef(false);

  // Reset cleanly whenever a new timer is triggered or duration changes
  useEffect(() => {
    setTotalSeconds(initialSeconds);
    setTimeLeft(initialSeconds);
    setIsRunning(true);
    setIsFinished(false);
    alertedRef.current = false;
  }, [initialSeconds, triggerId]);

  // Clean up Web Audio context on unmount
  useEffect(() => {
    return () => {
      if (audioCtxRef.current && audioCtxRef.current.state !== 'closed') {
        audioCtxRef.current.close().catch(() => {});
      }
    };
  }, []);

  const playAlertBeep = useCallback(() => {
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return;
      if (!audioCtxRef.current || audioCtxRef.current.state === 'closed') {
        audioCtxRef.current = new AudioCtx();
      }
      const ctx = audioCtxRef.current;
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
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
  }, []);

  // Pure countdown tick (no side effects inside state updater)
  useEffect(() => {
    if (!isRunning || timeLeft <= 0) return;

    const interval = setInterval(() => {
      setTimeLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);

    return () => clearInterval(interval);
  }, [isRunning, timeLeft <= 0]);

  // Handle completion side effects cleanly outside state updaters
  useEffect(() => {
    if (timeLeft === 0 && !alertedRef.current) {
      alertedRef.current = true;
      setIsRunning(false);
      setIsFinished(true);
      playAlertBeep();
      if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
        try {
          navigator.vibrate([180, 90, 180]);
        } catch {}
      }
    }
  }, [timeLeft, playAlertBeep]);

  const handleAdjustSeconds = (delta: number) => {
    setTimeLeft((prev) => {
      const next = Math.max(0, prev + delta);
      if (next > 0) {
        setTotalSeconds((tot) => Math.max(tot, next));
        if (isFinished) {
          alertedRef.current = false;
          setIsFinished(false);
          setIsRunning(true);
        }
      }
      return next;
    });
  };

  const handleRestart = () => {
    alertedRef.current = false;
    setTotalSeconds(initialSeconds);
    setTimeLeft(initialSeconds);
    setIsFinished(false);
    setIsRunning(true);
  };

  const safeTotal = Math.max(1, totalSeconds);
  const progressPercent = Math.min(100, Math.max(0, ((safeTotal - timeLeft) / safeTotal) * 100));

  return (
    <div
      role="timer"
      aria-label="Temporizador de descanso entre series"
      aria-live="polite"
      className="fixed bottom-[68px] lg:bottom-5 left-3 right-3 sm:left-auto sm:right-5 sm:w-[376px] z-40 rounded-xl border border-border bg-surface text-foreground overflow-hidden transition-colors"
    >
      {/* Crisp 2px top progress hairline (zero glow) */}
      <div className="h-0.5 w-full bg-surface-secondary">
        <div
          className={`h-full transition-[width] duration-300 ${
            isFinished ? 'bg-rose-500' : 'bg-emerald-500'
          }`}
          style={{ width: `${progressPercent}%` }}
        />
      </div>

      <div className="px-3 py-2.5 flex items-center justify-between gap-2.5">
        {/* Left: Status & Time */}
        <div className="flex items-center gap-2.5 min-w-0">
          <div
            className={`w-9 h-9 rounded-lg border flex items-center justify-center shrink-0 ${
              isFinished
                ? 'bg-rose-500/15 border-rose-500/40 text-rose-500'
                : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-500'
            }`}
          >
            <Timer className="w-4 h-4" aria-hidden="true" />
          </div>

          <div className="min-w-0">
            <div className="flex items-baseline gap-1.5">
              <span
                className={`text-lg sm:text-xl font-black tracking-tight tabular-nums font-mono leading-none ${
                  isFinished ? 'text-rose-500' : 'text-foreground'
                }`}
              >
                {formatTime(timeLeft)}
              </span>
              <span
                className={`text-[10px] font-bold uppercase tracking-wider shrink-0 ${
                  isFinished ? 'text-rose-500 inline' : 'text-muted hidden sm:inline'
                }`}
              >
                {isFinished ? 'Listo' : 'Descanso'}
              </span>
            </div>
            {exerciseLabel && (
              <p className="text-[11px] text-muted truncate mt-0.5 leading-tight">
                {exerciseLabel}
              </p>
            )}
          </div>
        </div>

        {/* Right: Ergonomic Controls */}
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => handleAdjustSeconds(-15)}
            aria-label="Restar 15 segundos"
            className="h-9 px-2 rounded-lg border border-border bg-surface-secondary hover:bg-background text-[11px] font-bold text-foreground active:scale-95 transition-transform cursor-pointer tabular-nums"
          >
            -15s
          </button>
          <button
            type="button"
            onClick={() => handleAdjustSeconds(30)}
            aria-label="Sumar 30 segundos"
            className="h-9 px-2 rounded-lg border border-border bg-surface-secondary hover:bg-background text-[11px] font-bold text-foreground active:scale-95 transition-transform cursor-pointer tabular-nums"
          >
            +30s
          </button>

          <button
            type="button"
            onClick={() => (isFinished ? handleRestart() : setIsRunning((r) => !r))}
            aria-label={isFinished ? 'Reiniciar temporizador' : isRunning ? 'Pausar temporizador' : 'Reanudar temporizador'}
            className={`w-9 h-9 rounded-lg flex items-center justify-center active:scale-95 transition-transform cursor-pointer ${
              isRunning
                ? 'bg-surface-secondary border border-border text-foreground hover:border-foreground/30'
                : 'bg-emerald-500 text-slate-950 font-bold'
            }`}
          >
            {isFinished ? (
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
            ) : isRunning ? (
              <Pause className="w-4 h-4" aria-hidden="true" />
            ) : (
              <Play className="w-4 h-4 fill-current" aria-hidden="true" />
            )}
          </button>

          {!isFinished && (
            <button
              type="button"
              onClick={handleRestart}
              aria-label="Reiniciar temporizador"
              title="Reiniciar"
              className="hidden sm:flex w-8 h-9 rounded-lg text-muted hover:text-foreground hover:bg-surface-secondary items-center justify-center transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          )}

          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar temporizador de descanso"
            title="Cerrar"
            className="w-8 h-9 rounded-lg text-muted hover:text-foreground hover:bg-surface-secondary flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}
