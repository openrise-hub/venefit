import useSWR from 'swr';
import { AlertCircle, CalendarCheck, CheckCircle2, Flame, RotateCcw, XCircle } from 'lucide-react';
import { getClientAdherence } from '../../lib/api';
import { getIntlLocale, useT, type Locale } from '../../lib/i18n';
import type { AdherenceSummary } from '../../types';

function formatAttendanceDate(dateStr: string, locale: Locale): string {
  const parsed = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return dateStr;
  return parsed.toLocaleDateString(getIntlLocale(locale), {
    weekday: 'short',
    day: 'numeric',
    month: 'short'
  });
}

function AdherenceMetricTile({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="rounded-xl border border-border bg-surface p-3.5 space-y-0.5">
      <div className="text-[11px] font-semibold text-muted">{label}</div>
      <div className="text-lg font-bold text-foreground tabular-nums">{value}</div>
      {sub && <div className="text-[11px] text-muted tabular-nums">{sub}</div>}
    </div>
  );
}

function AdherenceSummaryContent({ data }: { data: AdherenceSummary }) {
  const { locale, t } = useT();
  const rate30 = data.window30d.ratePct !== null ? `${data.window30d.ratePct}%` : '--';
  const rateOverall = data.overall.ratePct !== null ? `${data.overall.ratePct}%` : '--';
  const lastDate = data.lastTrainedDate ? formatAttendanceDate(data.lastTrainedDate, locale) : '--';
  const streakUnit =
    data.currentWeekStreak === 1 ? t('semana activa', 'active week') : t('semanas seguidas', 'consecutive weeks');

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        <AdherenceMetricTile
          label={t('Últimos 30 días', 'Last 30 days')}
          value={rate30}
          sub={`${data.window30d.completed}/${data.window30d.scheduled} ${t('sesiones', 'sessions')}`}
        />
        <AdherenceMetricTile
          label={t('Histórico total', 'All-time')}
          value={rateOverall}
          sub={`${data.overall.completed}/${data.overall.scheduled} ${t('sesiones', 'sessions')}`}
        />
        <AdherenceMetricTile
          label={t('Racha semanal', 'Week streak')}
          value={`${data.currentWeekStreak}`}
          sub={streakUnit}
        />
        <AdherenceMetricTile
          label={t('Último entreno', 'Last trained')}
          value={lastDate}
          sub={data.lastTrainedDate ? undefined : t('Sin registro', 'No log yet')}
        />
      </div>

      <div className="space-y-2">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-muted">
          <Flame className="w-3.5 h-3.5 text-emerald-500" aria-hidden="true" />
          <span>{t('Sesiones recientes programadas', 'Recent scheduled sessions')}</span>
        </div>

        <div className="rounded-xl border border-border bg-surface divide-y divide-border overflow-hidden">
          {data.recentSessions.map((sess) => (
            <div key={`${sess.date}-${sess.routineName}`} className="px-3.5 py-2.5 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                {sess.attended ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" aria-hidden="true" />
                ) : (
                  <XCircle className="w-4 h-4 text-muted/60 shrink-0" aria-hidden="true" />
                )}
                <div className="min-w-0">
                  <div className="text-xs font-bold text-foreground truncate">{sess.routineName}</div>
                  <div className="text-[11px] text-muted tabular-nums">{formatAttendanceDate(sess.date, locale)}</div>
                </div>
              </div>
              <span
                className={`text-xs font-bold tabular-nums shrink-0 ${
                  sess.attended ? 'text-emerald-500' : 'text-muted'
                }`}
              >
                {sess.completedSets}/{sess.totalSets} {t('series', 'sets')}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export default function AdherenceView({ clientId }: { clientId: string }) {
  const { t } = useT();
  const { data, error, isLoading, mutate } = useSWR<AdherenceSummary>(
    ['client_adherence', clientId],
    () => getClientAdherence(clientId),
    { revalidateOnFocus: false }
  );

  if (isLoading && !data) {
    return (
      <div role="status" aria-busy="true" className="space-y-3">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <div className="skeleton-block h-20" />
          <div className="skeleton-block h-20" />
          <div className="skeleton-block h-20" />
          <div className="skeleton-block h-20" />
        </div>
        <div className="skeleton-block h-44" />
      </div>
    );
  }

  if (error && !data) {
    return (
      <div role="alert" className="rounded-xl border border-rose-500/35 bg-surface p-6 text-center space-y-3">
        <AlertCircle className="w-6 h-6 text-rose-500 mx-auto" aria-hidden="true" />
        <p className="text-xs text-muted">{t('No se pudo cargar la adherencia.', 'Could not load adherence.')}</p>
        <button
          type="button"
          onClick={() => void mutate()}
          className="h-9 px-3.5 rounded-lg border border-border bg-surface-secondary text-xs font-semibold text-foreground inline-flex items-center gap-1.5 cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{t('Reintentar', 'Retry')}</span>
        </button>
      </div>
    );
  }

  if (!data || data.overall.scheduled === 0) {
    return (
      <div className="rounded-xl border border-border bg-surface p-8 text-center">
        <CalendarCheck className="w-6 h-6 text-muted mx-auto mb-2.5" aria-hidden="true" />
        <h3 className="text-sm font-bold text-foreground mb-1">
          {t('Sin sesiones pasadas registradas', 'No past sessions yet')}
        </h3>
        <p className="text-xs text-muted max-w-sm mx-auto">
          {t(
            'A medida que se programen y completen sesiones verás aquí el porcentaje de cumplimiento y rachas.',
            'As sessions are scheduled and logged, attendance rate and weekly streaks appear here.'
          )}
        </p>
      </div>
    );
  }

  return <AdherenceSummaryContent data={data} />;
}
