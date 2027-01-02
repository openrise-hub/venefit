import useSWR from 'swr';
import { Calendar, ExternalLink, Printer, Ruler, ShieldAlert } from 'lucide-react';
import { isSafeVideoUrl } from '../../shared/blueprint';
import { computeMeasurementComparison, type MeasurementMetricKey } from '../../shared/progress';
import { getPublicSharedClient } from '../lib/api';
import { getIntlLocale, setLocale, useT, type Locale } from '../lib/i18n';
import { translateExerciseName, translateMuscle } from '../lib/i18nCatalog';
import type { SharedClientPayload, SharedWorkoutDay } from '../types';
import VenefitLogo from './VenefitLogo';

const SHARED_METRIC_LABELS: Record<Locale, Record<MeasurementMetricKey, string>> = {
  es: {
    weight: 'Peso corporal',
    body_fat_pct: 'Grasa corporal',
    neck: 'Cuello',
    shoulders: 'Hombros',
    chest: 'Pecho',
    waist: 'Cintura',
    hips: 'Cadera',
    left_arm: 'Brazo izq.',
    right_arm: 'Brazo der.',
    left_thigh: 'Muslo izq.',
    right_thigh: 'Muslo der.',
    left_calf: 'Pantorrilla izq.',
    right_calf: 'Pantorrilla der.'
  },
  en: {
    weight: 'Body weight',
    body_fat_pct: 'Body fat',
    neck: 'Neck',
    shoulders: 'Shoulders',
    chest: 'Chest',
    waist: 'Waist',
    hips: 'Hips',
    left_arm: 'Left arm',
    right_arm: 'Right arm',
    left_thigh: 'Left thigh',
    right_thigh: 'Right thigh',
    left_calf: 'Left calf',
    right_calf: 'Right calf'
  }
};

function formatDate(dateStr: string, locale: Locale): string {
  const parsed = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return dateStr;
  return parsed.toLocaleDateString(getIntlLocale(locale), { weekday: 'short', day: 'numeric', month: 'short' });
}

function formatMeasurementDate(dateStr: string, locale: Locale): string {
  const parsed = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return dateStr;
  return parsed.toLocaleDateString(getIntlLocale(locale), { day: 'numeric', month: 'short', year: 'numeric' });
}

function SharedDayCard({ day }: { day: SharedWorkoutDay }) {
  const { locale, t } = useT();
  if (!day.routineName) return null;

  return (
    <article className="rounded-xl border border-border bg-surface p-4 space-y-2.5 break-inside-avoid">
      <div className="flex items-baseline justify-between gap-2 border-b border-border/70 pb-2">
        <div className="min-w-0">
          <h3 className="text-sm font-bold text-foreground truncate">{day.routineName}</h3>
          {day.muscleGroups.length > 0 && (
            <p className="text-[11px] text-muted truncate">
              {day.muscleGroups.map((m) => translateMuscle(m, locale)).join(', ')}
            </p>
          )}
        </div>
        <span className="text-xs font-semibold text-muted shrink-0 tabular-nums">{formatDate(day.date, locale)}</span>
      </div>

      <div className="divide-y divide-border/60">
        {day.exercises.map((ex, idx) => {
          const name = translateExerciseName(ex.name, locale, ex.exercise_id);
          const safeVideo = ex.video_url && isSafeVideoUrl(ex.video_url) ? ex.video_url : '';
          return (
            <div key={ex.id} className="py-2 flex items-center justify-between gap-2 text-xs">
              <div className="min-w-0 flex items-center gap-1.5">
                <span className="text-[11px] text-muted font-mono tabular-nums">{idx + 1}.</span>
                <span className="font-semibold text-foreground truncate">{name}</span>
                {safeVideo && (
                  <a
                    href={safeVideo}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="print:hidden text-emerald-500 hover:underline inline-flex items-center gap-0.5 shrink-0"
                  >
                    <ExternalLink className="w-3 h-3" aria-hidden="true" />
                    <span className="text-[10px] font-bold">{t('Demo', 'Demo')}</span>
                  </a>
                )}
              </div>
              <span className="text-muted font-semibold tabular-nums shrink-0">
                {ex.target_sets}×{ex.target_reps}
                {ex.target_weight > 0 ? ` @ ${ex.target_weight}${ex.weight_unit}` : ''} · RIR {ex.target_rir}
              </span>
            </div>
          );
        })}
      </div>
    </article>
  );
}

function SharedMeasurementsSection({ data }: { data: SharedClientPayload }) {
  const { locale, t } = useT();
  const current = data.measurements[0] ?? null;
  const previous = data.measurements[1] ?? null;
  if (!current) return null;

  const rows = computeMeasurementComparison(previous, current, current.weight_unit, current.length_unit);
  if (rows.length === 0) return null;

  return (
    <section className="space-y-2.5 break-inside-avoid">
      <div className="flex items-center gap-1.5 text-sm font-bold text-foreground">
        <Ruler className="w-4 h-4 text-emerald-500" aria-hidden="true" />
        <h2>{t('Medidas corporales', 'Body measurements')}</h2>
      </div>

      <div className="rounded-xl border border-border bg-surface overflow-hidden">
        <table className="w-full text-xs text-left border-collapse">
          <thead>
            <tr className="border-b border-border bg-surface-secondary/40 text-[11px] font-semibold text-muted">
              <th scope="col" className="py-2.5 pl-3.5 pr-2">{t('Medida', 'Metric')}</th>
              {previous && <th scope="col" className="py-2.5 px-2 text-right">{t('Anterior', 'Previous')}</th>}
              <th scope="col" className="py-2.5 px-2 text-right">{t('Actual', 'Current')}</th>
              {previous && <th scope="col" className="py-2.5 pl-2 pr-3.5 text-right">{t('Cambio', 'Change')}</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-border/70">
            {rows.map((row) => (
              <tr key={row.key}>
                <td className="py-2 pl-3.5 pr-2 font-semibold text-foreground">{SHARED_METRIC_LABELS[locale][row.key]}</td>
                {previous && (
                  <td className="py-2 px-2 text-right tabular-nums">
                    <div>{row.before !== null ? `${row.before} ${row.unit}` : '--'}</div>
                    <div className="text-[10px] text-muted">{formatMeasurementDate(previous.date, locale)}</div>
                  </td>
                )}
                <td className="py-2 px-2 text-right tabular-nums">
                  <div className="font-bold text-foreground">{row.after !== null ? `${row.after} ${row.unit}` : '--'}</div>
                  <div className="text-[10px] text-muted">{formatMeasurementDate(current.date, locale)}</div>
                </td>
                {previous && (
                  <td className="py-2 pl-2 pr-3.5 text-right font-bold tabular-nums text-emerald-500">
                    {row.delta !== null ? `${row.delta > 0 ? '+' : ''}${row.delta} ${row.unit}` : '--'}
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export default function SharedClientView({ token }: { token: string }) {
  const { locale, t } = useT();
  const { data, isLoading } = useSWR<SharedClientPayload | null>(
    ['public_share', token],
    () => getPublicSharedClient(token),
    { revalidateOnFocus: false }
  );

  if (isLoading) {
    return (
      <div className="min-h-dvh bg-background text-foreground p-6 max-w-3xl mx-auto space-y-4">
        <div className="skeleton-block h-12 w-48" />
        <div className="skeleton-block h-44 w-full" />
        <div className="skeleton-block h-44 w-full" />
      </div>
    );
  }

  if (!data) {
    return (
      <div className="min-h-dvh bg-background text-foreground flex items-center justify-center p-6">
        <div className="max-w-sm w-full rounded-xl border border-border bg-surface p-7 text-center space-y-3">
          <ShieldAlert className="w-7 h-7 text-rose-500 mx-auto" aria-hidden="true" />
          <h1 className="text-base font-bold text-foreground">
            {t('Enlace no disponible', 'Link unavailable')}
          </h1>
          <p className="text-xs text-muted leading-relaxed">
            {t(
              'Este enlace fue revocado o ya no es válido. Pide a tu entrenador un enlace actualizado.',
              'This share link was revoked or is no longer valid. Ask your coach for an updated link.'
            )}
          </p>
          <a
            href="/"
            className="inline-flex items-center justify-center h-9 px-4 rounded-lg bg-emerald-500 text-slate-950 font-bold text-xs"
          >
            {t('Ir a Venefit', 'Go to Venefit')}
          </a>
        </div>
      </div>
    );
  }

  const scheduledDays = data.weekWorkouts.filter((d) => Boolean(d.routineName));
  const adherenceRate = data.adherence.window30d.ratePct !== null ? `${data.adherence.window30d.ratePct}%` : '--';

  return (
    <div className="min-h-dvh bg-background text-foreground py-6 px-4 sm:px-6">
      <div className="max-w-3xl mx-auto space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <VenefitLogo className="w-8 h-8 shrink-0" />
            <div className="min-w-0">
              <h1 className="text-lg font-bold font-heading text-foreground truncate">{data.clientName}</h1>
              <p className="text-xs text-muted truncate">
                {data.clientGoal || t('Plan de entrenamiento', 'Training program')}
                {data.trainerName ? ` · ${t('Entrenador', 'Coach')}: ${data.trainerName}` : ''}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 print:hidden">
            <button
              type="button"
              onClick={() => setLocale(locale === 'es' ? 'en' : 'es')}
              className="h-8 px-2.5 rounded-lg border border-border bg-surface text-xs font-semibold text-foreground cursor-pointer"
            >
              {locale === 'es' ? 'EN' : 'ES'}
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="h-8 px-3 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t('Imprimir / PDF', 'Print / PDF')}</span>
            </button>
          </div>
        </header>

        <section className="grid grid-cols-3 gap-2.5">
          <div className="rounded-xl border border-border bg-surface p-3">
            <div className="text-[11px] text-muted font-semibold">{t('Adherencia 30d', '30d adherence')}</div>
            <div className="text-base font-bold text-emerald-500 tabular-nums mt-0.5">{adherenceRate}</div>
          </div>
          <div className="rounded-xl border border-border bg-surface p-3">
            <div className="text-[11px] text-muted font-semibold">{t('Racha semanal', 'Week streak')}</div>
            <div className="text-base font-bold text-foreground tabular-nums mt-0.5">{data.adherence.currentWeekStreak}</div>
          </div>
          <div className="rounded-xl border border-border bg-surface p-3">
            <div className="text-[11px] text-muted font-semibold">{t('Sesiones esta sem.', 'Sessions this wk')}</div>
            <div className="text-base font-bold text-foreground tabular-nums mt-0.5">{scheduledDays.length}</div>
          </div>
        </section>

        <section className="space-y-3">
          <div className="flex items-center gap-1.5 text-sm font-bold text-foreground">
            <Calendar className="w-4 h-4 text-emerald-500" aria-hidden="true" />
            <h2>{t('Entrenamientos de esta semana', 'This week’s training')}</h2>
          </div>

          {scheduledDays.length === 0 ? (
            <p className="text-xs text-muted rounded-xl border border-border bg-surface p-5 text-center">
              {t('Sin sesiones programadas para esta semana.', 'No workouts scheduled for this week.')}
            </p>
          ) : (
            <div className="space-y-3">
              {scheduledDays.map((day) => (
                <SharedDayCard key={day.date} day={day} />
              ))}
            </div>
          )}
        </section>

        <SharedMeasurementsSection data={data} />
      </div>
    </div>
  );
}
