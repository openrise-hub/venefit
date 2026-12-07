import type React from 'react';
import { useMemo, useState } from 'react';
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
import { RefreshCw, Save, Settings2, Timer } from 'lucide-react';
import type { RoutineExercise, WeightUnit } from '../types';
import VenefitSelect, { type VenefitSelectOption } from './VenefitSelect';

const RIR_OPTIONS: VenefitSelectOption[] = [
  { value: '0', label: 'RIR 0 (Fallo muscular)', triggerLabel: 'RIR 0 (Fallo)' },
  { value: '1', label: 'RIR 1' },
  { value: '2', label: 'RIR 2' },
  { value: '3', label: 'RIR 3' },
  { value: '4', label: 'RIR 4+' }
];

const REST_TIME_OPTIONS: VenefitSelectOption[] = [
  { value: '45', label: '45 segundos' },
  { value: '60', label: '60 segundos (1 min)' },
  { value: '75', label: '75 segundos' },
  { value: '90', label: '90 segundos (1.5 min)' },
  { value: '120', label: '120 segundos (2 min)' },
  { value: '150', label: '150 segundos (2.5 min)' },
  { value: '180', label: '180 segundos (3 min)' },
  { value: '240', label: '240 segundos (4 min)' }
];

interface EditExerciseTargetModalProps {
  isOpen: boolean;
  onClose: () => void;
  exItem: RoutineExercise;
  onSave: (routineExId: string, updates: Partial<RoutineExercise>) => Promise<void>;
}

interface TargetFormState {
  name: string;
  sets: number;
  reps: string;
  weight: number;
  unit: WeightUnit;
  rir: number;
  restSec: number;
  notes: string;
}

function buildInitialTarget(exItem: RoutineExercise, catalogName: string): TargetFormState {
  return {
    name: exItem.custom_name || catalogName,
    sets: exItem.target_sets || 3,
    reps: exItem.target_reps || '10-12',
    weight: exItem.target_weight || 0,
    unit: exItem.weight_unit || 'kg',
    rir: exItem.target_rir ?? 2,
    restSec: exItem.target_rest_sec || 90,
    notes: exItem.notes || ''
  };
}

export default function EditExerciseTargetModal({
  isOpen,
  onClose,
  exItem,
  onSave
}: EditExerciseTargetModalProps) {
  const catalogName = exItem.expandedExercise?.name || 'Ejercicio';
  const [form, setForm] = useState<TargetFormState>(() => buildInitialTarget(exItem, catalogName));
  const [saving, setSaving] = useState(false);

  const setField = <K extends keyof TargetFormState>(key: K, value: TargetFormState[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const rirOptions = useMemo(() => {
    const valStr = String(form.rir);
    if (RIR_OPTIONS.some((o) => o.value === valStr)) return RIR_OPTIONS;
    return [{ value: valStr, label: `RIR ${valStr}` }, ...RIR_OPTIONS];
  }, [form.rir]);

  const restTimeOptions = useMemo(() => {
    const valStr = String(form.restSec);
    if (REST_TIME_OPTIONS.some((o) => o.value === valStr)) return REST_TIME_OPTIONS;
    return [...REST_TIME_OPTIONS, { value: valStr, label: `${valStr} segundos` }].toSorted(
      (a, b) => Number(a.value) - Number(b.value)
    );
  }, [form.restSec]);

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSaving(true);
      const trimmedName = form.name.trim();
      await onSave(exItem.id, {
        custom_name: trimmedName && trimmedName !== catalogName ? trimmedName : '',
        target_sets: Number(form.sets) || 3,
        target_reps: String(form.reps || '10-12'),
        target_weight: Number(form.weight) || 0,
        weight_unit: form.unit,
        target_rir: Number(form.rir),
        target_rest_sec: Number(form.restSec) || 90,
        notes: form.notes.trim()
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  if (!isOpen) return null;

  return (
    <ModalBackdrop isOpen={isOpen} onOpenChange={(open) => !open && onClose()}>
      <ModalContainer size="md" placement="center" className="p-3 sm:p-4">
        <ModalDialog className="w-full max-w-lg mx-auto overflow-hidden border border-border bg-surface rounded-xl">
          <ModalHeader className="flex items-center justify-between border-b border-border pb-3.5 gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shrink-0">
                <Settings2 className="w-4 h-4" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <ModalHeading className="text-sm sm:text-base font-extrabold text-foreground truncate">
                  Editar Metas del Ejercicio
                </ModalHeading>
                <p className="text-[11px] font-medium text-muted truncate">{form.name}</p>
              </div>
            </div>
            <ModalCloseTrigger onClick={onClose} aria-label="Cerrar modal de edición" />
          </ModalHeader>

          <form onSubmit={handleFormSubmit}>
            <ModalBody className="py-4 space-y-4">
              <div className="space-y-1">
                <label htmlFor="edit-exercise-name" className="text-[11px] font-bold text-foreground block">
                  Nombre del Ejercicio (para hoy)
                </label>
                <input
                  id="edit-exercise-name"
                  type="text"
                  value={form.name}
                  onChange={(e) => setField('name', e.target.value)}
                  placeholder="Ej. Press Banca Plano con Barra"
                  className="w-full h-10 rounded-xl border border-border px-3 text-xs sm:text-sm font-bold bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-emerald-400 shadow-2xs"
                />
                <span className="text-[10px] text-muted block">
                  Solo se aplica a la rutina de esta fecha y no modifica el catálogo general.
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label htmlFor="edit-target-sets" className="text-[11px] font-bold text-foreground block">
                    Series Objetivo
                  </label>
                  <input
                    id="edit-target-sets"
                    type="number"
                    min="1"
                    max="10"
                    value={form.sets}
                    onChange={(e) => setField('sets', Math.max(1, Number.parseInt(e.target.value, 10) || 1))}
                    className="w-full h-10 rounded-xl border border-border px-3 text-xs font-bold bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-emerald-400 tabular-nums shadow-2xs"
                  />
                </div>

                <div className="space-y-1">
                  <label htmlFor="edit-target-reps" className="text-[11px] font-bold text-foreground block">
                    Rango de Repeticiones
                  </label>
                  <input
                    id="edit-target-reps"
                    type="text"
                    placeholder="Ej. 8-10, 12, Fallo"
                    value={form.reps}
                    onChange={(e) => setField('reps', e.target.value)}
                    className="w-full h-10 rounded-xl border border-border px-3 text-xs font-bold bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-emerald-400 tabular-nums shadow-2xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label htmlFor="edit-target-weight" className="text-[11px] font-bold text-foreground block">
                    Peso de Referencia ({form.unit})
                  </label>
                  <div className="flex items-center gap-1.5">
                    <input
                      id="edit-target-weight"
                      type="number"
                      step="0.5"
                      min="0"
                      value={form.weight || ''}
                      onChange={(e) => setField('weight', Number.parseFloat(e.target.value) || 0)}
                      className="w-full h-10 rounded-xl border border-border px-3 text-xs font-bold bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-emerald-400 tabular-nums shadow-2xs"
                      placeholder="0"
                    />
                    <button
                      type="button"
                      onClick={() => setField('unit', form.unit === 'kg' ? 'lb' : 'kg')}
                      aria-label={`Cambiar unidad entre kg y lb. Actual: ${form.unit}`}
                      className="h-10 px-2.5 text-xs font-bold rounded-xl border border-border hover:bg-surface-secondary text-emerald-400 shrink-0 cursor-pointer shadow-2xs"
                    >
                      {form.unit}
                    </button>
                  </div>
                </div>

                <div className="space-y-1">
                  <label htmlFor="edit-target-rir" className="text-[11px] font-bold text-foreground block">
                    RIR Objetivo
                  </label>
                  <VenefitSelect
                    id="edit-target-rir"
                    aria-label="RIR Objetivo"
                    value={String(form.rir)}
                    onChange={(val) => setField('rir', Number.parseInt(val, 10))}
                    options={rirOptions}
                    surfaceTone="background"
                    triggerClassName="h-10 font-semibold"
                    popoverClassName="min-w-[max(var(--trigger-width),190px)]"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label htmlFor="edit-target-rest" className="text-[11px] font-bold text-foreground flex items-center gap-1.5">
                  <Timer className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
                  <span>Tiempo de Descanso entre Series</span>
                </label>
                <VenefitSelect
                  id="edit-target-rest"
                  aria-label="Tiempo de Descanso entre Series"
                  value={String(form.restSec)}
                  onChange={(val) => setField('restSec', Number.parseInt(val, 10))}
                  options={restTimeOptions}
                  surfaceTone="background"
                  triggerClassName="h-10 font-semibold"
                />
              </div>

              <div className="space-y-1">
                <label htmlFor="edit-target-notes" className="text-[11px] font-bold text-foreground block">
                  Indicaciones Técnicas / Notas del Entrenador
                </label>
                <textarea
                  id="edit-target-notes"
                  rows={2}
                  placeholder="Ej. Pausa de 1 s en contracción, mantener escápulas retraídas…"
                  value={form.notes}
                  onChange={(e) => setField('notes', e.target.value)}
                  className="w-full rounded-xl border border-border p-2.5 text-xs bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-emerald-400 resize-none shadow-2xs"
                />
              </div>
            </ModalBody>

            <ModalFooter className="border-t border-border pt-3 flex items-center justify-end gap-2">
              <Button type="button" variant="ghost" size="sm" onPress={onClose} className="font-bold">
                Cancelar
              </Button>
              <Button type="submit" variant="primary" size="sm" isDisabled={saving} className="font-bold shadow-sm">
                {saving ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin mr-1" aria-hidden="true" />
                    <span>Guardando…</span>
                  </>
                ) : (
                  <>
                    <Save className="w-4 h-4 mr-1" aria-hidden="true" />
                    <span>Guardar Metas</span>
                  </>
                )}
              </Button>
            </ModalFooter>
          </form>
        </ModalDialog>
      </ModalContainer>
    </ModalBackdrop>
  );
}
