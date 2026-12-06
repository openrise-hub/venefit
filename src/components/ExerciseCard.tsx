import React, { memo, useState } from 'react';
import {
  ModalBackdrop,
  ModalContainer,
  ModalDialog,
  ModalHeading,
  Button
} from '@heroui/react';
import {
  GripVertical,
  Timer,
  ArrowUp,
  ArrowDown,
  Check,
  Info,
  Edit3,
  Trash2,
  Plus,
  Minus
} from 'lucide-react';
import { RoutineExercise, ExerciseSetResult } from '../types';
import EditExerciseTargetModal from './EditExerciseTargetModal';
import VenefitSelect, { VenefitSelectOption } from './VenefitSelect';

const RIR_OPTIONS: VenefitSelectOption[] = [
  { value: '0', label: 'RIR 0 (Fallo)', triggerLabel: '0' },
  { value: '1', label: 'RIR 1', triggerLabel: '1' },
  { value: '2', label: 'RIR 2', triggerLabel: '2' },
  { value: '3', label: 'RIR 3', triggerLabel: '3' },
  { value: '4', label: 'RIR 4+', triggerLabel: '4+' }
];

const TECHNIQUE_LABELS: Record<string, string> = {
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
  exSets: Record<number, ExerciseSetResult>;
  totalExercises: number;
  groupLabel?: string;
  onSetChange: (routineExId: string, setNum: number, key: string, value: any) => void;
  onSetBlur?: (routineExId: string, setNum: number) => void;
  onToggleUnit: (routineExId: string, setNum: number) => void;
  onStartRestTimer: (seconds: number, label?: string) => void;
  onMoveExercise: (fromIndex: number, toIndex: number) => void;
  onDragStart: (e: React.DragEvent, index: number) => void;
  onDrop: (e: React.DragEvent, toIndex: number) => void;
  onUpdateTarget?: (
    routineExId: string,
    updates: Partial<RoutineExercise>,
    options?: { silent?: boolean }
  ) => Promise<void>;
  onRemoveExercise?: (routineExId: string) => Promise<void> | void;
}

function ExerciseCard({
  exItem,
  exIdx,
  exSets,
  totalExercises,
  groupLabel,
  onSetChange,
  onSetBlur,
  onToggleUnit,
  onStartRestTimer,
  onMoveExercise,
  onDragStart,
  onDrop,
  onUpdateTarget,
  onRemoveExercise
}: ExerciseCardProps) {
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isDeleteConfirmOpen, setIsDeleteConfirmOpen] = useState(false);

  const exercise =
    exItem.expandedExercise ||
    (typeof exItem.exercise === 'object' ? (exItem.exercise as any) : null) ||
    { name: 'Ejercicio', muscle_groups: [] };

  const displayName = exItem.custom_name || exercise.name || 'Ejercicio';
  const muscleGroups = exercise.muscle_groups || [];
  const primaryMuscle = exercise.primary_muscle || (muscleGroups.length > 0 ? muscleGroups[0] : null);
  const modality = exercise.modality || null;
  const numSets = exItem.target_sets || 3;
  const technique = exItem.technique || 'straight';
  const isSpecialTechnique = technique !== 'straight';

  let completedCount = 0;
  for (let s = 1; s <= numSets; s++) {
    if (exSets[s]?.completed) completedCount++;
  }
  const allCompleted = completedCount === numSets && numSets > 0;

  return (
    <>
      <article
        draggable
        onDragStart={(e) => onDragStart(e, exIdx)}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => onDrop(e, exIdx)}
        className={`rounded-xl border bg-surface overflow-hidden transition-colors ${
          groupLabel
            ? 'border-border border-l-[3px] border-l-emerald-500'
            : allCompleted
            ? 'border-emerald-500/40'
            : 'border-border'
        }`}
      >
        {/* Compact Header */}
        <div className="px-3 py-2.5 sm:px-4 sm:py-3 border-b border-border flex items-start justify-between gap-2">
          <div className="flex items-start gap-2 min-w-0 flex-1">
            <span
              className="hidden sm:flex cursor-grab text-muted/60 hover:text-foreground pt-0.5 shrink-0"
              title="Arrastrar para reordenar"
              aria-hidden="true"
            >
              <GripVertical className="w-4 h-4" />
            </span>

            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-[11px] font-black text-muted tabular-nums font-mono">
                  #{exIdx + 1}
                </span>

                {groupLabel && (
                  <span className="h-5 px-1.5 rounded bg-emerald-500 text-slate-950 text-[10px] font-black uppercase tracking-wider inline-flex items-center">
                    {groupLabel}
                  </span>
                )}

                {isSpecialTechnique && !groupLabel && (
                  <span className="h-5 px-1.5 rounded bg-emerald-500/12 border border-emerald-500/30 text-emerald-500 text-[10px] font-bold inline-flex items-center">
                    {TECHNIQUE_LABELS[technique] || technique}
                  </span>
                )}

                <h3 className="text-sm sm:text-base font-extrabold text-foreground leading-snug truncate">
                  {displayName}
                </h3>
              </div>

              {/* Unified concise prescription & muscle metadata line */}
              <div className="flex items-center flex-wrap gap-x-1.5 gap-y-0.5 mt-1 text-[11px] text-muted">
                <span className="font-bold text-foreground/90 tabular-nums">
                  {exItem.target_sets}×{exItem.target_reps}
                  {exItem.target_weight > 0 ? ` @ ${exItem.target_weight} ${exItem.weight_unit}` : ''}
                  {` · RIR ${exItem.target_rir}`}
                </span>
                {primaryMuscle && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>{primaryMuscle}</span>
                  </>
                )}
                {modality && (
                  <>
                    <span aria-hidden="true" className="hidden sm:inline">·</span>
                    <span className="hidden sm:inline">{modality}</span>
                  </>
                )}
                {exItem.custom_name && exItem.custom_name !== exercise.name && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="italic truncate">Catálogo: {exercise.name}</span>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Right Action Cluster */}
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => onStartRestTimer(exItem.target_rest_sec || 90, displayName)}
              aria-label={`Iniciar descanso de ${exItem.target_rest_sec || 90} segundos`}
              title={`Descanso: ${exItem.target_rest_sec || 90} s`}
              className="h-8 px-2 rounded-lg border border-emerald-500/35 bg-emerald-500/10 hover:bg-emerald-500/18 active:scale-95 text-emerald-500 text-[11px] font-bold flex items-center gap-1 transition-all cursor-pointer tabular-nums"
            >
              <Timer className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{exItem.target_rest_sec || 90}s</span>
            </button>

            {onUpdateTarget && (
              <button
                type="button"
                onClick={() => setIsEditModalOpen(true)}
                aria-label={`Editar ejercicio y metas de ${displayName}`}
                title="Editar nombre, metas y notas"
                className="h-8 w-8 sm:w-auto sm:px-2 rounded-lg border border-border bg-surface-secondary hover:border-foreground/30 text-muted hover:text-foreground text-xs font-semibold flex items-center justify-center gap-1 transition-colors cursor-pointer"
              >
                <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                <span className="hidden md:inline">Editar</span>
              </button>
            )}

            <div className="hidden xs:flex items-center border border-border rounded-lg bg-background overflow-hidden">
              <button
                type="button"
                disabled={exIdx === 0}
                onClick={() => onMoveExercise(exIdx, exIdx - 1)}
                aria-label={`Mover ${displayName} hacia arriba`}
                title="Subir"
                className="w-7 h-8 flex items-center justify-center text-muted hover:text-foreground hover:bg-surface-secondary disabled:opacity-30 disabled:pointer-events-none transition-colors cursor-pointer"
              >
                <ArrowUp className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                disabled={exIdx === totalExercises - 1}
                onClick={() => onMoveExercise(exIdx, exIdx + 1)}
                aria-label={`Mover ${displayName} hacia abajo`}
                title="Bajar"
                className="w-7 h-8 flex items-center justify-center border-l border-border text-muted hover:text-foreground hover:bg-surface-secondary disabled:opacity-30 disabled:pointer-events-none transition-colors cursor-pointer"
              >
                <ArrowDown className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>

            {onRemoveExercise && (
              <button
                type="button"
                onClick={() => setIsDeleteConfirmOpen(true)}
                aria-label={`Eliminar ${displayName} de la rutina de hoy`}
                title="Quitar de hoy"
                className="w-8 h-8 rounded-lg text-muted hover:text-rose-400 hover:bg-rose-500/10 flex items-center justify-center transition-colors cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        {/* Coaching Notes Strip (only if present) */}
        {exItem.notes && (
          <div className="px-3 py-2 sm:px-4 bg-surface-secondary/50 border-b border-border flex items-start gap-2 text-xs">
            <Info className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" aria-hidden="true" />
            <p className="text-foreground/85 leading-snug">{exItem.notes}</p>
          </div>
        )}

        {/* Sets Table (Boostcamp-grade inline grid, zero nested borders) */}
        <div className="overflow-x-auto">
          <table
            className="w-full text-xs text-left border-collapse"
            aria-label={`Tabla de series para ${displayName}`}
          >
            <thead>
              <tr className="text-[10px] font-bold uppercase tracking-wider text-muted border-b border-border bg-surface-secondary/40">
                <th scope="col" className="py-2 pl-3 pr-1.5 sm:pl-4 w-12">Set</th>
                <th scope="col" className="py-2 px-1.5 sm:px-2.5">Peso</th>
                <th scope="col" className="py-2 px-1.5 sm:px-2.5">Reps</th>
                <th scope="col" className="py-2 px-1.5 sm:px-2.5">RIR</th>
                <th scope="col" className="py-2 pl-1.5 pr-3 sm:pr-4 text-center w-14">OK</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/70">
              {Array.from({ length: numSets }, (_, i) => i + 1).map((setNum) => {
                const rawSet = exSets[setNum];
                const weightVal = rawSet
                  ? (rawSet.weight ?? rawSet.weight_used ?? exItem.target_weight ?? '')
                  : (exItem.target_weight || '');
                const repsVal = rawSet ? (rawSet.reps ?? rawSet.completed_reps ?? '') : '';
                const unitVal = rawSet
                  ? (rawSet.unit ?? rawSet.weight_unit ?? exItem.weight_unit ?? 'kg')
                  : (exItem.weight_unit ?? 'kg');
                const rirVal = rawSet
                  ? (rawSet.rir ?? rawSet.actual_rir ?? exItem.target_rir ?? 2)
                  : (exItem.target_rir ?? 2);
                const isCompleted = rawSet ? rawSet.completed : false;

                const isLastSet = setNum === numSets;
                const isDropSetItem = technique === 'dropset' && isLastSet;

                return (
                  <tr
                    key={setNum}
                    className={`transition-colors ${
                      isCompleted
                        ? 'bg-emerald-500/[0.07]'
                        : isDropSetItem
                        ? 'bg-amber-500/[0.04]'
                        : ''
                    }`}
                  >
                    {/* Set Number */}
                    <td className="py-2 pl-3 pr-1.5 sm:pl-4 font-bold tabular-nums">
                      <div className="flex items-center gap-1">
                        <span
                          className={`text-xs font-black ${
                            isCompleted ? 'text-emerald-500' : 'text-muted'
                          }`}
                        >
                          {setNum}
                        </span>
                        {isDropSetItem && (
                          <span className="text-[9px] font-black uppercase px-1 rounded bg-amber-500/15 text-amber-500">
                            D
                          </span>
                        )}
                      </div>
                    </td>

                    {/* Weight + Unit Toggle */}
                    <td className="py-2 px-1.5 sm:px-2.5">
                      <div className="flex items-center gap-1">
                        <input
                          type="number"
                          inputMode="decimal"
                          step="0.5"
                          placeholder={exItem.target_weight ? String(exItem.target_weight) : '0'}
                          value={weightVal === '' ? '' : weightVal}
                          onFocus={(e) => e.currentTarget.select()}
                          onChange={(e) => onSetChange(exItem.id, setNum, 'weight', e.target.value)}
                          onBlur={() => onSetBlur?.(exItem.id, setNum)}
                          aria-label={`Peso en ${unitVal} para serie ${setNum} de ${displayName}`}
                          className="w-16 sm:w-20 h-10 sm:h-9 rounded-lg border border-border px-2 text-center text-sm sm:text-xs font-bold bg-background text-foreground placeholder:text-muted/60 focus:outline-none focus:border-emerald-500 tabular-nums"
                        />
                        <button
                          type="button"
                          onClick={() => onToggleUnit(exItem.id, setNum)}
                          aria-label={`Cambiar unidad de peso serie ${setNum}. Actual: ${unitVal}`}
                          title="Cambiar kg / lb"
                          className="h-10 sm:h-9 px-2 text-[11px] font-bold uppercase rounded-lg border border-border bg-surface-secondary hover:border-foreground/30 text-muted hover:text-emerald-500 shrink-0 transition-colors cursor-pointer"
                        >
                          {unitVal}
                        </button>
                      </div>
                    </td>

                    {/* Reps */}
                    <td className="py-2 px-1.5 sm:px-2.5">
                      <input
                        type="number"
                        inputMode="numeric"
                        placeholder={exItem.target_reps || '0'}
                        value={repsVal === '' ? '' : repsVal}
                        onFocus={(e) => e.currentTarget.select()}
                        onChange={(e) => onSetChange(exItem.id, setNum, 'reps', e.target.value)}
                        onBlur={() => onSetBlur?.(exItem.id, setNum)}
                        aria-label={`Repeticiones para serie ${setNum} de ${displayName}`}
                        className="w-14 sm:w-20 h-10 sm:h-9 rounded-lg border border-border px-1.5 text-center text-sm sm:text-xs font-bold bg-background text-foreground placeholder:text-muted/60 focus:outline-none focus:border-emerald-500 tabular-nums"
                      />
                    </td>

                    {/* RIR */}
                    <td className="py-2 px-1.5 sm:px-2.5">
                      <VenefitSelect
                        value={String(rirVal)}
                        onChange={(val) => onSetChange(exItem.id, setNum, 'rir', val)}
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

                    {/* Complete Checkbox */}
                    <td className="py-2 pl-1.5 pr-3 sm:pr-4 text-center">
                      <button
                        type="button"
                        role="checkbox"
                        aria-checked={isCompleted}
                        aria-label={`Serie ${setNum} ${isCompleted ? 'completada. Haz clic para desmarcar' : 'pendiente. Haz clic para marcar como completada'}`}
                        onClick={() => onSetChange(exItem.id, setNum, 'completed', !isCompleted)}
                        title={isCompleted ? 'Desmarcar serie' : 'Completar serie'}
                        className={`inline-flex items-center justify-center h-10 w-10 sm:h-9 sm:w-9 rounded-lg border active:scale-90 transition-all cursor-pointer ${
                          isCompleted
                            ? 'bg-emerald-500 border-emerald-500 text-slate-950'
                            : 'bg-background border-border text-muted hover:border-emerald-500/60'
                        }`}
                      >
                        <Check
                          className={`w-4 h-4 ${isCompleted ? 'stroke-[3]' : 'stroke-[2] opacity-35'}`}
                          aria-hidden="true"
                        />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Clean Inline Footer: Set Progress + Quick +/- Series */}
        {onUpdateTarget && (
          <div className="px-3 py-2 sm:px-4 border-t border-border/70 bg-surface-secondary/25 flex items-center justify-between gap-2 text-xs">
            <span className="text-[11px] font-semibold text-muted tabular-nums">
              <strong className={allCompleted ? 'text-emerald-500' : 'text-foreground'}>
                {completedCount}/{numSets}
              </strong>{' '}
              completadas
            </span>

            <div className="flex items-center gap-1">
              {numSets > 1 && (
                <button
                  type="button"
                  onClick={() =>
                    onUpdateTarget(exItem.id, { target_sets: Math.max(1, numSets - 1) }, { silent: true })
                  }
                  aria-label={`Quitar una serie de ${displayName}`}
                  className="h-7 px-2 rounded-md text-[11px] font-bold text-muted hover:text-rose-400 hover:bg-rose-500/10 flex items-center gap-1 transition-colors cursor-pointer"
                >
                  <Minus className="w-3 h-3" aria-hidden="true" />
                  <span>Serie</span>
                </button>
              )}
              <button
                type="button"
                onClick={() =>
                  onUpdateTarget(exItem.id, { target_sets: numSets + 1 }, { silent: true })
                }
                aria-label={`Agregar una serie a ${displayName}`}
                className="h-7 px-2.5 rounded-md border border-border bg-surface hover:border-emerald-500/50 text-[11px] font-bold text-emerald-500 flex items-center gap-1 transition-colors cursor-pointer"
              >
                <Plus className="w-3 h-3 stroke-[2.5]" aria-hidden="true" />
                <span>Serie</span>
              </button>
            </div>
          </div>
        )}
      </article>

      {/* Edit Target & Notes Modal */}
      {isEditModalOpen && onUpdateTarget && (
        <EditExerciseTargetModal
          isOpen={isEditModalOpen}
          onClose={() => setIsEditModalOpen(false)}
          exItem={exItem}
          onSave={(id, updates) => onUpdateTarget(id, updates)}
        />
      )}

      {/* Delete Confirmation Modal */}
      {isDeleteConfirmOpen && onRemoveExercise && (
        <ModalBackdrop
          isOpen={isDeleteConfirmOpen}
          onOpenChange={(open) => !open && setIsDeleteConfirmOpen(false)}
        >
          <ModalContainer size="sm" placement="center" className="p-4">
            <ModalDialog className="w-full max-w-sm mx-auto p-5 border border-border bg-surface rounded-xl">
              <div className="flex items-center gap-3 mb-3">
                <div className="w-9 h-9 rounded-lg bg-rose-500/12 border border-rose-500/25 flex items-center justify-center text-rose-400 shrink-0">
                  <Trash2 className="w-4 h-4" aria-hidden="true" />
                </div>
                <div>
                  <ModalHeading className="text-sm font-bold text-foreground">
                    ¿Quitar de la rutina de hoy?
                  </ModalHeading>
                  <p className="text-[11px] text-muted">Esta acción solo afecta la sesión de hoy</p>
                </div>
              </div>
              <p className="text-xs text-muted leading-relaxed mb-5">
                Se removerá <strong className="text-foreground">{displayName}</strong> y sus series registradas en esta fecha.
              </p>
              <div className="flex items-center justify-end gap-2">
                <Button
                  size="sm"
                  variant="ghost"
                  onPress={() => setIsDeleteConfirmOpen(false)}
                  className="text-xs font-semibold"
                >
                  Cancelar
                </Button>
                <Button
                  size="sm"
                  variant="danger"
                  onPress={() => {
                    setIsDeleteConfirmOpen(false);
                    onRemoveExercise(exItem.id);
                  }}
                  className="text-xs font-bold"
                >
                  Eliminar Ejercicio
                </Button>
              </div>
            </ModalDialog>
          </ModalContainer>
        </ModalBackdrop>
      )}
    </>
  );
}

export default memo(ExerciseCard);
