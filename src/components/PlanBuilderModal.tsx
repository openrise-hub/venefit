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
import { ArrowLeft, CheckCircle2, RefreshCw } from 'lucide-react';
import { computeWeeklyMuscleVolume } from '../../shared/analytics';
import ExerciseCatalogPicker from './ExerciseCatalogPicker';
import ModalCloseButton from './ModalCloseButton';
import MuscleVolumeStrip from './MuscleVolumeStrip';
import PlanMetadataForm from './plan-builder/PlanMetadataForm';
import DayTabSelector from './plan-builder/DayTabSelector';
import DayRoutineEditor from './plan-builder/DayRoutineEditor';
import TemplateBar from './plan-builder/TemplateBar';
import { usePlanDraft } from './plan-builder/usePlanDraft';
import { createAndReplicatePlan } from '../lib/api';
import { getWeekdayLabel, useT } from '../lib/i18n';
import { showToast } from '../lib/toastStore';
import type { Client, ClientPlan, ProgramBlueprint } from '../types';

interface PlanBuilderModalProps {
  isOpen: boolean;
  onClose: () => void;
  clientId: string;
  client?: Client | null;
  existingPlans?: ClientPlan[];
  initialBlueprint?: ProgramBlueprint;
  onPlanCreated: () => void;
}

const EMPTY_PLANS: ClientPlan[] = [];

function resolveDefaultPlanName(
  client: Client | null | undefined,
  existingPlans: ClientPlan[],
  locale: 'es' | 'en'
): string {
  const firstName = client?.name.trim().split(/\s+/)[0] || (locale === 'es' ? 'Cliente' : 'Client');
  const base = locale === 'es' ? `Plan de ${firstName}` : `${firstName}'s Plan`;
  const existing = new Set(existingPlans.map((p) => p.name.trim().toLowerCase()));
  if (!existing.has(base.toLowerCase())) return base;
  let counter = 2;
  while (existing.has(`${base} ${counter}`.toLowerCase())) counter++;
  return `${base} ${counter}`;
}

export default function PlanBuilderModal({
  isOpen,
  onClose,
  clientId,
  client,
  existingPlans = EMPTY_PLANS,
  initialBlueprint,
  onPlanCreated
}: PlanBuilderModalProps) {
  const { locale, t } = useT();
  const defaultPlanName = useMemo(
    () => resolveDefaultPlanName(client, existingPlans, locale),
    [client, existingPlans, locale]
  );

  const draft = usePlanDraft(defaultPlanName, initialBlueprint);
  const [isPickingExercises, setIsPickingExercises] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const plannedVolume = useMemo(() => {
    const items = draft.selectedDaysOfWeek.flatMap((dayId) =>
      (draft.dayRoutinesConfig[dayId]?.exercises ?? []).map((ex) => ({
        primaryMuscle: ex.primary_muscle,
        plannedSets: ex.target_sets || 3,
        completedSets: 0
      }))
    );
    return computeWeeklyMuscleVolume(items);
  }, [draft.selectedDaysOfWeek, draft.dayRoutinesConfig]);

  const hasAnyDraftExercise = plannedVolume.length > 0;

  const activeDayLabel = getWeekdayLabel(draft.activeDayTab, locale, true) || `${t('Día', 'Day')} ${draft.activeDayTab}`;

  const handleDismiss = () => {
    if (isPickingExercises) {
      setIsPickingExercises(false);
      return;
    }
    onClose();
  };

  const handleSave = async () => {
    if (!draft.planName.trim()) {
      setFormError(t('Ingresa un nombre para el plan', 'Enter a plan name'));
      document.getElementById('plan-name-input')?.focus();
      return;
    }
    if (draft.selectedDaysOfWeek.length === 0) {
      setFormError(t('Selecciona al menos un día a entrenar', 'Select at least one training day'));
      return;
    }
    setFormError(null);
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
    <ModalBackdrop isOpen={isOpen} onOpenChange={(open) => !open && handleDismiss()}>
      <ModalContainer size="lg" placement="center" className="p-2 sm:p-4">
        <ModalDialog className="w-full max-w-2xl mx-auto overflow-hidden border border-border bg-surface rounded-xl">
          <ModalHeader className="flex items-center justify-between border-b border-border pb-3.5 gap-2">
            {isPickingExercises ? (
              <div className="flex items-center gap-2 min-w-0">
                <button
                  type="button"
                  onClick={() => setIsPickingExercises(false)}
                  className="inline-flex items-center gap-1 h-8 px-2 -ml-1 rounded-lg text-xs font-semibold text-muted hover:text-foreground hover:bg-surface-secondary transition-colors cursor-pointer shrink-0"
                >
                  <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t(`Volver a ${activeDayLabel}`, `Back to ${activeDayLabel}`)}</span>
                </button>
                <ModalHeading className="text-sm sm:text-base font-bold text-foreground truncate">
                  {t('Agregar ejercicios', 'Add exercises')}
                </ModalHeading>
              </div>
            ) : (
              <ModalHeading className="text-sm sm:text-base font-bold text-foreground min-w-0 truncate">
                {t('Creador de planes', 'Program builder')}
              </ModalHeading>
            )}
            <ModalCloseButton
              onClick={handleDismiss}
              ariaLabel={
                isPickingExercises
                  ? t('Volver al editor del día', 'Back to day editor')
                  : t('Cerrar creador de planes', 'Close program builder')
              }
            />
          </ModalHeader>

          {isPickingExercises ? (
            <ExerciseCatalogPicker
              cancelLabel={t(`Volver a ${activeDayLabel}`, `Back to ${activeDayLabel}`)}
              onCancel={() => setIsPickingExercises(false)}
              onConfirm={(selected) => {
                draft.addExercises(selected);
                setIsPickingExercises(false);
              }}
            />
          ) : (
            <>
              <ModalBody className="py-4 sm:py-5 space-y-4 max-h-[70vh] overflow-y-auto">
                {formError && (
                  <p role="alert" className="text-xs font-medium text-rose-500 rounded-lg border border-rose-500/35 bg-rose-500/[0.06] px-3 py-2">
                    {formError}
                  </p>
                )}

                <TemplateBar
                  hasExercises={hasAnyDraftExercise}
                  onBuildBlueprint={draft.toBlueprint}
                  onLoadTemplate={(tpl) => {
                    draft.applyBlueprint(tpl);
                    showToast(t(`Plantilla "${tpl.name}" cargada`, `Loaded template "${tpl.name}"`), 'info');
                  }}
                  onBumpWeight={() => {
                    draft.bumpDraftProgression({ weightDeltaKg: 2.5 });
                    showToast(t('+2.5 kg aplicado a ejercicios con peso', '+2.5 kg applied to loaded exercises'), 'info');
                  }}
                  onBumpSets={() => {
                    draft.bumpDraftProgression({ setDelta: 1 });
                    showToast(t('+1 serie aplicada a todos los ejercicios', '+1 set applied to all exercises'), 'info');
                  }}
                />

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
                  <>
                    <DayRoutineEditor
                      activeDayTab={draft.activeDayTab}
                      activeConfig={draft.activeConfig}
                      onRoutineNameChange={draft.setRoutineName}
                      onOpenExerciseSelector={() => setIsPickingExercises(true)}
                      onUpdateExerciseParam={draft.updateExerciseParam}
                      onRemoveExercise={draft.removeExercise}
                      onMoveExercise={draft.moveExercise}
                      onDragStart={draft.handleDragStart}
                      onDrop={draft.handleDrop}
                    />
                    <MuscleVolumeStrip items={plannedVolume} mode="planned" />
                  </>
                )}
              </ModalBody>

              <ModalFooter className="border-t border-border pt-3.5 flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2.5">
                <Button variant="ghost" size="sm" onPress={onClose} className="font-semibold w-full sm:w-auto">
                  {t('Cancelar', 'Cancel')}
                </Button>
                <Button variant="primary" size="sm" isDisabled={saving} onPress={handleSave} className="font-bold w-full sm:w-auto min-w-0">
                  {saving ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
                      <span className="truncate">{t('Guardando…', 'Saving…')}</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span className="truncate">{t('Guardar plan', 'Save plan')}</span>
                    </>
                  )}
                </Button>
              </ModalFooter>
            </>
          )}
        </ModalDialog>
      </ModalContainer>
    </ModalBackdrop>
  );
}
