import { useMemo, useState } from 'react';
import { ModalBackdrop, ModalContainer, ModalDialog, ModalHeader, ModalHeading } from '@heroui/react';
import { Check, ChevronLeft, ChevronRight, GitMerge, Info } from 'lucide-react';
import { resolveCombinedTitle } from '../../shared/combine';
import { combineDayWorkouts } from '../lib/api';
import { useT, type Locale } from '../lib/i18n';
import { translateExerciseName } from '../lib/i18nCatalog';
import { useRoutineForDay, useWeekRoutinesList } from '../lib/useWorkoutData';
import { formatDateISO, formatDisplayDate, getWeekDays } from '../lib/utils';
import type { DayRoutine, DayWorkout, RoutineExercise } from '../types';
import ModalCloseButton from './ModalCloseButton';

interface CombineDaysModalProps {
  isOpen: boolean;
  onClose: () => void;
  clientId: string;
  targetDateStr: string;
  targetRoutine: DayRoutine | null;
  targetExercises: readonly RoutineExercise[];
  onCombined: () => void;
}

function shiftDate(dateStr: string, deltaDays: number): string {
  const d = new Date(`${dateStr}T00:00:00`);
  d.setDate(d.getDate() + deltaDays);
  return formatDateISO(d);
}

function resolveExerciseDisplayName(ex: RoutineExercise, locale: Locale): string {
  const raw = ex.custom_name || ex.expandedExercise?.name || (locale === 'es' ? 'Ejercicio' : 'Exercise');
  return translateExerciseName(raw, locale, ex.exercise_id);
}

function countCompletedSets(ex: RoutineExercise): number {
  if (!ex.setResults) return 0;
  return Object.values(ex.setResults).filter((s) => s.completed).length;
}

function resolveDayChipClass(isSelected: boolean, disabled: boolean): string {
  if (isSelected) return 'border-emerald-500 bg-emerald-500/15 text-emerald-500 cursor-pointer';
  if (disabled) return 'border-border/50 bg-surface-secondary/30 text-muted/45 cursor-not-allowed';
  return 'border-border bg-background hover:border-foreground/30 text-foreground cursor-pointer';
}

function resolveDayChipHint(isTarget: boolean, count: number, destLabel: string): string {
  if (isTarget) return destLabel;
  if (count > 0) return `${count} ej`;
  return '--';
}

function SourceDayPicker({
  targetDateStr,
  weekDays,
  weekData,
  selectedSourceDate,
  onSelectSourceDate,
  onShiftWeek
}: {
  targetDateStr: string;
  weekDays: ReturnType<typeof getWeekDays>;
  weekData: Record<string, DayWorkout | null>;
  selectedSourceDate: string;
  onSelectSourceDate: (dateStr: string) => void;
  onShiftWeek: (deltaWeeks: number) => void;
}) {
  const { t } = useT();
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-bold text-foreground">
          {t('1. Elige el día que quieres traer a esta fecha', '1. Pick the missed day to merge in')}
        </span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => onShiftWeek(-1)}
            aria-label={t('Semana anterior', 'Previous week')}
            className="w-7 h-7 rounded-lg border border-border bg-surface-secondary hover:text-foreground text-muted flex items-center justify-center cursor-pointer"
          >
            <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => onShiftWeek(1)}
            aria-label={t('Semana siguiente', 'Next week')}
            className="w-7 h-7 rounded-lg border border-border bg-surface-secondary hover:text-foreground text-muted flex items-center justify-center cursor-pointer"
          >
            <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
          <input
            id="combine-source-date"
            type="date"
            aria-label={t('Fecha exacta del día de origen', 'Exact source day date')}
            value={selectedSourceDate}
            onChange={(e) => {
              if (e.target.value && e.target.value !== targetDateStr) onSelectSourceDate(e.target.value);
            }}
            className="h-7 px-2 rounded-lg border border-border bg-background text-[11px] font-semibold text-foreground tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/50"
          />
        </div>
      </div>

      <div className="grid grid-cols-7 gap-1">
        {weekDays.map((day) => {
          const workout = weekData[day.dateStr];
          const count = workout?.exercises.length ?? 0;
          const isTarget = day.dateStr === targetDateStr;
          const isSelected = day.dateStr === selectedSourceDate;
          const disabled = isTarget || count === 0;
          return (
            <button
              key={day.dateStr}
              type="button"
              disabled={disabled}
              onClick={() => onSelectSourceDate(day.dateStr)}
              className={`rounded-lg border px-1 py-1.5 text-center transition-colors ${resolveDayChipClass(isSelected, disabled)}`}
            >
              <div className="text-[10px] font-semibold leading-none">{day.dayName}</div>
              <div className="text-xs font-bold tabular-nums mt-0.5">{day.dayNum}</div>
              <div className="text-[9px] text-muted truncate mt-0.5 tabular-nums">
                {resolveDayChipHint(isTarget, count, t('Destino', 'Target'))}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function ExerciseChecklistColumn({
  title,
  subtitle,
  exercises,
  excludedIds,
  onToggle,
  onSelectAll,
  onSelectNone,
  emptyMessage
}: {
  title: string;
  subtitle: string;
  exercises: readonly RoutineExercise[];
  excludedIds: ReadonlySet<string>;
  onToggle: (id: string) => void;
  onSelectAll: () => void;
  onSelectNone: () => void;
  emptyMessage: string;
}) {
  const { locale, t } = useT();
  const selectedCount = exercises.filter((e) => !excludedIds.has(e.id)).length;

  return (
    <section className="rounded-xl border border-border bg-background/60 p-3 space-y-2.5 flex flex-col">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="text-xs font-bold text-foreground truncate">{title}</h3>
          <p className="text-[11px] text-muted truncate">{subtitle}</p>
        </div>
        {exercises.length > 0 && (
          <div className="flex items-center gap-1.5 shrink-0 text-[11px] font-semibold">
            <button type="button" onClick={onSelectAll} className="text-emerald-500 hover:underline cursor-pointer">
              {t('Todos', 'All')}
            </button>
            <span className="text-muted/50">/</span>
            <button type="button" onClick={onSelectNone} className="text-muted hover:text-foreground cursor-pointer">
              {t('Ninguno', 'None')}
            </button>
          </div>
        )}
      </div>

      {exercises.length === 0 ? (
        <p className="text-xs text-muted py-4 text-center">{emptyMessage}</p>
      ) : (
        <div className="space-y-1.5 max-h-56 overflow-y-auto pr-0.5">
          {exercises.map((ex) => {
            const checked = !excludedIds.has(ex.id);
            const completedSets = countCompletedSets(ex);
            const name = resolveExerciseDisplayName(ex, locale);
            return (
              <button
                key={ex.id}
                type="button"
                role="checkbox"
                aria-checked={checked}
                onClick={() => onToggle(ex.id)}
                className={`w-full text-left rounded-lg border px-2.5 py-2 flex items-start gap-2 transition-colors cursor-pointer ${
                  checked
                    ? 'border-emerald-500/40 bg-emerald-500/[0.06]'
                    : 'border-border/70 bg-surface opacity-60 hover:opacity-85'
                }`}
              >
                <span
                  className={`mt-0.5 w-4 h-4 rounded border flex items-center justify-center shrink-0 ${
                    checked ? 'bg-emerald-500 border-emerald-500 text-slate-950' : 'border-border bg-background'
                  }`}
                >
                  {checked && <Check className="w-3 h-3 stroke-[3]" aria-hidden="true" />}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-semibold text-foreground truncate">{name}</div>
                  <div className="text-[11px] text-muted tabular-nums flex items-center gap-1.5 flex-wrap">
                    <span>
                      {ex.target_sets}×{ex.target_reps}
                      {ex.target_weight > 0 ? ` @ ${ex.target_weight}${ex.weight_unit}` : ''}
                    </span>
                    {completedSets > 0 && (
                      <span className="text-emerald-500 font-semibold">
                        · {completedSets} {t('reg.', 'logged')}
                      </span>
                    )}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {exercises.length > 0 && (
        <div className="text-[11px] text-muted tabular-nums pt-1 border-t border-border/60">
          {selectedCount}/{exercises.length} {t('seleccionados', 'selected')}
        </div>
      )}
    </section>
  );
}

function findSuggestedSourceDate(
  weekDays: ReturnType<typeof getWeekDays>,
  weekData: Record<string, DayWorkout | null>,
  targetDateStr: string
): string {
  const withExercises = weekDays.filter(
    (d) => d.dateStr !== targetDateStr && (weekData[d.dateStr]?.exercises.length ?? 0) > 0
  );
  const prior = withExercises.filter((d) => d.dateStr < targetDateStr);
  return prior[prior.length - 1]?.dateStr ?? withExercises[0]?.dateStr ?? '';
}

function toggleExcludedItem(prev: readonly string[], id: string): string[] {
  return prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id];
}

function sumSelectedSets(
  targetExercises: readonly RoutineExercise[],
  sourceExercises: readonly RoutineExercise[],
  excludedTargetSet: ReadonlySet<string>,
  excludedSourceSet: ReadonlySet<string>
): number {
  const kept = targetExercises.filter((e) => !excludedTargetSet.has(e.id)).reduce((sum, e) => sum + (e.target_sets || 3), 0);
  const copied = sourceExercises.filter((e) => !excludedSourceSet.has(e.id)).reduce((sum, e) => sum + (e.target_sets || 3), 0);
  return kept + copied;
}

function CombineFooterBar({
  totalSelectedCount,
  totalSelectedSets,
  saving,
  canSubmit,
  onClose,
  onConfirm
}: {
  totalSelectedCount: number;
  totalSelectedSets: number;
  saving: boolean;
  canSubmit: boolean;
  onClose: () => void;
  onConfirm: () => void;
}) {
  const { t } = useT();
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-border">
      <span className="text-xs font-semibold text-muted tabular-nums">
        {totalSelectedCount} {t('ejercicios', 'exercises')} · {totalSelectedSets} {t('series', 'sets')}
      </span>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onClose}
          className="h-9 px-3 rounded-lg text-xs font-semibold text-muted hover:text-foreground hover:bg-surface-secondary cursor-pointer"
        >
          {t('Cancelar', 'Cancel')}
        </button>
        <button
          type="button"
          disabled={saving || !canSubmit}
          onClick={onConfirm}
          className="h-9 px-4 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer"
        >
          <GitMerge className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{saving ? t('Combinando…', 'Combining…') : t('Aplicar solo a este día', 'Apply to this day only')}</span>
        </button>
      </div>
    </div>
  );
}

function CombineDaysBody({
  clientId,
  targetDateStr,
  targetRoutine,
  targetExercises,
  onClose,
  onCombined
}: Omit<CombineDaysModalProps, 'isOpen'>) {
  const { locale, t } = useT();
  const [weekOffset, setWeekOffset] = useState(0);
  const [explicitSourceDate, setExplicitSourceDate] = useState<string>('');
  const [excludedTargetIds, setExcludedTargetIds] = useState<string[]>([]);
  const [excludedSourceByDate, setExcludedSourceByDate] = useState<Record<string, string[]>>({});
  const [titleOverride, setTitleOverride] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const browseCenter = useMemo(() => shiftDate(targetDateStr, weekOffset * 7), [targetDateStr, weekOffset]);
  const weekDays = useMemo(() => getWeekDays(browseCenter, locale), [browseCenter, locale]);
  const weekDates = useMemo(() => weekDays.map((d) => d.dateStr), [weekDays]);
  const { weekData } = useWeekRoutinesList(clientId, weekDates);

  const selectedSourceDate =
    explicitSourceDate || findSuggestedSourceDate(weekDays, weekData, targetDateStr);

  const { routineData: sourceRoutine, exercisesList: sourceExercises } = useRoutineForDay(
    clientId,
    selectedSourceDate || undefined
  );

  const excludedTargetSet = useMemo(() => new Set(excludedTargetIds), [excludedTargetIds]);
  const excludedSourceSet = useMemo(
    () => new Set(excludedSourceByDate[selectedSourceDate] ?? []),
    [excludedSourceByDate, selectedSourceDate]
  );

  const keepTargetIds = useMemo(
    () => targetExercises.filter((e) => !excludedTargetSet.has(e.id)).map((e) => e.id),
    [targetExercises, excludedTargetSet]
  );
  const copySourceIds = useMemo(
    () => sourceExercises.filter((e) => !excludedSourceSet.has(e.id)).map((e) => e.id),
    [sourceExercises, excludedSourceSet]
  );

  const totalSelectedCount = keepTargetIds.length + copySourceIds.length;
  const totalSelectedSets = useMemo(
    () => sumSelectedSets(targetExercises, sourceExercises, excludedTargetSet, excludedSourceSet),
    [targetExercises, sourceExercises, excludedTargetSet, excludedSourceSet]
  );

  const suggestedTitle = useMemo(
    () =>
      resolveCombinedTitle(
        targetRoutine?.routine_name,
        sourceRoutine?.routine_name,
        t('Sesión combinada', 'Combined session')
      ),
    [targetRoutine, sourceRoutine, t]
  );
  const effectiveTitle = titleOverride ?? suggestedTitle;

  const handleConfirm = async () => {
    if (!selectedSourceDate || totalSelectedCount === 0) return;
    try {
      setSaving(true);
      await combineDayWorkouts(clientId, {
        targetDateStr,
        sourceDateStr: selectedSourceDate,
        routineName: effectiveTitle.trim() || suggestedTitle,
        keepTargetExerciseIds: keepTargetIds,
        copySourceExerciseIds: copySourceIds
      });
      onCombined();
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="p-4 sm:p-5 space-y-4 overflow-y-auto max-h-[80dvh]">
      <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/[0.06] px-3 py-2 flex items-start gap-2 text-xs text-foreground/90">
        <Info className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" aria-hidden="true" />
        <p className="leading-snug">
          {t(
            `Solo se actualizará la sesión del ${formatDisplayDate(targetDateStr, locale)}. El día de origen, el resto de la semana y el mesociclo permanecen intactos.`,
            `Only ${formatDisplayDate(targetDateStr, locale)} will be modified. The source day, the rest of the week, and the mesocycle stay unchanged.`
          )}
        </p>
      </div>

      <SourceDayPicker
        targetDateStr={targetDateStr}
        weekDays={weekDays}
        weekData={weekData}
        selectedSourceDate={selectedSourceDate}
        onSelectSourceDate={(d) => {
          setExplicitSourceDate(d);
          setTitleOverride(null);
        }}
        onShiftWeek={(delta) => setWeekOffset((w) => w + delta)}
      />

      <div className="space-y-1.5">
        <span className="text-xs font-bold text-foreground block">
          {t('2. Selecciona qué ejercicios aplicar hoy', '2. Choose which exercises apply today')}
        </span>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <ExerciseChecklistColumn
            title={targetRoutine?.routine_name || t('Día destino', 'Target day')}
            subtitle={formatDisplayDate(targetDateStr, locale)}
            exercises={targetExercises}
            excludedIds={excludedTargetSet}
            onToggle={(id) => setExcludedTargetIds((prev) => toggleExcludedItem(prev, id))}
            onSelectAll={() => setExcludedTargetIds([])}
            onSelectNone={() => setExcludedTargetIds(targetExercises.map((e) => e.id))}
            emptyMessage={t('Sin ejercicios asignados hoy (se creará una sesión nueva).', 'No exercises scheduled today (a new session will be created).')}
          />

          <ExerciseChecklistColumn
            title={sourceRoutine?.routine_name || t('Día a combinar', 'Day to merge in')}
            subtitle={selectedSourceDate ? formatDisplayDate(selectedSourceDate, locale) : t('Elige un día arriba', 'Pick a day above')}
            exercises={sourceExercises}
            excludedIds={excludedSourceSet}
            onToggle={(id) =>
              setExcludedSourceByDate((prev) => ({
                ...prev,
                [selectedSourceDate]: toggleExcludedItem(prev[selectedSourceDate] ?? [], id)
              }))
            }
            onSelectAll={() =>
              setExcludedSourceByDate((prev) => ({ ...prev, [selectedSourceDate]: [] }))
            }
            onSelectNone={() =>
              setExcludedSourceByDate((prev) => ({
                ...prev,
                [selectedSourceDate]: sourceExercises.map((e) => e.id)
              }))
            }
            emptyMessage={t('El día seleccionado no tiene ejercicios programados.', 'The selected day has no scheduled exercises.')}
          />
        </div>
      </div>

      <div className="space-y-1">
        <label htmlFor="combine-routine-name" className="text-xs font-semibold text-foreground block">
          {t('Nombre de la sesión combinada', 'Combined session name')}
        </label>
        <input
          id="combine-routine-name"
          name="routineName"
          type="text"
          value={effectiveTitle}
          onChange={(e) => setTitleOverride(e.target.value)}
          className="w-full h-9 px-3 rounded-lg border border-border bg-background text-xs font-semibold text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/50"
        />
      </div>

      <CombineFooterBar
        totalSelectedCount={totalSelectedCount}
        totalSelectedSets={totalSelectedSets}
        saving={saving}
        canSubmit={Boolean(selectedSourceDate) && totalSelectedCount > 0}
        onClose={onClose}
        onConfirm={() => void handleConfirm()}
      />
    </div>
  );
}

export default function CombineDaysModal(props: CombineDaysModalProps) {
  const { t } = useT();
  if (!props.isOpen) return null;

  return (
    <ModalBackdrop isOpen={props.isOpen} onOpenChange={(open) => !open && props.onClose()}>
      <ModalContainer size="lg" placement="center" className="p-2 sm:p-4">
        <ModalDialog className="w-full max-w-3xl mx-auto overflow-hidden border border-border bg-surface rounded-xl">
          <ModalHeader className="flex items-center justify-between border-b border-border pb-3.5 gap-2">
            <ModalHeading className="text-sm sm:text-base font-bold text-foreground min-w-0 truncate flex items-center gap-2">
              <GitMerge className="w-4 h-4 text-emerald-500 shrink-0" aria-hidden="true" />
              <span>{t('Combinar dos días en uno', 'Combine two days into one')}</span>
            </ModalHeading>
            <ModalCloseButton
              onClick={props.onClose}
              ariaLabel={t('Cerrar combinar días', 'Close combine days')}
            />
          </ModalHeader>

          <CombineDaysBody
            clientId={props.clientId}
            targetDateStr={props.targetDateStr}
            targetRoutine={props.targetRoutine}
            targetExercises={props.targetExercises}
            onClose={props.onClose}
            onCombined={props.onCombined}
          />
        </ModalDialog>
      </ModalContainer>
    </ModalBackdrop>
  );
}
