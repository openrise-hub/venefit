import { useMemo, useState } from 'react';
import useSWR from 'swr';
import { AlertCircle, Check, Copy, Plus, RotateCcw, Ruler, Trash2, X } from 'lucide-react';
import {
  computeMeasurementComparison,
  MEASUREMENT_METRIC_KEYS,
  parseOptionalPositiveFloat,
  type MeasurementComparisonRow,
  type MeasurementMetricKey
} from '../../../shared/progress';
import { createClientMeasurement, deleteClientMeasurement, getClientMeasurements } from '../../lib/api';
import { getIntlLocale, useT, type Locale } from '../../lib/i18n';
import { formatMeasurementsComparisonRecap } from '../../lib/recapFormatter';
import { showToast } from '../../lib/toastStore';
import { formatDateISO } from '../../lib/utils';
import type { BodyMeasurement, LengthUnit, WeightUnit } from '../../types';
import VenefitSelect, { type VenefitSelectOption } from '../VenefitSelect';

const METRIC_LABELS: Record<Locale, Record<MeasurementMetricKey, string>> = {
  es: {
    weight: 'Peso corporal',
    body_fat_pct: 'Grasa corporal',
    neck: 'Cuello',
    shoulders: 'Hombros',
    chest: 'Pecho',
    waist: 'Cintura',
    hips: 'Cadera',
    left_arm: 'Brazo izquierdo',
    right_arm: 'Brazo derecho',
    left_thigh: 'Muslo izquierdo',
    right_thigh: 'Muslo derecho',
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

function formatCheckinDate(dateStr: string, locale: Locale): string {
  const parsed = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return dateStr;
  return parsed.toLocaleDateString(getIntlLocale(locale), {
    day: 'numeric',
    month: 'short',
    year: 'numeric'
  });
}

function formatDeltaText(delta: number | null, unit: string): string {
  if (delta === null) return '--';
  if (delta === 0) return `0 ${unit}`;
  const sign = delta > 0 ? '+' : '';
  return `${sign}${delta} ${unit}`;
}

function resolveDeltaClass(key: MeasurementMetricKey, delta: number | null): string {
  if (delta === null || delta === 0) return 'text-muted';
  const lowerIsOftenFavorable = key === 'waist' || key === 'body_fat_pct';
  const isPositiveSignal = lowerIsOftenFavorable ? delta < 0 : delta > 0;
  return isPositiveSignal ? 'text-emerald-500' : 'text-foreground';
}

type DraftValues = Record<MeasurementMetricKey, string>;

function resolveMetricUnit(key: MeasurementMetricKey, weightUnit: WeightUnit, lengthUnit: LengthUnit): string {
  if (key === 'weight') return weightUnit;
  if (key === 'body_fat_pct') return '%';
  return lengthUnit;
}

const EMPTY_DRAFT: DraftValues = {
  weight: '',
  body_fat_pct: '',
  neck: '',
  shoulders: '',
  chest: '',
  waist: '',
  hips: '',
  left_arm: '',
  right_arm: '',
  left_thigh: '',
  right_thigh: '',
  left_calf: '',
  right_calf: ''
};

function MeasurementEntryForm({
  clientId,
  defaultWeightUnit,
  defaultLengthUnit,
  onSaved,
  onCancel
}: {
  clientId: string;
  defaultWeightUnit: WeightUnit;
  defaultLengthUnit: LengthUnit;
  onSaved: (created: BodyMeasurement) => void;
  onCancel: () => void;
}) {
  const { locale, t } = useT();
  const [date, setDate] = useState(() => formatDateISO(new Date()));
  const [weightUnit, setWeightUnit] = useState<WeightUnit>(defaultWeightUnit);
  const [lengthUnit, setLengthUnit] = useState<LengthUnit>(defaultLengthUnit);
  const [values, setValues] = useState<DraftValues>(EMPTY_DRAFT);
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsedMetrics = {
      weight: parseOptionalPositiveFloat(values.weight),
      body_fat_pct: parseOptionalPositiveFloat(values.body_fat_pct),
      neck: parseOptionalPositiveFloat(values.neck),
      shoulders: parseOptionalPositiveFloat(values.shoulders),
      chest: parseOptionalPositiveFloat(values.chest),
      waist: parseOptionalPositiveFloat(values.waist),
      hips: parseOptionalPositiveFloat(values.hips),
      left_arm: parseOptionalPositiveFloat(values.left_arm),
      right_arm: parseOptionalPositiveFloat(values.right_arm),
      left_thigh: parseOptionalPositiveFloat(values.left_thigh),
      right_thigh: parseOptionalPositiveFloat(values.right_thigh),
      left_calf: parseOptionalPositiveFloat(values.left_calf),
      right_calf: parseOptionalPositiveFloat(values.right_calf)
    };
    const hasAny = MEASUREMENT_METRIC_KEYS.some((k) => parsedMetrics[k] !== null);
    if (!hasAny) {
      setFormError(t('Ingresa al menos una medida para guardar.', 'Enter at least one measurement to save.'));
      return;
    }
    setFormError(null);
    try {
      setSaving(true);
      const created = await createClientMeasurement(clientId, {
        date,
        weight_unit: weightUnit,
        length_unit: lengthUnit,
        ...parsedMetrics,
        notes: notes.trim()
      });
      onSaved(created);
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="rounded-xl border border-border bg-surface p-4 space-y-4">
      <div className="flex items-center justify-between gap-2 border-b border-border pb-2.5">
        <h3 className="text-sm font-bold text-foreground">{t('Nuevo registro de medidas', 'Log body measurements')}</h3>
        <button
          type="button"
          onClick={onCancel}
          aria-label={t('Cerrar formulario', 'Close form')}
          className="w-8 h-8 rounded-lg text-muted hover:text-foreground hover:bg-surface-secondary flex items-center justify-center cursor-pointer"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      {formError && (
        <p role="alert" className="text-xs font-medium text-rose-500 rounded-lg border border-rose-500/35 bg-rose-500/[0.06] px-3 py-2">
          {formError}
        </p>
      )}

      <div className="flex flex-wrap items-end gap-3">
        <div className="space-y-1">
          <label htmlFor="bm-date" className="text-xs font-semibold text-foreground block">
            {t('Fecha de toma', 'Measurement date')}
          </label>
          <input
            id="bm-date"
            name="date"
            type="date"
            required
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="h-9 px-2.5 rounded-lg border border-border bg-background text-xs font-semibold text-foreground tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/50 focus-visible:border-emerald-500"
          />
        </div>

        <div className="flex items-center gap-2">
          <div role="radiogroup" aria-label={t('Unidad de peso', 'Weight unit')} className="inline-flex rounded-lg border border-border bg-surface-secondary p-0.5 h-9">
            {(['kg', 'lb'] as const).map((u) => (
              <button
                key={u}
                type="button"
                role="radio"
                aria-checked={weightUnit === u}
                onClick={() => setWeightUnit(u)}
                className={`px-2.5 rounded-md text-xs font-semibold cursor-pointer transition-colors ${
                  weightUnit === u ? 'bg-emerald-500 text-slate-950 font-bold' : 'text-muted hover:text-foreground'
                }`}
              >
                {u}
              </button>
            ))}
          </div>

          <div role="radiogroup" aria-label={t('Unidad de longitud', 'Length unit')} className="inline-flex rounded-lg border border-border bg-surface-secondary p-0.5 h-9">
            {(['cm', 'in'] as const).map((u) => (
              <button
                key={u}
                type="button"
                role="radio"
                aria-checked={lengthUnit === u}
                onClick={() => setLengthUnit(u)}
                className={`px-2.5 rounded-md text-xs font-semibold cursor-pointer transition-colors ${
                  lengthUnit === u ? 'bg-emerald-500 text-slate-950 font-bold' : 'text-muted hover:text-foreground'
                }`}
              >
                {u}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5">
        {MEASUREMENT_METRIC_KEYS.map((key) => {
          const unit = resolveMetricUnit(key, weightUnit, lengthUnit);
          return (
            <div key={key} className="space-y-1">
              <label htmlFor={`bm-${key}`} className="text-[11px] font-semibold text-muted block truncate">
                {METRIC_LABELS[locale][key]} ({unit})
              </label>
              <input
                id={`bm-${key}`}
                name={key}
                type="number"
                inputMode="decimal"
                step="0.1"
                min="0"
                spellCheck={false}
                placeholder="0.0"
                value={values[key]}
                onChange={(e) => {
                  setValues((prev) => ({ ...prev, [key]: e.target.value }));
                  if (formError) setFormError(null);
                }}
                className="w-full h-9 px-2.5 rounded-lg border border-border bg-background text-xs font-semibold text-foreground tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/50 focus-visible:border-emerald-500"
              />
            </div>
          );
        })}
      </div>

      <div className="space-y-1">
        <label htmlFor="bm-notes" className="text-xs font-semibold text-muted block">
          {t('Notas (opcional)', 'Notes (optional)')}
        </label>
        <input
          id="bm-notes"
          name="notes"
          type="text"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder={t('Ej. Medición en ayunas al iniciar bloque…', 'e.g. Fasted morning check-in…')}
          className="w-full h-9 px-3 rounded-lg border border-border bg-background text-xs text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/50 focus-visible:border-emerald-500"
        />
      </div>

      <div className="flex items-center justify-end gap-2 pt-1">
        <button
          type="button"
          onClick={onCancel}
          className="h-9 px-3 rounded-lg text-xs font-semibold text-muted hover:text-foreground hover:bg-surface-secondary transition-colors cursor-pointer"
        >
          {t('Cancelar', 'Cancel')}
        </button>
        <button
          type="submit"
          disabled={saving}
          className="h-9 px-4 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-60 text-slate-950 font-bold text-xs inline-flex items-center gap-1.5 transition-colors cursor-pointer"
        >
          <Check className="w-3.5 h-3.5 stroke-[2.5]" aria-hidden="true" />
          <span>{saving ? t('Guardando…', 'Saving…') : t('Guardar medidas', 'Save measurements')}</span>
        </button>
      </div>
    </form>
  );
}

function ComparisonTable({
  rows,
  beforeDate,
  afterDate
}: {
  rows: readonly MeasurementComparisonRow[];
  beforeDate: string | null;
  afterDate: string | null;
}) {
  const { locale, t } = useT();
  const formattedBefore = beforeDate ? formatCheckinDate(beforeDate, locale) : null;
  const formattedAfter = afterDate ? formatCheckinDate(afterDate, locale) : null;

  return (
    <div className="rounded-xl border border-border bg-surface overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-xs text-left border-collapse" aria-label={t('Comparación de medidas corporales', 'Body measurements comparison')}>
          <thead>
            <tr className="border-b border-border bg-surface-secondary/40 text-[11px] font-semibold text-muted">
              <th scope="col" className="py-2.5 pl-3.5 pr-2">{t('Medida', 'Metric')}</th>
              {formattedBefore && (
                <th scope="col" className="py-2.5 px-2 text-right">{t('Anterior', 'Previous')}</th>
              )}
              <th scope="col" className="py-2.5 px-2 text-right">{t('Actual', 'Current')}</th>
              {formattedBefore && (
                <th scope="col" className="py-2.5 pl-2 pr-3.5 text-right">{t('Cambio', 'Change')}</th>
              )}
            </tr>
          </thead>
          <tbody className="divide-y divide-border/70">
            {rows.map((row) => (
              <tr key={row.key}>
                <td className="py-2.5 pl-3.5 pr-2 font-semibold text-foreground">{METRIC_LABELS[locale][row.key]}</td>
                {formattedBefore && (
                  <td className="py-2.5 px-2 text-right tabular-nums">
                    <div className="font-medium text-foreground/85">
                      {row.before !== null ? `${row.before} ${row.unit}` : '--'}
                    </div>
                    <div className="text-[10px] text-muted mt-0.5">{formattedBefore}</div>
                  </td>
                )}
                <td className="py-2.5 px-2 text-right tabular-nums">
                  <div className="font-bold text-foreground">
                    {row.after !== null ? `${row.after} ${row.unit}` : '--'}
                  </div>
                  {formattedAfter && <div className="text-[10px] text-muted mt-0.5">{formattedAfter}</div>}
                </td>
                {formattedBefore && (
                  <td className={`py-2.5 pl-2 pr-3.5 text-right font-bold tabular-nums ${resolveDeltaClass(row.key, row.delta)}`}>
                    {formatDeltaText(row.delta, row.unit)}
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function MeasurementHistoryList({
  measurements,
  currentId,
  beforeId,
  onSelectCompare,
  onDelete
}: {
  measurements: readonly BodyMeasurement[];
  currentId: string | null;
  beforeId: string | null;
  onSelectCompare: (id: string) => void;
  onDelete: (id: string) => Promise<void>;
}) {
  const { locale, t } = useT();
  const [confirmId, setConfirmId] = useState<string | null>(null);

  return (
    <div className="space-y-2">
      <h3 className="text-xs font-semibold text-muted">{t('Historial de registros', 'Check-in history')}</h3>
      <div className="rounded-xl border border-border bg-surface divide-y divide-border overflow-hidden">
        {measurements.map((m) => {
          const isCurrent = m.id === currentId;
          const isBefore = m.id === beforeId;
          const summaryBits = [
            m.weight !== null ? `${m.weight} ${m.weight_unit}` : '',
            m.body_fat_pct !== null ? `${m.body_fat_pct}%` : '',
            m.waist !== null ? `${t('Cintura', 'Waist')} ${m.waist} ${m.length_unit}` : '',
            m.chest !== null ? `${t('Pecho', 'Chest')} ${m.chest} ${m.length_unit}` : ''
          ].filter(Boolean);

          return (
            <div key={m.id} className="flex items-center justify-between gap-2 px-3.5 py-2.5">
              <button
                type="button"
                onClick={() => onSelectCompare(m.id)}
                className="min-w-0 flex-1 text-left cursor-pointer hover:opacity-85 transition-opacity"
              >
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-xs font-bold text-foreground tabular-nums">
                    {formatCheckinDate(m.date, locale)}
                  </span>
                  {isCurrent && (
                    <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-emerald-500/12 text-emerald-500">
                      {t('Actual', 'Current')}
                    </span>
                  )}
                  {isBefore && (
                    <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-surface-secondary text-muted border border-border">
                      {t('Anterior', 'Previous')}
                    </span>
                  )}
                </div>
                {summaryBits.length > 0 && (
                  <p className="text-[11px] text-muted mt-0.5 tabular-nums truncate">{summaryBits.join(' · ')}</p>
                )}
                {m.notes && <p className="text-[11px] text-muted/85 mt-0.5 truncate">{m.notes}</p>}
              </button>

              {confirmId === m.id ? (
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmId(null);
                      void onDelete(m.id);
                    }}
                    className="h-7 px-2 rounded bg-rose-500 hover:bg-rose-600 text-white text-[11px] font-bold cursor-pointer"
                  >
                    {t('Eliminar', 'Delete')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmId(null)}
                    className="h-7 px-1.5 text-[11px] text-muted hover:text-foreground cursor-pointer"
                  >
                    {t('No', 'No')}
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmId(m.id)}
                  aria-label={t(`Eliminar registro del ${m.date}`, `Delete check-in from ${m.date}`)}
                  className="w-8 h-8 rounded-lg text-muted hover:text-rose-400 hover:bg-rose-500/10 flex items-center justify-center shrink-0 transition-colors cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function MeasurementsToolbar({
  displayWeightUnit,
  displayLengthUnit,
  canCopyRecap,
  onChangeWeightUnit,
  onChangeLengthUnit,
  onCopyRecap,
  onToggleForm
}: {
  displayWeightUnit: WeightUnit;
  displayLengthUnit: LengthUnit;
  canCopyRecap: boolean;
  onChangeWeightUnit: (u: WeightUnit) => void;
  onChangeLengthUnit: (u: LengthUnit) => void;
  onCopyRecap: () => void;
  onToggleForm: () => void;
}) {
  const { t } = useT();
  return (
    <div className="flex flex-wrap items-center justify-between gap-2.5">
      <div className="flex items-center gap-2">
        <div role="radiogroup" aria-label={t('Mostrar peso en', 'Display weight in')} className="inline-flex rounded-lg border border-border bg-surface-secondary p-0.5 h-8">
          {(['kg', 'lb'] as const).map((u) => (
            <button
              key={u}
              type="button"
              role="radio"
              aria-checked={displayWeightUnit === u}
              onClick={() => onChangeWeightUnit(u)}
              className={`px-2 rounded-md text-[11px] font-semibold cursor-pointer ${
                displayWeightUnit === u ? 'bg-emerald-500 text-slate-950 font-bold' : 'text-muted hover:text-foreground'
              }`}
            >
              {u}
            </button>
          ))}
        </div>
        <div role="radiogroup" aria-label={t('Mostrar longitud en', 'Display length in')} className="inline-flex rounded-lg border border-border bg-surface-secondary p-0.5 h-8">
          {(['cm', 'in'] as const).map((u) => (
            <button
              key={u}
              type="button"
              role="radio"
              aria-checked={displayLengthUnit === u}
              onClick={() => onChangeLengthUnit(u)}
              className={`px-2 rounded-md text-[11px] font-semibold cursor-pointer ${
                displayLengthUnit === u ? 'bg-emerald-500 text-slate-950 font-bold' : 'text-muted hover:text-foreground'
              }`}
            >
              {u}
            </button>
          ))}
        </div>
      </div>

      <div className="flex items-center gap-1.5">
        {canCopyRecap && (
          <button
            type="button"
            onClick={onCopyRecap}
            className="h-8 px-2.5 rounded-lg border border-border bg-surface-secondary hover:border-emerald-500/40 text-foreground/85 hover:text-emerald-500 font-semibold text-xs inline-flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Copy className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{t('Copiar', 'Copy')}</span>
          </button>
        )}
        <button
          type="button"
          onClick={onToggleForm}
          className="h-8 px-3 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs inline-flex items-center gap-1.5 transition-colors cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5 stroke-[2.5]" aria-hidden="true" />
          <span>{t('Registrar medidas', 'Log measurements')}</span>
        </button>
      </div>
    </div>
  );
}

function CompareDateSelectors({
  beforeId,
  currentId,
  dateOptions,
  onSelectBefore,
  onSelectCurrent
}: {
  beforeId: string;
  currentId: string;
  dateOptions: VenefitSelectOption[];
  onSelectBefore: (id: string) => void;
  onSelectCurrent: (id: string) => void;
}) {
  const { t } = useT();
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
      <div className="space-y-1">
        <label htmlFor="compare-before" className="text-[11px] font-semibold text-muted block">
          {t('Comparar con (anterior)', 'Compare against (previous)')}
        </label>
        <VenefitSelect
          id="compare-before"
          aria-label={t('Fecha anterior para comparar', 'Previous date to compare')}
          value={beforeId}
          onChange={onSelectBefore}
          options={dateOptions}
        />
      </div>
      <div className="space-y-1">
        <label htmlFor="compare-current" className="text-[11px] font-semibold text-muted block">
          {t('Medición actual', 'Current check-in')}
        </label>
        <VenefitSelect
          id="compare-current"
          aria-label={t('Fecha actual para comparar', 'Current date to compare')}
          value={currentId}
          onChange={onSelectCurrent}
          options={dateOptions}
        />
      </div>
    </div>
  );
}

function MeasurementsContent({
  measurements,
  beforeRecord,
  currentRecord,
  comparisonRows,
  dateOptions,
  onSelectBefore,
  onSelectCurrent,
  onDelete
}: {
  measurements: readonly BodyMeasurement[];
  beforeRecord: BodyMeasurement | null;
  currentRecord: BodyMeasurement | null;
  comparisonRows: readonly MeasurementComparisonRow[];
  dateOptions: VenefitSelectOption[];
  onSelectBefore: (id: string) => void;
  onSelectCurrent: (id: string) => void;
  onDelete: (id: string) => Promise<void>;
}) {
  const { t } = useT();
  if (measurements.length === 0) {
    return (
      <div className="rounded-xl border border-border bg-surface p-8 text-center">
        <Ruler className="w-6 h-6 text-muted mx-auto mb-2.5" aria-hidden="true" />
        <h3 className="text-sm font-bold text-foreground mb-1">
          {t('Sin medidas registradas', 'No measurements recorded yet')}
        </h3>
        <p className="text-xs text-muted max-w-sm mx-auto">
          {t(
            'Registra peso, porcentaje de grasa y perímetros para comparar avances entre fechas.',
            'Record weight, body fat, and circumferences to compare progress across dates.'
          )}
        </p>
      </div>
    );
  }

  const currentId = currentRecord ? currentRecord.id : null;
  const beforeId = beforeRecord ? beforeRecord.id : null;

  return (
    <>
      {measurements.length >= 2 && (
        <CompareDateSelectors
          beforeId={beforeId ?? ''}
          currentId={currentId ?? ''}
          dateOptions={dateOptions}
          onSelectBefore={onSelectBefore}
          onSelectCurrent={onSelectCurrent}
        />
      )}

      {comparisonRows.length > 0 && (
        <ComparisonTable
          rows={comparisonRows}
          beforeDate={beforeRecord ? beforeRecord.date : null}
          afterDate={currentRecord ? currentRecord.date : null}
        />
      )}

      <MeasurementHistoryList
        measurements={measurements}
        currentId={currentId}
        beforeId={beforeId}
        onSelectCompare={(id) => {
          if (id !== currentId) onSelectBefore(id);
        }}
        onDelete={onDelete}
      />
    </>
  );
}

export default function BodyMeasurementsView({ clientId }: { clientId: string }) {
  const { locale, t } = useT();
  const { data: measurements = [], error, isLoading, mutate } = useSWR<BodyMeasurement[]>(
    ['measurements', clientId],
    () => getClientMeasurements(clientId),
    { revalidateOnFocus: false }
  );

  const [showForm, setShowForm] = useState(false);
  const [displayWeightUnit, setDisplayWeightUnit] = useState<WeightUnit>('kg');
  const [displayLengthUnit, setDisplayLengthUnit] = useState<LengthUnit>('cm');
  const [selectedCurrentId, setSelectedCurrentId] = useState<string | null>(null);
  const [selectedBeforeId, setSelectedBeforeId] = useState<string | null>(null);

  const currentRecord = useMemo(
    () => measurements.find((m) => m.id === selectedCurrentId) ?? measurements[0] ?? null,
    [measurements, selectedCurrentId]
  );

  const beforeRecord = useMemo(() => {
    if (measurements.length < 2) return null;
    const found = measurements.find((m) => m.id === selectedBeforeId && m.id !== currentRecord?.id);
    return found ?? measurements.find((m) => m.id !== currentRecord?.id) ?? null;
  }, [measurements, selectedBeforeId, currentRecord]);

  const comparisonRows = useMemo(
    () => computeMeasurementComparison(beforeRecord, currentRecord, displayWeightUnit, displayLengthUnit),
    [beforeRecord, currentRecord, displayWeightUnit, displayLengthUnit]
  );

  const dateOptions = useMemo<VenefitSelectOption[]>(
    () => measurements.map((m) => ({ value: m.id, label: formatCheckinDate(m.date, locale) })),
    [measurements, locale]
  );

  if (isLoading && measurements.length === 0) {
    return (
      <div role="status" aria-busy="true" className="space-y-3">
        <div className="skeleton-block h-10 w-full" />
        <div className="skeleton-block h-56 w-full" />
      </div>
    );
  }

  if (error && measurements.length === 0) {
    return (
      <div role="alert" className="rounded-xl border border-rose-500/35 bg-surface p-6 text-center space-y-3">
        <AlertCircle className="w-6 h-6 text-rose-500 mx-auto" aria-hidden="true" />
        <p className="text-xs text-muted">{t('No se pudieron cargar las medidas.', 'Could not load measurements.')}</p>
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

  return (
    <div className="space-y-4">
      <MeasurementsToolbar
        displayWeightUnit={displayWeightUnit}
        displayLengthUnit={displayLengthUnit}
        canCopyRecap={comparisonRows.length > 0}
        onChangeWeightUnit={setDisplayWeightUnit}
        onChangeLengthUnit={setDisplayLengthUnit}
        onCopyRecap={() => {
          const text = formatMeasurementsComparisonRecap({
            beforeDate: beforeRecord?.date ?? null,
            afterDate: currentRecord?.date ?? null,
            rows: comparisonRows,
            locale
          });
          void navigator.clipboard.writeText(text).then(() => {
            showToast(t('Comparación de medidas copiada', 'Measurements summary copied'), 'success');
          });
        }}
        onToggleForm={() => setShowForm((prev) => !prev)}
      />

      {showForm && (
        <MeasurementEntryForm
          clientId={clientId}
          defaultWeightUnit={displayWeightUnit}
          defaultLengthUnit={displayLengthUnit}
          onCancel={() => setShowForm(false)}
          onSaved={(created) => {
            setShowForm(false);
            setSelectedCurrentId(created.id);
            void mutate();
          }}
        />
      )}

      <MeasurementsContent
        measurements={measurements}
        beforeRecord={beforeRecord}
        currentRecord={currentRecord}
        comparisonRows={comparisonRows}
        dateOptions={dateOptions}
        onSelectBefore={setSelectedBeforeId}
        onSelectCurrent={setSelectedCurrentId}
        onDelete={async (id) => {
          await deleteClientMeasurement(id);
          void mutate();
        }}
      />
    </div>
  );
}
