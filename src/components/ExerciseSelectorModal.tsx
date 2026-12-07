import { useEffect, useMemo, useState } from 'react';
import {
  Button,
  ModalBackdrop,
  ModalBody,
  ModalCloseTrigger,
  ModalContainer,
  ModalDialog,
  ModalFooter,
  ModalHeader,
  ModalHeading
} from '@heroui/react';
import { Check, Dumbbell, Search, X } from 'lucide-react';
import { EQUIPMENT_MODALITIES, MUSCLE_GROUPS } from '../../shared/domain';
import { filterExercisesCatalog, getExercises } from '../lib/api';
import { DEFAULT_EXERCISES } from '../lib/exerciseCatalog';
import type { Exercise } from '../types';

const MODALITY_OPTIONS = ['Todos', ...EQUIPMENT_MODALITIES] as const;

interface ExerciseSelectorModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAddExercises: (exercises: Exercise[]) => void;
}

function FilterChip({
  label,
  active,
  onClick
}: {
  label: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`inline-flex items-center gap-1.5 h-8 px-3 rounded-lg text-xs font-bold border transition-colors duration-75 cursor-pointer select-none active:scale-95 ${
        active
          ? 'bg-emerald-500 text-slate-950 border-emerald-500 font-black'
          : 'bg-background border-border text-muted hover:text-foreground hover:border-foreground/30'
      }`}
    >
      {active && <Check className="w-3.5 h-3.5 stroke-[3]" aria-hidden="true" />}
      <span>{label}</span>
    </button>
  );
}

function ExerciseResultList({
  exercises,
  selectedIds,
  onToggle
}: {
  exercises: readonly Exercise[];
  selectedIds: ReadonlySet<string>;
  onToggle: (ex: Exercise) => void;
}) {
  if (exercises.length === 0) {
    return (
      <p className="text-center py-6 text-xs font-medium text-muted">
        No se encontraron ejercicios con los filtros seleccionados.
      </p>
    );
  }
  return (
    <>
      {exercises.map((exercise) => {
        const isSelected = selectedIds.has(exercise.id);
        return (
          <button
            key={exercise.id}
            type="button"
            role="checkbox"
            aria-checked={isSelected}
            aria-label={`Seleccionar ejercicio ${exercise.name}, ${exercise.primary_muscle || ''}`}
            onClick={() => onToggle(exercise)}
            className={`w-full text-left px-3 py-2.5 rounded-lg border flex items-center justify-between gap-2.5 transition-colors cursor-pointer ${
              isSelected ? 'border-emerald-500 bg-emerald-500/10' : 'border-border bg-background hover:border-foreground/30'
            }`}
          >
            <div className="min-w-0 flex-1">
              <div className="text-xs sm:text-sm font-bold text-foreground truncate">{exercise.name}</div>
              <div className="flex flex-wrap items-center gap-1.5 mt-0.5 text-[11px] text-muted">
                <span className="font-semibold text-emerald-500">{exercise.primary_muscle}</span>
                {exercise.modality && <span>· {exercise.modality}</span>}
                {exercise.equipment && <span className="truncate">· {exercise.equipment}</span>}
              </div>
            </div>
            <span
              className={`w-6 h-6 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
                isSelected ? 'bg-emerald-500 border-emerald-500 text-slate-950' : 'border-border bg-surface text-transparent'
              }`}
              aria-hidden="true"
            >
              <Check className="w-3.5 h-3.5 stroke-[3]" />
            </span>
          </button>
        );
      })}
    </>
  );
}

export default function ExerciseSelectorModal({ isOpen, onClose, onAddExercises }: ExerciseSelectorModalProps) {
  const [selectedMuscleGroups, setSelectedMuscleGroups] = useState<string[]>([]);
  const [selectedModality, setSelectedModality] = useState<string>('Todos');
  const [includeSecondary, setIncludeSecondary] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [catalog, setCatalog] = useState<Exercise[]>(DEFAULT_EXERCISES);
  const [selectedExercises, setSelectedExercises] = useState<Exercise[]>([]);

  useEffect(() => {
    if (!isOpen) return undefined;
    let active = true;
    getExercises()
      .then((data) => {
        if (active && data.length > 0) setCatalog(data);
      })
      .catch((e: unknown) => {
        console.error('[ExerciseSelectorModal] Failed to hydrate exercises:', e);
      });
    return () => {
      active = false;
    };
  }, [isOpen]);

  const exercisesList = useMemo(
    () => filterExercisesCatalog(catalog, selectedMuscleGroups, selectedModality, searchQuery, includeSecondary),
    [catalog, selectedMuscleGroups, selectedModality, searchQuery, includeSecondary]
  );

  const selectedIds = useMemo(() => new Set(selectedExercises.map((e) => e.id)), [selectedExercises]);

  const toggleMuscleGroup = (group: string) => {
    setSelectedMuscleGroups((prev) => (prev.includes(group) ? prev.filter((g) => g !== group) : [...prev, group]));
  };

  const toggleSelectExercise = (exercise: Exercise) => {
    setSelectedExercises((prev) =>
      prev.some((item) => item.id === exercise.id) ? prev.filter((item) => item.id !== exercise.id) : [...prev, exercise]
    );
  };

  const handleConfirm = () => {
    if (selectedExercises.length === 0) return;
    onAddExercises(selectedExercises);
    setSelectedExercises([]);
    onClose();
  };

  if (!isOpen) return null;

  const selectedCount = selectedExercises.length;
  const selectedLabel = `${selectedCount} ejercicio${selectedCount === 1 ? '' : 's'} seleccionado${selectedCount === 1 ? '' : 's'}`;

  return (
    <ModalBackdrop isOpen={isOpen} onOpenChange={(open) => !open && onClose()}>
      <ModalContainer size="lg" placement="center" className="p-2 sm:p-4">
        <ModalDialog className="w-full max-w-2xl mx-auto overflow-hidden border border-border bg-surface rounded-xl">
          <ModalHeader className="flex items-start sm:items-center justify-between border-b border-border pb-3.5 gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shrink-0">
                <Dumbbell className="w-5 h-5" aria-hidden="true" />
              </div>
              <div className="min-w-0 pr-8">
                <ModalHeading className="text-sm sm:text-base font-extrabold text-foreground">
                  Catálogo de Ejercicios
                </ModalHeading>
                <p className="text-[11px] sm:text-xs font-medium text-muted leading-snug">
                  Filtra por grupo muscular, modalidad y agrega a la rutina
                </p>
              </div>
            </div>
            <ModalCloseTrigger onClick={onClose} aria-label="Cerrar catálogo de ejercicios" />
          </ModalHeader>

          <ModalBody className="py-4 sm:py-5 space-y-4 max-h-[70vh] overflow-y-auto">
            <div className="relative w-full">
              <Search className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
              <input
                type="text"
                placeholder="Buscar ejercicio por nombre…"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                aria-label="Buscar ejercicio por nombre"
                className="w-full h-10 pl-10 pr-9 rounded-xl border border-border bg-surface text-foreground font-medium text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-emerald-400 focus:bg-background transition-colors shadow-2xs"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Limpiar búsqueda"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted hover:text-foreground p-1 rounded-lg transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              )}
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-muted uppercase tracking-wider">Modalidad</span>
                {selectedModality !== 'Todos' && (
                  <button type="button" onClick={() => setSelectedModality('Todos')} className="text-[11px] text-emerald-400 font-semibold hover:underline cursor-pointer">
                    Restablecer
                  </button>
                )}
              </div>
              <div className="flex flex-wrap gap-1.5 sm:gap-2">
                {MODALITY_OPTIONS.map((modality) => (
                  <FilterChip key={modality} label={modality} active={selectedModality === modality} onClick={() => setSelectedModality(modality)} />
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="text-[11px] font-bold text-muted uppercase tracking-wider">Grupo Muscular</span>
                {selectedMuscleGroups.length > 0 && (
                  <div className="flex items-center gap-3">
                    <label htmlFor="include-secondary-muscles" className="inline-flex items-center gap-1.5 text-[11px] text-muted hover:text-foreground cursor-pointer select-none">
                      <input
                        id="include-secondary-muscles"
                        type="checkbox"
                        checked={includeSecondary}
                        onChange={(e) => setIncludeSecondary(e.target.checked)}
                        className="w-3.5 h-3.5 rounded accent-emerald-500 cursor-pointer"
                      />
                      <span>Incluir secundarios</span>
                    </label>
                    <button type="button" onClick={() => setSelectedMuscleGroups([])} className="text-[11px] text-emerald-400 font-semibold hover:underline cursor-pointer">
                      Limpiar ({selectedMuscleGroups.length})
                    </button>
                  </div>
                )}
              </div>
              <div className="flex flex-wrap gap-1.5 sm:gap-2">
                {MUSCLE_GROUPS.map((group) => (
                  <FilterChip key={group} label={group} active={selectedMuscleGroups.includes(group)} onClick={() => toggleMuscleGroup(group)} />
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between text-[11px] text-muted font-semibold">
              <span className="tabular-nums">
                {exercisesList.length} {exercisesList.length === 1 ? 'ejercicio encontrado' : 'ejercicios encontrados'}
              </span>
            </div>

            <div className="space-y-1.5 max-h-[42vh] overflow-y-auto scroll-contain pr-1">
              <ExerciseResultList exercises={exercisesList} selectedIds={selectedIds} onToggle={toggleSelectExercise} />
            </div>
          </ModalBody>

          <ModalFooter className="border-t border-border pt-3.5 flex flex-col sm:flex-row justify-between items-stretch sm:items-center gap-2.5">
            <span className="text-xs font-bold text-foreground/80 text-center sm:text-left tabular-nums" role="status" aria-live="polite">
              {selectedLabel}
            </span>
            <div className="flex gap-2">
              <Button variant="ghost" size="sm" onPress={onClose} className="font-bold flex-1 sm:flex-initial">
                Cancelar
              </Button>
              <button
                type="button"
                disabled={selectedCount === 0}
                onClick={handleConfirm}
                className={`h-9 px-4 rounded-lg text-xs font-black flex-1 sm:flex-initial transition-colors cursor-pointer ${
                  selectedCount === 0
                    ? 'bg-surface-secondary text-muted border border-border cursor-not-allowed'
                    : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
                }`}
              >
                Agregar ({selectedCount})
              </button>
            </div>
          </ModalFooter>
        </ModalDialog>
      </ModalContainer>
    </ModalBackdrop>
  );
}
