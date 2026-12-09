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
import { Calendar, CheckCircle2, RefreshCw } from 'lucide-react';
import ExerciseSelectorModal from './ExerciseSelectorModal';
import PlanMetadataForm from './plan-builder/PlanMetadataForm';
import DayTabSelector from './plan-builder/DayTabSelector';
import DayRoutineEditor from './plan-builder/DayRoutineEditor';
import { usePlanDraft } from './plan-builder/usePlanDraft';
import { createAndReplicatePlan } from '../lib/api';
import { useT } from '../lib/i18n';
import { showToast } from '../lib/toastStore';
import type { Client, ClientPlan } from '../types';

interface PlanBuilderModalProps {
  isOpen: boolean;
  onClose: () => void;
  clientId: string;
  client?: Client | null;
  existingPlans?: ClientPlan[];
  onPlanCreated: () => void;
}

const EMPTY_PLANS: ClientPlan[] = [];

export default function PlanBuilderModal({
  isOpen,
  onClose,
  clientId,
  client,
  existingPlans = EMPTY_PLANS,
  onPlanCreated
}: PlanBuilderModalProps) {
  const { locale, t } = useT();
  const defaultPlanName = useMemo(() => {
    const firstName = client?.name.trim().split(/\s+/)[0] || (locale === 'es' ? 'Cliente' : 'Client');
    const base = locale === 'es' ? `Plan de ${firstName}` : `${firstName}'s Plan`;
    const existing = new Set(existingPlans.map((p) => p.name.trim().toLowerCase()));
    if (!existing.has(base.toLowerCase())) return base;
    let counter = 2;
    while (existing.has(`${base} ${counter}`.toLowerCase())) counter++;
    return `${base} ${counter}`;
  }, [client, existingPlans, locale]);

  const draft = usePlanDraft(defaultPlanName);
  const [isExerciseSelectorOpen, setIsExerciseSelectorOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    if (!draft.planName.trim()) {
      showToast(t('Ingresa un nombre para el plan', 'Enter a plan name'), 'info');
      return;
    }
    if (draft.selectedDaysOfWeek.length === 0) {
      showToast(t('Selecciona al menos un día a entrenar', 'Select at least one training day'), 'info');
      return;
    }
    try {
      setSaving(true);
      await createAndReplicatePlan({
        clientId,
        planName: draft.planName.trim(),
        startDateStr: draft.startDateStr,
        endDateStr: draft.endDateStr,
        selectedDaysOfWeek: draft.selectedDaysOfWeek,
        dayRoutinesConfig: draft.dayRoutinesConfig
      });
      onPlanCreated();
      onClose();
    } catch (e) {
      console.error('[PlanBuilderModal] Error saving plan:', e);
    } finally {
      setSaving(false);
    }
  };

  if (!isOpen) return null;

  return (
    <>
      <ModalBackdrop isOpen={isOpen} onOpenChange={(open) => !open && onClose()}>
      <ModalContainer size="lg" placement="center" className="p-2 sm:p-4">
        <ModalDialog className="w-full max-w-2xl mx-auto overflow-hidden border border-border bg-surface rounded-xl">
          <ModalHeader className="flex items-start sm:items-center justify-between border-b border-border pb-3.5 gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shrink-0">
                <Calendar className="w-5 h-5" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <ModalHeading className="text-sm sm:text-base font-extrabold text-foreground">
                  {t('Creador de Planes', 'Program Builder')}
                </ModalHeading>
                <p className="text-[11px] sm:text-xs font-medium text-muted truncate">
                  {t('Diseña rutinas y replícalas en el rango de fechas', 'Build workouts and replicate them across your date range')}
                </p>
              </div>
            </div>
            <ModalCloseTrigger onClick={onClose} aria-label={t('Cerrar creador de planes', 'Close program builder')} />
          </ModalHeader>

          <ModalBody className="py-4 sm:py-5 space-y-4 max-h-[70vh] overflow-y-auto">
            <PlanMetadataForm
              planName={draft.planName}
              onPlanNameChange={draft.setPlanName}
              startDateStr={draft.startDateStr}
              onStartDateChange={draft.setStartDateStr}
              endDateStr={draft.endDateStr}
              onEndDateChange={draft.setEndDateStr}
            />

            <DayTabSelector
              selectedDaysOfWeek={draft.selectedDaysOfWeek}
              activeDayTab={draft.activeDayTab}
              exerciseCounts={Object.fromEntries(
                draft.selectedDaysOfWeek.map((d) => [d, draft.dayRoutinesConfig[d]?.exercises.length ?? 0])
              )}
              onToggleDay={draft.toggleDay}
              onSelectActiveTab={draft.setActiveDayTab}
            />

            {draft.selectedDaysOfWeek.length > 0 && (
              <DayRoutineEditor
                activeDayTab={draft.activeDayTab}
                activeConfig={draft.activeConfig}
                onRoutineNameChange={draft.setRoutineName}
                onOpenExerciseSelector={() => setIsExerciseSelectorOpen(true)}
                onUpdateExerciseParam={draft.updateExerciseParam}
                onRemoveExercise={draft.removeExercise}
                onMoveExercise={draft.moveExercise}
                onDragStart={draft.handleDragStart}
                onDrop={draft.handleDrop}
              />
            )}
          </ModalBody>

          <ModalFooter className="border-t border-border pt-3.5 flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2.5">
            <Button variant="ghost" size="sm" onPress={onClose} className="font-bold w-full sm:w-auto">
              {t('Cancelar', 'Cancel')}
            </Button>
            <Button variant="primary" size="sm" isDisabled={saving} onPress={handleSave} className="font-bold w-full sm:w-auto min-w-0 shadow-sm">
              {saving ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
                  <span className="truncate">{t('Guardando…', 'Saving…')}</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span className="truncate">{t('Guardar y Replicar Plan', 'Save & Replicate Plan')}</span>
                </>
              )}
            </Button>
          </ModalFooter>
          </ModalDialog>
        </ModalContainer>
      </ModalBackdrop>

      {isExerciseSelectorOpen && (
        <ExerciseSelectorModal
          isOpen={isExerciseSelectorOpen}
          onClose={() => setIsExerciseSelectorOpen(false)}
          onAddExercises={draft.addExercises}
        />
      )}
    </>
  );
}
