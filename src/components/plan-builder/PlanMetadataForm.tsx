import { memo, useState, useEffect, useMemo } from 'react';
import { Calendar, Minus, Plus } from 'lucide-react';
import { formatPlural, getIntlLocale, getWeekdayLabel, getWeekdayOptions, useT } from '../../lib/i18n';
import { calculatePlanDates } from '../../lib/utils';

interface PlanMetadataFormProps {
  planName: string;
  onPlanNameChange: (name: string) => void;
  startDateStr: string;
  onStartDateChange: (date: string) => void;
  endDateStr: string;
  onEndDateChange: (date: string) => void;
  embedded?: boolean;
  idPrefix?: string;
}

function PlanMetadataForm({
  planName,
  onPlanNameChange,
  startDateStr,
  onStartDateChange,
  endDateStr,
  onEndDateChange,
  embedded = false,
  idPrefix = 'plan'
}: PlanMetadataFormProps) {
  const { locale, t } = useT();
  const weekdays = getWeekdayOptions(locale);
  const [durationWeeks, setDurationWeeks] = useState(3);
  const [startDayId, setStartDayId] = useState(1); // 1 = Monday / Lunes
  const [startedBefore, setStartedBefore] = useState(false);
  const [todayTime] = useState(() => {
    const now = new Date();
    now.setHours(0, 0, 0, 0);
    return now.getTime();
  });

  useEffect(() => {
    const { startDateStr: newStart, endDateStr: newEnd } = calculatePlanDates({
      durationWeeks,
      startDayId,
      startedBefore
    });

    if (newStart !== startDateStr) {
      onStartDateChange(newStart);
    }
    if (newEnd !== endDateStr) {
      onEndDateChange(newEnd);
    }
  }, [durationWeeks, startDayId, startedBefore, onStartDateChange, onEndDateChange, startDateStr, endDateStr]);

  const computedRange = useMemo(() => {
    if (!startDateStr || !endDateStr) return null;
    const s = new Date(startDateStr + 'T00:00:00');
    const e = new Date(endDateStr + 'T00:00:00');
    const intlLocale = getIntlLocale(locale);

    const sFormatted = s.toLocaleDateString(intlLocale, { weekday: 'short', day: 'numeric', month: 'short' });
    const eFormatted = e.toLocaleDateString(intlLocale, {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      year: 'numeric'
    });

    const startMidnight = new Date(s);
    startMidnight.setHours(0, 0, 0, 0);

    let statusText = '';
    if (startedBefore) {
      statusText = locale === 'es' ? 'Plan en curso (retroactivo)' : 'In progress (retroactive)';
    } else if (startMidnight.getTime() === todayTime) {
      statusText = locale === 'es' ? 'Inicia hoy' : 'Starts today';
    } else {
      const dayName = getWeekdayLabel(startDayId, locale, true);
      statusText =
        locale === 'es'
          ? `Inicia el próximo ${dayName || 'día programado'}`
          : `Starts next ${dayName || 'scheduled day'}`;
    }

    return {
      formattedText: `${sFormatted} -> ${eFormatted}`,
      statusText
    };
  }, [startDateStr, endDateStr, startedBefore, startDayId, todayTime, locale]);

  const durationLabel = formatPlural(
    durationWeeks,
    { es: ['semana', 'semanas'], en: ['week', 'weeks'] },
    locale
  );
  const daysLabel = formatPlural(
    durationWeeks * 7,
    { es: ['día', 'días'], en: ['day', 'days'] },
    locale
  );

  const content = (
    <div className="space-y-4">
      <div className="space-y-1.5 w-full">
        <label htmlFor={`${idPrefix}-name-input`} className="text-xs font-bold text-foreground block">
          {t('Nombre del Mesociclo / Plan', 'Program / Mesocycle Name')} <span className="text-emerald-500">*</span>
        </label>
        <input
          id={`${idPrefix}-name-input`}
          name="plan-name"
          aria-label={t('Nombre del mesociclo o plan', 'Program or mesocycle name')}
          type="text"
          placeholder={t('Ej. Plan de Carlos', 'e.g. Alex Strength Block')}
          value={planName}
          onChange={(e) => onPlanNameChange(e.target.value)}
          className="w-full h-10 px-3 rounded-lg border border-border bg-background text-foreground font-bold text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/50 focus-visible:border-emerald-500 transition-colors"
        />
      </div>

      <div className="space-y-1.5">
        <label htmlFor={`${idPrefix}-duration-weeks-input`} className="text-xs font-bold text-foreground block">
          {t('Duración del Mesociclo', 'Program Duration')}
        </label>
        <div className="flex items-center justify-between p-2.5 rounded-lg border border-border bg-surface-secondary/50">
          <span className="text-xs font-semibold text-foreground">{t('Número de semanas', 'Number of weeks')}</span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setDurationWeeks((prev) => Math.max(1, prev - 1))}
              aria-label={t('Disminuir semanas', 'Decrease weeks')}
              className="w-9 h-9 rounded-lg border border-border bg-surface text-foreground font-bold flex items-center justify-center hover:border-foreground/30 active:scale-95 transition-[border-color,transform] duration-150 cursor-pointer"
            >
              <Minus className="w-4 h-4" aria-hidden="true" />
            </button>
            <input
              id={`${idPrefix}-duration-weeks-input`}
              type="number"
              inputMode="numeric"
              min={1}
              max={52}
              value={durationWeeks}
              onChange={(e) => {
                const val = parseInt(e.target.value, 10);
                if (!isNaN(val) && val >= 1 && val <= 52) {
                  setDurationWeeks(val);
                }
              }}
              aria-label={t('Número de semanas de duración', 'Duration in weeks')}
              className="w-14 h-9 text-center font-bold text-sm rounded-lg border border-border bg-background text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/50 focus-visible:border-emerald-500 tabular-nums"
            />
            <button
              type="button"
              onClick={() => setDurationWeeks((prev) => Math.min(52, prev + 1))}
              aria-label={t('Aumentar semanas', 'Increase weeks')}
              className="w-9 h-9 rounded-lg border border-border bg-surface text-foreground font-bold flex items-center justify-center hover:border-foreground/30 active:scale-95 transition-[border-color,transform] duration-150 cursor-pointer"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
            </button>
            <span className="text-xs font-semibold text-muted ml-1 select-none">{t('sem.', 'wks')}</span>
          </div>
        </div>
      </div>

      <div className="space-y-1.5">
        <span className="text-xs font-bold text-foreground block">{t('Día de inicio semanal', 'Weekly start day')}</span>
        <div
          role="radiogroup"
          aria-label={t('Día de inicio semanal', 'Weekly start day')}
          className="grid grid-cols-7 gap-1.5 max-w-md"
        >
          {weekdays.map((d) => {
            const isSelected = startDayId === d.id;
            return (
              <button
                key={d.id}
                type="button"
                role="radio"
                aria-checked={isSelected}
                aria-label={t(`Iniciar los ${d.full}s`, `Start on ${d.full}s`)}
                onClick={() => setStartDayId(d.id)}
                className={`w-full h-9 rounded-lg text-xs font-bold border transition-colors cursor-pointer flex items-center justify-center active:scale-95 ${
                  isSelected
                    ? 'bg-surface-secondary border-emerald-500 text-emerald-500 font-bold ring-1 ring-emerald-500/30'
                    : 'bg-background border-border text-muted hover:text-foreground hover:border-foreground/30'
                }`}
              >
                {d.short}
              </button>
            );
          })}
        </div>
      </div>

      <label
        htmlFor={`${idPrefix}-started-before-checkbox`}
        className="flex items-start gap-2.5 p-2.5 rounded-lg border border-border bg-surface-secondary/40 hover:bg-surface-secondary/70 transition-colors cursor-pointer select-none"
      >
        <input
          id={`${idPrefix}-started-before-checkbox`}
          type="checkbox"
          checked={startedBefore}
          onChange={(e) => setStartedBefore(e.target.checked)}
          className="w-4 h-4 mt-0.5 rounded border-border text-emerald-500 accent-emerald-500 shrink-0 cursor-pointer"
        />
        <div className="text-xs">
          <span className="font-bold text-foreground block">{t('Comencé antes de hoy', 'Started before today')}</span>
          <span className="text-[11px] text-muted">
            {t(
              'Inicia en la semana actual en lugar de la próxima.',
              'Starts in the current week instead of the next.'
            )}
          </span>
        </div>
      </label>

      {computedRange && (
        <div className="flex items-center gap-2.5 p-2.5 rounded-lg border border-border bg-surface-secondary/50">
          <Calendar className="w-4 h-4 text-emerald-500 shrink-0" aria-hidden="true" />
          <div className="min-w-0 flex-1">
            <div className="text-xs font-bold text-foreground truncate">{computedRange.formattedText}</div>
            <div className="text-[11px] text-muted flex items-center gap-1.5 mt-0.5 flex-wrap">
              <span className="tabular-nums font-semibold">
                {durationLabel} ({daysLabel})
              </span>
              <span aria-hidden="true">·</span>
              <span className="text-emerald-500 font-bold">{computedRange.statusText}</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );

  if (embedded) return content;

  return (
    <div className="p-3.5 sm:p-4 rounded-xl border border-border bg-surface-secondary/20">
      {content}
    </div>
  );
}

export default memo(PlanMetadataForm);
