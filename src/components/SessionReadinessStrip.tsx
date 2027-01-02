import { useState } from 'react';
import useSWR from 'swr';
import { Activity, Check, ChevronDown, ChevronUp } from 'lucide-react';
import { getSessionCheckin, saveSessionCheckin } from '../lib/api';
import { useT } from '../lib/i18n';
import type { SessionCheckin, SessionCheckinInput } from '../types';

function ScorePills({
  label,
  value,
  max,
  onChange
}: {
  label: string;
  value: number | null;
  max: 5 | 10;
  onChange: (next: number | null) => void;
}) {
  const values = Array.from({ length: max }, (_, i) => i + 1);
  return (
    <div className="space-y-1">
      <span className="text-[11px] font-semibold text-muted block">{label}</span>
      <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-1">
        {values.map((score) => {
          const active = value === score;
          return (
            <button
              key={score}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => onChange(active ? null : score)}
              className={`min-w-[28px] h-7 px-1.5 rounded-md border text-[11px] font-bold tabular-nums transition-colors cursor-pointer ${
                active
                  ? 'bg-emerald-500 border-emerald-500 text-slate-950'
                  : 'bg-background border-border text-muted hover:text-foreground hover:border-foreground/30'
              }`}
            >
              {score}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function buildInitialReadiness(initial: SessionCheckin | null, dateStr: string): SessionCheckinInput {
  if (!initial) {
    return { date: dateStr, sleep_score: null, energy_score: null, soreness_score: null, session_rpe: null, notes: '' };
  }
  return {
    date: dateStr,
    sleep_score: initial.sleep_score,
    energy_score: initial.energy_score,
    soreness_score: initial.soreness_score,
    session_rpe: initial.session_rpe,
    notes: initial.notes
  };
}

function ReadinessEditor({
  initial,
  dateStr,
  onSave,
  onCancel
}: {
  initial: SessionCheckin | null;
  dateStr: string;
  onSave: (input: SessionCheckinInput) => Promise<void>;
  onCancel: () => void;
}) {
  const { t } = useT();
  const [draft, setDraft] = useState<SessionCheckinInput>(() => buildInitialReadiness(initial, dateStr));
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSaving(true);
      await onSave({ ...draft, notes: draft.notes.trim() });
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="px-3 pb-3 pt-2 border-t border-border/70 space-y-3">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <ScorePills
          label={t('Sueño (1-5)', 'Sleep (1-5)')}
          value={draft.sleep_score}
          max={5}
          onChange={(v) => setDraft((prev) => ({ ...prev, sleep_score: v }))}
        />
        <ScorePills
          label={t('Energía (1-5)', 'Energy (1-5)')}
          value={draft.energy_score}
          max={5}
          onChange={(v) => setDraft((prev) => ({ ...prev, energy_score: v }))}
        />
        <ScorePills
          label={t('Fatiga / dolor (1-5)', 'Soreness (1-5)')}
          value={draft.soreness_score}
          max={5}
          onChange={(v) => setDraft((prev) => ({ ...prev, soreness_score: v }))}
        />
      </div>

      <ScorePills
        label={t('Esfuerzo percibido RPE (1-10)', 'Session RPE (1-10)')}
        value={draft.session_rpe}
        max={10}
        onChange={(v) => setDraft((prev) => ({ ...prev, session_rpe: v }))}
      />

      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
        <input
          id={`checkin-note-${dateStr}`}
          type="text"
          value={draft.notes}
          onChange={(e) => setDraft((prev) => ({ ...prev, notes: e.target.value }))}
          aria-label={t('Nota de check-in de sesión', 'Session check-in note')}
          placeholder={t('Nota breve (molestias, descanso, estrés)…', 'Short note (soreness, recovery, stress)…')}
          className="flex-1 h-8 px-2.5 rounded-lg border border-border bg-background text-xs text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/50"
        />
        <div className="flex items-center justify-end gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onCancel}
            className="h-8 px-2.5 rounded-lg text-xs font-semibold text-muted hover:text-foreground hover:bg-surface-secondary cursor-pointer"
          >
            {t('Cerrar', 'Close')}
          </button>
          <button
            type="submit"
            disabled={saving}
            className="h-8 px-3 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-bold text-xs inline-flex items-center gap-1 cursor-pointer"
          >
            <Check className="w-3.5 h-3.5 stroke-[2.5]" aria-hidden="true" />
            <span>{saving ? t('Guardando…', 'Saving…') : t('Guardar', 'Save')}</span>
          </button>
        </div>
      </div>
    </form>
  );
}

function buildSummaryBits(checkin: SessionCheckin | null, t: (es: string, en: string) => string): string[] {
  if (!checkin) return [];
  const bits: string[] = [];
  if (checkin.sleep_score !== null) bits.push(`${t('Sueño', 'Sleep')} ${checkin.sleep_score}/5`);
  if (checkin.energy_score !== null) bits.push(`${t('Energía', 'Energy')} ${checkin.energy_score}/5`);
  if (checkin.soreness_score !== null) bits.push(`${t('Fatiga', 'Soreness')} ${checkin.soreness_score}/5`);
  if (checkin.session_rpe !== null) bits.push(`RPE ${checkin.session_rpe}/10`);
  return bits;
}

export default function SessionReadinessStrip({
  clientId,
  dateStr
}: {
  clientId: string;
  dateStr: string;
}) {
  const { t } = useT();
  const [expanded, setExpanded] = useState(false);
  const { data: checkin = null, mutate } = useSWR<SessionCheckin | null>(
    ['checkin', clientId, dateStr],
    () => getSessionCheckin(clientId, dateStr),
    { revalidateOnFocus: false }
  );

  const summaryBits = buildSummaryBits(checkin, t);

  const handleSave = async (input: SessionCheckinInput) => {
    const saved = await saveSessionCheckin(clientId, input);
    await mutate(saved, { revalidate: false });
    setExpanded(false);
  };

  return (
    <section
      aria-label={t('Check-in de preparación y fatiga', 'Session readiness and fatigue check-in')}
      className="rounded-xl border border-border bg-surface/80 overflow-hidden"
    >
      <button
        type="button"
        aria-expanded={expanded}
        onClick={() => setExpanded((prev) => !prev)}
        className="w-full px-3 py-2 flex items-center justify-between gap-2 text-left hover:bg-surface-secondary/40 transition-colors cursor-pointer"
      >
        <div className="flex items-center gap-2 min-w-0 flex-wrap">
          <Activity className="w-3.5 h-3.5 text-emerald-500 shrink-0" aria-hidden="true" />
          <span className="text-xs font-semibold text-foreground">
            {t('Check-in de sesión', 'Session check-in')}
          </span>
          {summaryBits.length > 0 ? (
            <span className="text-[11px] text-muted tabular-nums truncate">{summaryBits.join(' · ')}</span>
          ) : (
            <span className="text-[11px] text-muted/80 truncate">
              {t('Sueño, energía, fatiga y RPE', 'Sleep, energy, soreness & RPE')}
            </span>
          )}
        </div>
        {expanded ? (
          <ChevronUp className="w-4 h-4 text-muted shrink-0" aria-hidden="true" />
        ) : (
          <ChevronDown className="w-4 h-4 text-muted shrink-0" aria-hidden="true" />
        )}
      </button>

      {expanded && (
        <ReadinessEditor
          key={`${clientId}_${dateStr}_${checkin?.updated_at ?? 'new'}`}
          initial={checkin}
          dateStr={dateStr}
          onSave={handleSave}
          onCancel={() => setExpanded(false)}
        />
      )}
    </section>
  );
}
