import type React from 'react';
import { useMemo, useState } from 'react';
import {
  Button,
  ModalBackdrop,
  ModalBody,
  ModalContainer,
  ModalDialog,
  ModalFooter,
  ModalHeader,
  ModalHeading
} from '@heroui/react';
import { RefreshCw, Save, Timer } from 'lucide-react';
import { useT, type Locale } from '../lib/i18n';
import { translateExerciseName } from '../lib/i18nCatalog';
import type { RoutineExercise, WeightUnit } from '../types';
import ModalCloseButton from './ModalCloseButton';
import VenefitSelect, { type VenefitSelectOption } from './VenefitSelect';
import WeightUnitSwitch from './WeightUnitSwitch';

const RIR_OPTIONS_BY_LOCALE: Record<Locale, VenefitSelectOption[]> = {
  es: [
    { value: '0', label: 'RIR 0 (Fallo muscular)', triggerLabel: 'RIR 0 (Fallo)' },
    { value: '1', label: 'RIR 1' },
    { value: '2', label: 'RIR 2' },
    { value: '3', label: 'RIR 3' },
    { value: '4', label: 'RIR 4+' }
  ],
  en: [
    { value: '0', label: 'RIR 0 (Muscular failure)', triggerLabel: 'RIR 0 (Failure)' },
    { value: '1', label: 'RIR 1' },
    { value: '2', label: 'RIR 2' },
    { value: '3', label: 'RIR 3' },
    { value: '4', label: 'RIR 4+' }
  ]
};

const REST_OPTIONS_BY_LOCALE: Record<Locale, VenefitSelectOption[]> = {
  es: [
    { value: '45', label: '45 segundos' },
    { value: '60', label: '60 segundos (1 min)' },
    { value: '75', label: '75 segundos' },
    { value: '90', label: '90 segundos (1.5 min)' },
    { value: '120', label: '120 segundos (2 min)' },
    { value: '150', label: '150 segundos (2.5 min)' },
    { value: '180', label: '180 segundos (3 min)' },
    { value: '240', label: '240 segundos (4 min)' }
  ],
  en: [
    { value: '45', label: '45 seconds' },
    { value: '60', label: '60 seconds (1 min)' },
    { value: '75', label: '75 seconds' },
    { value: '90', label: '90 seconds (1.5 min)' },
    { value: '120', label: '120 seconds (2 min)' },
    { value: '150', label: '150 seconds (2.5 min)' },
    { value: '180', label: '180 seconds (3 min)' },
    { value: '240', label: '240 seconds (4 min)' }
  ]
};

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
  const { locale, t } = useT();
  const rawCatalogName = exItem.expandedExercise?.name || t('Ejercicio', 'Exercise');
  const catalogName = translateExerciseName(rawCatalogName, locale, exItem.exercise_id);
  const [form, setForm] = useState<TargetFormState>(() => buildInitialTarget(exItem, catalogName));
  const [saving, setSaving] = useState(false);

  const setField = <K extends keyof TargetFormState>(key: K, value: TargetFormState[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const rirOptions = useMemo(() => {
    const base = RIR_OPTIONS_BY_LOCALE[locale];
    const valStr = String(form.rir);
    if (base.some((o) => o.value === valStr)) return base;
    return [{ value: valStr, label: `RIR ${valStr}` }, ...base];
  }, [form.rir, locale]);

  const restTimeOptions = useMemo(() => {
    const base = REST_OPTIONS_BY_LOCALE[locale];
    const valStr = String(form.restSec);
    if (base.some((o) => o.value === valStr)) return base;
    const unitLabel = locale === 'es' ? 'segundos' : 'seconds';
    return [...base, { value: valStr, label: `${valStr} ${unitLabel}` }].toSorted(
      (a, b) => Number(a.value) - Number(b.value)
    );
  }, [form.restSec, locale]);

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSaving(true);
      const trimmedName = form.name.trim();
      const isCatalogMatch = trimmedName === catalogName || trimmedName === rawCatalogName;
      await onSave(exItem.id, {
        custom_name: trimmedName && !isCatalogMatch ? trimmedName : '',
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
            <div className="min-w-0">
              <ModalHeading className="text-sm sm:text-base font-bold text-foreground truncate">
                {t('Editar metas del ejercicio', 'Edit exercise targets')}
              </ModalHeading>
              <p className="text-xs font-medium text-muted truncate">{form.name}</p>
            </div>
            <ModalCloseButton onClick={onClose} ariaLabel={t('Cerrar modal de edición', 'Close edit modal')} />
          </ModalHeader>

          <form onSubmit={handleFormSubmit}>
            <ModalBody className="py-4 space-y-4">
              <div className="space-y-1">
                <label htmlFor="edit-exercise-name" className="text-[11px] font-bold text-foreground block">
                  {t('Nombre del Ejercicio (para hoy)', 'Exercise Name (today only)')}
                </label>
                <input
                  id="edit-exercise-name"
                  name="exercise-name"
                  type="text"
                  value={form.name}
                  onChange={(e) => setField('name', e.target.value)}
                  placeholder={t('Ej. Press Banca Plano con Barra', 'e.g. Flat Barbell Bench Press')}
                  className="w-full h-10 rounded-xl border border-border px-3 text-xs sm:text-sm font-bold bg-background text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/50 focus-visible:border-emerald-500"
                />
                <span className="text-[11px] text-muted block">
                  {t('Solo afecta la fecha de hoy.', 'Applies to today only.')}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label htmlFor="edit-target-sets" className="text-[11px] font-bold text-foreground block">
                    {t('Series Objetivo', 'Target Sets')}
                  </label>
                  <input
                    id="edit-target-sets"
                    name="target-sets"
                    spellCheck={false}
                    type="number"
                    min="1"
                    max="10"
                    value={form.sets}
                    onChange={(e) => setField('sets', Math.max(1, Number.parseInt(e.target.value, 10) || 1))}
                    className="w-full h-10 rounded-xl border border-border px-3 text-xs font-bold bg-background text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/50 focus-visible:border-emerald-500 tabular-nums"
                  />
                </div>

                <div className="space-y-1">
                  <label htmlFor="edit-target-reps" className="text-[11px] font-bold text-foreground block">
                    {t('Rango de Repeticiones', 'Rep Range')}
                  </label>
                  <input
                    id="edit-target-reps"
                    name="target-reps"
                    spellCheck={false}
                    type="text"
                    placeholder={t('Ej. 8-10, 12, Fallo', 'e.g. 8-10, 12, AMRAP')}
                    value={form.reps}
                    onChange={(e) => setField('reps', e.target.value)}
                    className="w-full h-10 rounded-xl border border-border px-3 text-xs font-bold bg-background text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/50 focus-visible:border-emerald-500 tabular-nums"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label htmlFor="edit-target-weight" className="text-[11px] font-bold text-foreground block">
                    {t(`Peso de Referencia (${form.unit})`, `Reference Weight (${form.unit})`)}
                  </label>
                  <div className="flex items-center gap-1.5">
                    <input
                      id="edit-target-weight"
                      name="target-weight"
                      spellCheck={false}
                      type="number"
                      step="0.5"
                      min="0"
                      value={form.weight || ''}
                      onChange={(e) => setField('weight', Number.parseFloat(e.target.value) || 0)}
                      className="w-full h-10 rounded-xl border border-border px-3 text-xs font-bold bg-background text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/50 focus-visible:border-emerald-500 tabular-nums"
                      placeholder="0"
                    />
                    <WeightUnitSwitch
                      value={form.unit}
                      onChange={(unit) => setField('unit', unit)}
                      ariaLabel={t('Unidad de peso de referencia', 'Reference weight unit')}
                      compact={false}
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label htmlFor="edit-target-rir" className="text-[11px] font-bold text-foreground block">
                    {t('RIR Objetivo', 'Target RIR')}
                  </label>
                  <VenefitSelect
                    id="edit-target-rir"
                    aria-label={t('RIR Objetivo', 'Target RIR')}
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
                  <span>{t('Tiempo de Descanso entre Series', 'Rest Time Between Sets')}</span>
                </label>
                <VenefitSelect
                  id="edit-target-rest"
                  aria-label={t('Tiempo de Descanso entre Series', 'Rest Time Between Sets')}
                  value={String(form.restSec)}
                  onChange={(val) => setField('restSec', Number.parseInt(val, 10))}
                  options={restTimeOptions}
                  surfaceTone="background"
                  triggerClassName="h-10 font-semibold"
                />
              </div>

              <div className="space-y-1">
                <label htmlFor="edit-target-notes" className="text-[11px] font-bold text-foreground block">
                  {t('Indicaciones Técnicas / Notas del Entrenador', 'Technical Cues / Coach Notes')}
                </label>
                <textarea
                  id="edit-target-notes"
                  name="notes"
                  rows={2}
                  placeholder={t(
                    'Ej. Pausa de 1 s en contracción, mantener escápulas retraídas…',
                    'e.g. 1s pause at peak contraction, keep scapulae retracted…'
                  )}
                  value={form.notes}
                  onChange={(e) => setField('notes', e.target.value)}
                  className="w-full rounded-xl border border-border p-2.5 text-xs bg-background text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/50 focus-visible:border-emerald-500 resize-none"
                />
              </div>
            </ModalBody>

            <ModalFooter className="border-t border-border pt-3 flex items-center justify-end gap-2">
              <Button type="button" variant="ghost" size="sm" onPress={onClose} className="font-bold">
                {t('Cancelar', 'Cancel')}
              </Button>
              <Button type="submit" variant="primary" size="sm" isDisabled={saving} className="font-bold shadow-sm">
                {saving ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin mr-1" aria-hidden="true" />
                    <span>{t('Guardando…', 'Saving…')}</span>
                  </>
                ) : (
                  <>
                    <Save className="w-4 h-4 mr-1" aria-hidden="true" />
                    <span>{t('Guardar Metas', 'Save Targets')}</span>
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
