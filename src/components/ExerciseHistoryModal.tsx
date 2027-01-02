import useSWR from 'swr';
import { ModalBackdrop, ModalBody, ModalContainer, ModalDialog, ModalHeader, ModalHeading } from '@heroui/react';
import { AlertCircle, History, RotateCcw, Trophy } from 'lucide-react';
import { getExerciseHistory } from '../lib/api';
import { getIntlLocale, useT, type Locale } from '../lib/i18n';
import { translateExerciseName, translateMuscle } from '../lib/i18nCatalog';
import type { ExerciseHistoryResponse } from '../types';
import ModalCloseButton from './ModalCloseButton';

interface ExerciseHistoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  clientId: string;
  exerciseId: string;
  fallbackName: string;
}

function formatShortDate(dateStr: string, locale: Locale): string {
  const parsed = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return dateStr;
  return parsed.toLocaleDateString(getIntlLocale(locale), { day: 'numeric', month: 'short', year: 'numeric' });
}

function PrStatCard({ label, value, sub, date }: { label: string; value: string; sub?: string; date: string | null }) {
  const { locale } = useT();
  return (
    <div className="rounded-xl border border-border bg-background/70 p-3 space-y-0.5">
      <div className="text-[11px] font-semibold text-muted flex items-center gap-1">
        <Trophy className="w-3 h-3 text-emerald-500 shrink-0" aria-hidden="true" />
        <span className="truncate">{label}</span>
      </div>
      <div className="text-sm sm:text-base font-bold text-foreground tabular-nums">{value}</div>
      {sub && <div className="text-[11px] text-muted tabular-nums">{sub}</div>}
      {date && <div className="text-[10px] text-muted/85 tabular-nums">{formatShortDate(date, locale)}</div>}
    </div>
  );
}

function formatHeaviestCard(pr: ExerciseHistoryResponse['prs']['heaviestLoad']) {
  return pr ? { value: `${pr.weightKg} kg`, sub: `${pr.reps} reps`, date: pr.date } : { value: '--', sub: undefined, date: null };
}

function formatE1rmCard(pr: ExerciseHistoryResponse['prs']['bestE1rm']) {
  return pr
    ? { value: `${pr.e1rmKg} kg`, sub: `${pr.weightKg} kg × ${pr.reps}`, date: pr.date }
    : { value: '--', sub: undefined, date: null };
}

function formatVolumeCard(pr: ExerciseHistoryResponse['prs']['bestSessionVolume'], locale: Locale) {
  return pr
    ? { value: `${pr.volumeKg.toLocaleString(getIntlLocale(locale))} kg`, date: pr.date }
    : { value: '--', date: null };
}

function HistoryPrGrid({ data }: { data: ExerciseHistoryResponse }) {
  const { locale, t } = useT();
  const heaviest = formatHeaviestCard(data.prs.heaviestLoad);
  const e1rm = formatE1rmCard(data.prs.bestE1rm);
  const volume = formatVolumeCard(data.prs.bestSessionVolume, locale);
  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
      <PrStatCard label={t('Carga máxima', 'Heaviest load')} value={heaviest.value} sub={heaviest.sub} date={heaviest.date} />
      <PrStatCard label={t('1RM estimado', 'Estimated 1RM')} value={e1rm.value} sub={e1rm.sub} date={e1rm.date} />
      <PrStatCard label={t('Mejor volumen', 'Best volume')} value={volume.value} date={volume.date} />
    </div>
  );
}

function HistorySessionsTable({ data }: { data: ExerciseHistoryResponse }) {
  const { locale, t } = useT();
  return (
    <div className="rounded-xl border border-border bg-background/50 overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-xs text-left border-collapse" aria-label={t('Historial por fecha', 'Session history by date')}>
          <thead>
            <tr className="border-b border-border bg-surface-secondary/40 text-[11px] font-semibold text-muted">
              <th scope="col" className="py-2 pl-3 pr-2">{t('Fecha', 'Date')}</th>
              <th scope="col" className="py-2 px-2">{t('Series registradas', 'Logged sets')}</th>
              <th scope="col" className="py-2 px-2 text-right">{t('e1RM', 'e1RM')}</th>
              <th scope="col" className="py-2 pl-2 pr-3 text-right">{t('Volumen', 'Volume')}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/70">
            {data.sessions.map((sess) => {
              const setsSummary = sess.sets
                .map((s) => `${s.weight_used}${s.weight_unit}×${s.completed_reps}`)
                .join(', ');
              return (
                <tr key={sess.date}>
                  <td className="py-2 pl-3 pr-2 font-semibold text-foreground whitespace-nowrap tabular-nums">
                    {formatShortDate(sess.date, locale)}
                  </td>
                  <td className="py-2 px-2 text-muted tabular-nums">{setsSummary}</td>
                  <td className="py-2 px-2 text-right font-semibold text-emerald-500 whitespace-nowrap tabular-nums">
                    {sess.bestE1rmKg > 0 ? `${sess.bestE1rmKg} kg` : '--'}
                  </td>
                  <td className="py-2 pl-2 pr-3 text-right font-semibold text-foreground whitespace-nowrap tabular-nums">
                    {sess.totalVolumeKg.toLocaleString(getIntlLocale(locale))} kg
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function HistoryModalBody({
  data,
  isLoading,
  error,
  onRetry
}: {
  data: ExerciseHistoryResponse | undefined;
  isLoading: boolean;
  error: unknown;
  onRetry: () => void;
}) {
  const { t } = useT();
  if (isLoading && !data) {
    return (
      <div role="status" aria-busy="true" className="space-y-3">
        <div className="grid grid-cols-3 gap-2.5">
          <div className="skeleton-block h-20" />
          <div className="skeleton-block h-20" />
          <div className="skeleton-block h-20" />
        </div>
        <div className="skeleton-block h-40" />
      </div>
    );
  }
  if (error && !data) {
    return (
      <div role="alert" className="text-center py-6 space-y-2.5">
        <AlertCircle className="w-6 h-6 text-rose-500 mx-auto" aria-hidden="true" />
        <p className="text-xs text-muted">{t('No se pudo cargar el historial.', 'Could not load history.')}</p>
        <button
          type="button"
          onClick={onRetry}
          className="h-8 px-3 rounded-lg border border-border bg-surface-secondary text-xs font-semibold text-foreground inline-flex items-center gap-1.5 cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{t('Reintentar', 'Retry')}</span>
        </button>
      </div>
    );
  }
  if (!data || data.sessions.length === 0) {
    return (
      <div className="text-center py-8 space-y-1.5">
        <History className="w-6 h-6 text-muted mx-auto" aria-hidden="true" />
        <p className="text-sm font-bold text-foreground">
          {t('Sin series completadas todavía', 'No completed sets logged yet')}
        </p>
        <p className="text-xs text-muted max-w-xs mx-auto">
          {t(
            'Completa al menos una serie para calcular récords personales y evolución de 1RM.',
            'Log at least one completed set to track personal records and e1RM progression.'
          )}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <HistoryPrGrid data={data} />
      <HistorySessionsTable data={data} />
    </div>
  );
}

export default function ExerciseHistoryModal({
  isOpen,
  onClose,
  clientId,
  exerciseId,
  fallbackName
}: ExerciseHistoryModalProps) {
  const { locale, t } = useT();
  const { data, error, isLoading, mutate } = useSWR<ExerciseHistoryResponse>(
    isOpen ? ['exercise_history', clientId, exerciseId] : null,
    () => getExerciseHistory(clientId, exerciseId),
    { revalidateOnFocus: false }
  );

  if (!isOpen) return null;

  const rawTitle = data?.exercise_name || fallbackName;
  const displayName = translateExerciseName(rawTitle, locale, exerciseId);
  const muscleLabel = data?.primary_muscle ? translateMuscle(data.primary_muscle, locale) : '';

  return (
    <ModalBackdrop isOpen={isOpen} onOpenChange={(open) => !open && onClose()}>
      <ModalContainer size="lg" placement="center" className="p-2 sm:p-4">
        <ModalDialog className="w-full max-w-2xl mx-auto overflow-hidden border border-border bg-surface rounded-xl">
          <ModalHeader className="flex items-center justify-between border-b border-border pb-3.5 gap-2">
            <div className="min-w-0">
              <ModalHeading className="text-sm sm:text-base font-bold text-foreground truncate">
                {displayName}
              </ModalHeading>
              <p className="text-[11px] text-muted truncate">
                {t('Historial, récords y 1RM estimado', 'History, PRs & estimated 1RM')}
                {muscleLabel ? ` · ${muscleLabel}` : ''}
              </p>
            </div>
            <ModalCloseButton onClick={onClose} ariaLabel={t('Cerrar historial del ejercicio', 'Close exercise history')} />
          </ModalHeader>

          <ModalBody className="py-4 max-h-[72vh] overflow-y-auto">
            <HistoryModalBody data={data} isLoading={isLoading} error={error} onRetry={() => void mutate()} />
          </ModalBody>
        </ModalDialog>
      </ModalContainer>
    </ModalBackdrop>
  );
}
