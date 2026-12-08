import type React from 'react';
import { memo, useState } from 'react';
import { Button, ModalBackdrop, ModalContainer, ModalDialog, ModalHeading } from '@heroui/react';
import { ArrowDown, ArrowUp, Check, Copy, Edit3, GripVertical, Info, Minus, Plus, Timer, Trash2, TrendingUp } from 'lucide-react';
import { isProgressionOverPrev, parseFirstRepTarget, type SetRowDraft } from '../lib/workoutSets';
import type { PreviousSetSnapshot, RoutineExercise, SetFieldUpdate, TrainingTechnique, WeightUnit } from '../types';
import EditExerciseTargetModal from './EditExerciseTargetModal';
import VenefitSelect, { type VenefitSelectOption } from './VenefitSelect';
import WeightUnitSwitch from './WeightUnitSwitch';

export type { SetRowDraft };

const RIR_OPTIONS: VenefitSelectOption[] = [
  { value: '0', label: 'RIR 0 (Fallo)', triggerLabel: '0' },
  { value: '1', label: 'RIR 1', triggerLabel: '1' },
  { value: '2', label: 'RIR 2', triggerLabel: '2' },
  { value: '3', label: 'RIR 3', triggerLabel: '3' },
  { value: '4', label: 'RIR 4+', triggerLabel: '4+' }
];

const TECHNIQUE_LABELS: Record<TrainingTechnique, string> = {
  straight: 'Normal',
  superset: 'Superserie',
  multiseries: 'Multiserie',
  dropset: 'Drop Set',
  rest_pause: 'Rest-Pause',
  myo_reps: 'Myo-Reps',
  top_backoff: 'Top / Back-off'
};

interface ExerciseCardProps {
  exItem: RoutineExercise;
  exIdx: number;
  exSets: Record<number, SetRowDraft>;
  totalExercises: number;
  groupLabel?: string;
  onSetChange: (routineExId: string, setNum: number, update: SetFieldUpdate) => void;
  onSetBlur?: (routineExId: string, setNum: number) => void;
  onChangeUnit: (routineExId: string, setNum: number, nextUnit: WeightUnit) => void;
  onStartRestTimer: (seconds: number, label?: string) => void;
  onMoveExercise: (fromIndex: number, toIndex: number) => void;
  onDragStart: (e: React.DragEvent, index: number) => void;
  onDrop: (e: React.DragEvent, toIndex: number) => void;
  onUpdateTarget?: (routineExId: string, updates: Partial<RoutineExercise>, options?: { silent?: boolean }) => Promise<void>;
  onRemoveExercise?: (routineExId: string) => Promise<void> | void;
}

function focusSetInput(exId: string, field: 'weight' | 'reps', setNum: number): void {
  const el = document.getElementById(`set-${exId}-${setNum}-${field}`);
  if (el instanceof HTMLInputElement) {
    el.focus();
    el.select();
  }
}

function resolveCardBorder(groupLabel: string | undefined, allCompleted: boolean): string {
  if (groupLabel) return 'border-border border-l-[3px] border-l-emerald-500';
  return allCompleted ? 'border-emerald-500/40' : 'border-border';
}

function resolveRowBg(isCompleted: boolean, isDropSet: boolean): string {
  if (isCompleted) return 'bg-emerald-500/[0.07]';
  return isDropSet ? 'bg-amber-500/[0.04]' : '';
}

function resolveRowView(
  exItem: RoutineExercise,
  setNum: number,
  numSets: number,
  row: SetRowDraft | undefined,
  prev: PreviousSetSnapshot | undefined
) {
  const isDropSet = exItem.technique === 'dropset' && setNum === numSets;
  if (row) {
    return {
      weightVal: row.weight,
      repsVal: row.reps,
      unitVal: row.unit,
      rirVal: row.rir,
      isCompleted: row.completed,
      isDropSet,
      beatPrevious: isProgressionOverPrev(row, prev)
    };
  }
  return {
    weightVal: exItem.target_weight > 0 ? String(exItem.target_weight) : '',
    repsVal: '',
    unitVal: exItem.weight_unit,
    rirVal: exItem.target_rir,
    isCompleted: false,
    isDropSet,
    beatPrevious: false
  };
}

function PreviousSetCell({
  setNum,
  prev,
  onApply
}: {
  setNum: number;
  prev: PreviousSetSnapshot | undefined;
  onApply: () => void;
}) {
  return (
    <td className="hidden sm:table-cell py-2 px-1.5">
      {prev ? (
        <button
          type="button"
          onClick={onApply}
          title="Clic para copiar peso y reps de la sesión anterior"
          aria-label={`Copiar anterior serie ${setNum}: ${prev.weight_used} ${prev.weight_unit} por ${prev.completed_reps} reps`}
          className="h-7 px-2 rounded-md border border-border/70 bg-surface-secondary/70 hover:border-emerald-500/50 hover:bg-emerald-500/15 hover:text-emerald-500 text-[11px] font-semibold text-muted tabular-nums inline-flex items-center gap-1 transition-colors cursor-pointer"
        >
          <Copy className="w-3 h-3 text-emerald-500/80 shrink-0" aria-hidden="true" />
          <span>{prev.weight_used}{prev.weight_unit} × {prev.completed_reps}</span>
        </button>
      ) : (
        <span className="text-[11px] text-muted/40">--</span>
      )}
    </td>
  );
}

function SetCheckButton({
  setNum,
  isCompleted,
  autoFillReps,
  onToggle
}: {
  setNum: number;
  isCompleted: boolean;
  autoFillReps: string;
  onToggle: () => void;
}) {
  const autoHint = !isCompleted && autoFillReps ? ` (autocompleta ${autoFillReps} reps)` : '';
  const statusText = isCompleted
    ? 'completada. Haz clic para desmarcar'
    : `pendiente${autoHint}. Haz clic para completar`;
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={isCompleted}
      aria-label={`Serie ${setNum} ${statusText}`}
      onClick={onToggle}
      title={isCompleted ? 'Desmarcar serie' : `Completar serie${autoHint}`}
      className={`inline-flex items-center justify-center h-10 w-10 sm:h-9 sm:w-9 rounded-lg border active:scale-90 transition-all cursor-pointer ${
        isCompleted
          ? 'bg-emerald-500 border-emerald-500 text-slate-950'
          : 'bg-surface-secondary/70 border-border text-foreground/70 hover:border-emerald-500 hover:bg-emerald-500/12 hover:text-emerald-500'
      }`}
    >
      <Check className={`w-4 h-4 ${isCompleted ? 'stroke-[3]' : 'stroke-[2.25] opacity-70'}`} aria-hidden="true" />
    </button>
  );
}

function SetTableRow({
  exItem,
  displayName,
  setNum,
  numSets,
  row,
  prevRowReps,
  prev,
  hasPrevious,
  onSetChange,
  onSetBlur,
  onChangeUnit
}: {
  exItem: RoutineExercise;
  displayName: string;
  setNum: number;
  numSets: number;
  row: SetRowDraft | undefined;
  prevRowReps: string | undefined;
  prev: PreviousSetSnapshot | undefined;
  hasPrevious: boolean;
  onSetChange: ExerciseCardProps['onSetChange'];
  onSetBlur: ExerciseCardProps['onSetBlur'];
  onChangeUnit: ExerciseCardProps['onChangeUnit'];
}) {
  const view = resolveRowView(exItem, setNum, numSets, row, prev);
  const autoFillReps = view.repsVal ? '' : prevRowReps || parseFirstRepTarget(exItem.target_reps);

  const applyPrevious = () => {
    if (!prev) return;
    onSetChange(exItem.id, setNum, {
      field: 'prefill',
      weight: String(prev.weight_used),
      reps: String(prev.completed_reps),
      unit: prev.weight_unit,
      rir: prev.actual_rir
    });
  };

  const handleRepsKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    if (!view.isCompleted) onSetChange(exItem.id, setNum, { field: 'completed', value: true });
    if (setNum < numSets) focusSetInput(exItem.id, 'weight', setNum + 1);
    else e.currentTarget.blur();
  };

  return (
    <tr className={`transition-colors ${resolveRowBg(view.isCompleted, view.isDropSet)}`}>
      <td className="py-2 pl-3 pr-1.5 sm:pl-4 font-bold tabular-nums">
        <div className="flex flex-col items-start gap-0.5">
          <div className="flex items-center gap-1">
            <span className={`text-xs font-black ${view.isCompleted ? 'text-emerald-500' : 'text-muted'}`}>{setNum}</span>
            {view.isDropSet && <span className="text-[9px] font-black uppercase px-1 rounded bg-amber-500/15 text-amber-500">D</span>}
            {view.beatPrevious && <TrendingUp className="w-3 h-3 text-emerald-500" aria-label="Superaste la sesión anterior" />}
          </div>
          {prev && (
            <button
              type="button"
              onClick={applyPrevious}
              title={`Copiar sesión anterior (${prev.weight_used} ${prev.weight_unit} × ${prev.completed_reps})`}
              aria-label={`Copiar anterior: ${prev.weight_used} ${prev.weight_unit} por ${prev.completed_reps} reps`}
              className="sm:hidden inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded border border-border bg-surface-secondary hover:border-emerald-500/50 hover:text-emerald-500 active:scale-95 text-[10px] font-bold text-foreground/80 tabular-nums leading-none cursor-pointer transition-colors"
            >
              <Copy className="w-2.5 h-2.5 text-emerald-500 shrink-0" aria-hidden="true" />
              <span>{prev.weight_used}×{prev.completed_reps}</span>
            </button>
          )}
        </div>
      </td>

      {hasPrevious && <PreviousSetCell setNum={setNum} prev={prev} onApply={applyPrevious} />}

      <td className="py-2 px-1 sm:px-2.5">
        <div className="flex items-center gap-1">
          <input
            id={`set-${exItem.id}-${setNum}-weight`}
            type="number"
            inputMode="decimal"
            step="0.5"
            min="0"
            placeholder={exItem.target_weight ? String(exItem.target_weight) : '0'}
            value={view.weightVal}
            onFocus={(e) => e.currentTarget.select()}
            onChange={(e) => onSetChange(exItem.id, setNum, { field: 'weight', value: e.target.value })}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                focusSetInput(exItem.id, 'reps', setNum);
              }
            }}
            onBlur={() => onSetBlur?.(exItem.id, setNum)}
            aria-label={`Peso en ${view.unitVal} para serie ${setNum} de ${displayName}`}
            className="w-14 sm:w-20 h-10 sm:h-9 rounded-lg border border-border px-1.5 sm:px-2 text-center text-sm sm:text-xs font-bold bg-background text-foreground placeholder:text-muted/60 focus:outline-none focus:border-emerald-500 tabular-nums"
          />
          <WeightUnitSwitch
            value={view.unitVal}
            onChange={(nextUnit) => onChangeUnit(exItem.id, setNum, nextUnit)}
            ariaLabel={`Unidad de peso serie ${setNum} de ${displayName}`}
          />
        </div>
      </td>

      <td className="py-2 px-1 sm:px-2.5">
        <input
          id={`set-${exItem.id}-${setNum}-reps`}
          type="number"
          inputMode="numeric"
          min="0"
          max="99"
          placeholder="0"
          value={view.repsVal}
          onFocus={(e) => e.currentTarget.select()}
          onChange={(e) => onSetChange(exItem.id, setNum, { field: 'reps', value: e.target.value })}
          onKeyDown={handleRepsKeyDown}
          onBlur={() => onSetBlur?.(exItem.id, setNum)}
          aria-label={`Repeticiones para serie ${setNum} de ${displayName}`}
          className="w-11 sm:w-14 h-10 sm:h-9 rounded-lg border border-border px-1 text-center text-sm sm:text-xs font-bold bg-background text-foreground placeholder:text-muted/60 focus:outline-none focus:border-emerald-500 tabular-nums"
        />
      </td>

      <td className="py-2 px-1.5 sm:px-2.5">
        <VenefitSelect
          value={String(view.rirVal)}
          onChange={(val) => onSetChange(exItem.id, setNum, { field: 'rir', value: Number.parseInt(val, 10) || 0 })}
          options={RIR_OPTIONS}
          aria-label={`RIR para serie ${setNum} de ${displayName}`}
          compact
          fullWidth={false}
          surfaceTone="background"
          triggerClassName="w-[54px] sm:w-20 h-10 sm:h-9 font-bold rounded-lg"
          valueClassName="text-xs font-bold tabular-nums"
          popoverClassName="min-w-[max(var(--trigger-width),155px)]"
        />
      </td>

      <td className="py-2 pl-1.5 pr-3 sm:pr-4 text-center">
        <SetCheckButton
          setNum={setNum}
          isCompleted={view.isCompleted}
          autoFillReps={autoFillReps}
          onToggle={() => onSetChange(exItem.id, setNum, { field: 'completed', value: !view.isCompleted })}
        />
      </td>
    </tr>
  );
}

function formatTargetMeta(exItem: RoutineExercise): string {
  const weightSuffix = exItem.target_weight > 0 ? ` @ ${exItem.target_weight} ${exItem.weight_unit}` : '';
  return `${exItem.target_sets}×${exItem.target_reps}${weightSuffix} · RIR ${exItem.target_rir}`;
}

function resolveCatalogHint(exItem: RoutineExercise): string | null {
  const catalogName = exItem.expandedExercise?.name;
  if (!exItem.custom_name || !catalogName || exItem.custom_name === catalogName) return null;
  return catalogName;
}

function ExerciseHeaderTitle({
  exItem,
  exIdx,
  displayName,
  groupLabel
}: {
  exItem: RoutineExercise;
  exIdx: number;
  displayName: string;
  groupLabel?: string;
}) {
  const exercise = exItem.expandedExercise;
  const catalogName = resolveCatalogHint(exItem);
  const showTechniqueBadge = exItem.technique !== 'straight' && !groupLabel;

  return (
    <div className="min-w-0 flex-1">
      <div className="flex items-center gap-1.5 flex-wrap">
        <span className="text-[11px] font-black text-muted tabular-nums font-mono">#{exIdx + 1}</span>
        {groupLabel && (
          <span className="h-5 px-1.5 rounded bg-emerald-500 text-slate-950 text-[10px] font-black uppercase tracking-wider inline-flex items-center">
            {groupLabel}
          </span>
        )}
        {showTechniqueBadge && (
          <span className="h-5 px-1.5 rounded bg-emerald-500/12 border border-emerald-500/30 text-emerald-500 text-[10px] font-bold inline-flex items-center">
            {TECHNIQUE_LABELS[exItem.technique]}
          </span>
        )}
        <h3 className="text-sm sm:text-base font-extrabold text-foreground leading-snug truncate">{displayName}</h3>
      </div>

      <div className="flex items-center flex-wrap gap-x-1.5 gap-y-0.5 mt-1 text-[11px] text-muted">
        <span className="font-bold text-foreground/90 tabular-nums">{formatTargetMeta(exItem)}</span>
        {exercise?.primary_muscle && <span>· {exercise.primary_muscle}</span>}
        {exercise?.modality && <span className="hidden sm:inline">· {exercise.modality}</span>}
        {catalogName && <span className="italic truncate">· Catálogo: {catalogName}</span>}
      </div>
    </div>
  );
}

function ExerciseHeaderActions({
  restSec,
  displayName,
  exIdx,
  totalExercises,
  onStartRestTimer,
  onMoveExercise,
  onOpenEdit,
  onOpenDelete
}: {
  restSec: number;
  displayName: string;
  exIdx: number;
  totalExercises: number;
  onStartRestTimer: ExerciseCardProps['onStartRestTimer'];
  onMoveExercise: ExerciseCardProps['onMoveExercise'];
  onOpenEdit?: () => void;
  onOpenDelete?: () => void;
}) {
  return (
    <div className="flex items-center gap-1 shrink-0">
      <button
        type="button"
        onClick={() => onStartRestTimer(restSec, displayName)}
        aria-label={`Iniciar descanso de ${restSec} segundos`}
        title={`Descanso: ${restSec} s`}
        className="h-8 px-2 rounded-lg border border-emerald-500/35 bg-emerald-500/10 hover:bg-emerald-500/18 active:scale-95 text-emerald-500 text-[11px] font-bold flex items-center gap-1 transition-all cursor-pointer tabular-nums"
      >
        <Timer className="w-3.5 h-3.5" aria-hidden="true" />
        <span>{restSec}s</span>
      </button>

      {onOpenEdit && (
        <button
          type="button"
          onClick={onOpenEdit}
          aria-label={`Editar ejercicio y metas de ${displayName}`}
          title="Editar nombre, metas y notas"
          className="h-8 w-8 sm:w-auto sm:px-2 rounded-lg border border-border bg-surface-secondary hover:border-foreground/30 text-muted hover:text-foreground text-xs font-semibold flex items-center justify-center gap-1 transition-colors cursor-pointer"
        >
          <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
          <span className="hidden md:inline">Editar</span>
        </button>
      )}

      <div className="flex items-center border border-border rounded-lg bg-background overflow-hidden">
        <button type="button" disabled={exIdx === 0} onClick={() => onMoveExercise(exIdx, exIdx - 1)} aria-label={`Mover ${displayName} hacia arriba`} title="Subir ejercicio" className="w-7 h-8 flex items-center justify-center text-muted hover:text-foreground hover:bg-surface-secondary disabled:opacity-30 disabled:pointer-events-none transition-colors cursor-pointer">
          <ArrowUp className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
        <button type="button" disabled={exIdx === totalExercises - 1} onClick={() => onMoveExercise(exIdx, exIdx + 1)} aria-label={`Mover ${displayName} hacia abajo`} title="Bajar ejercicio" className="w-7 h-8 flex items-center justify-center border-l border-border text-muted hover:text-foreground hover:bg-surface-secondary disabled:opacity-30 disabled:pointer-events-none transition-colors cursor-pointer">
          <ArrowDown className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      </div>

      {onOpenDelete && (
        <button type="button" onClick={onOpenDelete} aria-label={`Eliminar ${displayName} de la rutina de hoy`} title="Quitar de hoy" className="w-8 h-8 rounded-lg text-muted hover:text-rose-400 hover:bg-rose-500/10 flex items-center justify-center transition-colors cursor-pointer">
          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}

function ExerciseCardFooter({
  displayName,
  completedCount,
  numSets,
  allCompleted,
  onChangeSets
}: {
  displayName: string;
  completedCount: number;
  numSets: number;
  allCompleted: boolean;
  onChangeSets: (nextCount: number) => void;
}) {
  return (
    <div className="px-3 py-2 sm:px-4 border-t border-border/70 bg-surface-secondary/25 flex items-center justify-between gap-2 text-xs">
      <span className="text-[11px] font-semibold text-muted tabular-nums">
        <strong className={allCompleted ? 'text-emerald-500' : 'text-foreground'}>{completedCount}/{numSets}</strong> completadas
      </span>
      <div className="flex items-center gap-1">
        {numSets > 1 && (
          <button
            type="button"
            onClick={() => onChangeSets(numSets - 1)}
            aria-label={`Quitar una serie de ${displayName}`}
            className="h-7 px-2 rounded-md text-[11px] font-bold text-muted hover:text-rose-400 hover:bg-rose-500/10 flex items-center gap-1 transition-colors cursor-pointer"
          >
            <Minus className="w-3 h-3" aria-hidden="true" />
            <span>Serie</span>
          </button>
        )}
        <button
          type="button"
          onClick={() => onChangeSets(numSets + 1)}
          aria-label={`Agregar una serie a ${displayName}`}
          className="h-7 px-2.5 rounded-md border border-border bg-surface hover:border-emerald-500/50 text-[11px] font-bold text-emerald-500 flex items-center gap-1 transition-colors cursor-pointer"
        >
          <Plus className="w-3 h-3 stroke-[2.5]" aria-hidden="true" />
          <span>Serie</span>
        </button>
      </div>
    </div>
  );
}

function DeleteExerciseDialog({
  displayName,
  onClose,
  onConfirm
}: {
  displayName: string;
  onClose: () => void;
  onConfirm: () => void;
}) {
  return (
    <ModalBackdrop isOpen onOpenChange={(open) => !open && onClose()}>
      <ModalContainer size="sm" placement="center" className="p-4">
        <ModalDialog className="w-full max-w-sm mx-auto p-5 border border-border bg-surface rounded-xl">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-9 h-9 rounded-lg bg-rose-500/12 border border-rose-500/25 flex items-center justify-center text-rose-400 shrink-0">
              <Trash2 className="w-4 h-4" aria-hidden="true" />
            </div>
            <div>
              <ModalHeading className="text-sm font-bold text-foreground">¿Quitar de la rutina de hoy?</ModalHeading>
              <p className="text-[11px] text-muted">Esta acción solo afecta la sesión de hoy</p>
            </div>
          </div>
          <p className="text-xs text-muted leading-relaxed mb-5">
            Se removerá <strong className="text-foreground">{displayName}</strong> y sus series registradas en esta fecha.
          </p>
          <div className="flex items-center justify-end gap-2">
            <Button size="sm" variant="ghost" onPress={onClose} className="text-xs font-semibold">Cancelar</Button>
            <Button size="sm" variant="danger" onPress={onConfirm} className="text-xs font-bold">
              Eliminar Ejercicio
            </Button>
          </div>
        </ModalDialog>
      </ModalContainer>
    </ModalBackdrop>
  );
}

function ExerciseCardDialogs({
  activeDialog,
  exItem,
  displayName,
  onClose,
  onUpdateTarget,
  onRemoveExercise
}: {
  activeDialog: 'none' | 'edit' | 'delete';
  exItem: RoutineExercise;
  displayName: string;
  onClose: () => void;
  onUpdateTarget?: ExerciseCardProps['onUpdateTarget'];
  onRemoveExercise?: ExerciseCardProps['onRemoveExercise'];
}) {
  if (activeDialog === 'edit' && onUpdateTarget) {
    return (
      <EditExerciseTargetModal
        isOpen
        onClose={onClose}
        exItem={exItem}
        onSave={(id, updates) => onUpdateTarget(id, updates)}
      />
    );
  }
  if (activeDialog === 'delete' && onRemoveExercise) {
    return (
      <DeleteExerciseDialog
        displayName={displayName}
        onClose={onClose}
        onConfirm={() => {
          onClose();
          void onRemoveExercise(exItem.id);
        }}
      />
    );
  }
  return null;
}

function summarizeExerciseCard(exItem: RoutineExercise, exSets: Record<number, SetRowDraft>) {
  const displayName = exItem.custom_name || exItem.expandedExercise?.name || 'Ejercicio';
  const numSets = exItem.target_sets || 3;
  const previousSets = exItem.previousSets ?? {};
  const setNumbers = Array.from({ length: numSets }, (_, i) => i + 1);
  const completedCount = setNumbers.filter((s) => exSets[s]?.completed).length;
  return {
    displayName,
    numSets,
    previousSets,
    hasPrevious: Object.keys(previousSets).length > 0,
    setNumbers,
    completedCount,
    allCompleted: completedCount === numSets && numSets > 0
  };
}

function ExerciseCard({
  exItem,
  exIdx,
  exSets,
  totalExercises,
  groupLabel,
  onSetChange,
  onSetBlur,
  onChangeUnit,
  onStartRestTimer,
  onMoveExercise,
  onDragStart,
  onDrop,
  onUpdateTarget,
  onRemoveExercise
}: ExerciseCardProps) {
  const [activeDialog, setActiveDialog] = useState<'none' | 'edit' | 'delete'>('none');
  const { displayName, numSets, previousSets, hasPrevious, setNumbers, completedCount, allCompleted } =
    summarizeExerciseCard(exItem, exSets);

  return (
    <>
      <article
        draggable
        onDragStart={(e) => onDragStart(e, exIdx)}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => onDrop(e, exIdx)}
        className={`rounded-xl border bg-surface overflow-hidden transition-colors ${resolveCardBorder(groupLabel, allCompleted)}`}
      >
        <div className="px-3 py-2.5 sm:px-4 sm:py-3 border-b border-border flex flex-wrap sm:flex-nowrap items-start justify-between gap-2">
          <div className="flex items-start gap-2 min-w-0 flex-1">
            <span className="hidden sm:flex cursor-grab text-muted/60 hover:text-foreground pt-0.5 shrink-0" title="Arrastrar para reordenar" aria-hidden="true">
              <GripVertical className="w-4 h-4" />
            </span>
            <ExerciseHeaderTitle exItem={exItem} exIdx={exIdx} displayName={displayName} groupLabel={groupLabel} />
          </div>
          <ExerciseHeaderActions
            restSec={exItem.target_rest_sec || 90}
            displayName={displayName}
            exIdx={exIdx}
            totalExercises={totalExercises}
            onStartRestTimer={onStartRestTimer}
            onMoveExercise={onMoveExercise}
            onOpenEdit={onUpdateTarget ? () => setActiveDialog('edit') : undefined}
            onOpenDelete={onRemoveExercise ? () => setActiveDialog('delete') : undefined}
          />
        </div>

        {exItem.notes && (
          <div className="px-3 py-2 sm:px-4 bg-surface-secondary/50 border-b border-border flex items-start gap-2 text-xs">
            <Info className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" aria-hidden="true" />
            <p className="text-foreground/85 leading-snug">{exItem.notes}</p>
          </div>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left border-collapse" aria-label={`Tabla de series para ${displayName}`}>
            <thead>
              <tr className="text-[10px] font-bold uppercase tracking-wider text-muted border-b border-border bg-surface-secondary/40">
                <th scope="col" className="py-2 pl-3 pr-1.5 sm:pl-4 w-10">Set</th>
                {hasPrevious && <th scope="col" className="hidden sm:table-cell py-2 px-1.5 w-24">Anterior</th>}
                <th scope="col" className="py-2 px-1.5 sm:px-2.5">Peso</th>
                <th scope="col" className="py-2 px-1.5 sm:px-2.5">Reps</th>
                <th scope="col" className="py-2 px-1.5 sm:px-2.5">RIR</th>
                <th scope="col" className="py-2 pl-1.5 pr-3 sm:pr-4 text-center w-14">OK</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/70">
              {setNumbers.map((setNum) => (
                <SetTableRow
                  key={setNum}
                  exItem={exItem}
                  displayName={displayName}
                  setNum={setNum}
                  numSets={numSets}
                  row={exSets[setNum]}
                  prevRowReps={setNum > 1 ? exSets[setNum - 1]?.reps : undefined}
                  prev={previousSets[setNum]}
                  hasPrevious={hasPrevious}
                  onSetChange={onSetChange}
                  onSetBlur={onSetBlur}
                  onChangeUnit={onChangeUnit}
                />
              ))}
            </tbody>
          </table>
        </div>

        {onUpdateTarget && (
          <ExerciseCardFooter
            displayName={displayName}
            completedCount={completedCount}
            numSets={numSets}
            allCompleted={allCompleted}
            onChangeSets={(nextSets) => void onUpdateTarget(exItem.id, { target_sets: nextSets }, { silent: true })}
          />
        )}
      </article>

      <ExerciseCardDialogs
        activeDialog={activeDialog}
        exItem={exItem}
        displayName={displayName}
        onClose={() => setActiveDialog('none')}
        onUpdateTarget={onUpdateTarget}
        onRemoveExercise={onRemoveExercise}
      />
    </>
  );
}

export default memo(ExerciseCard);
