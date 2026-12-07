import { useState } from 'react';
import {
  Button,
  Chip,
  ModalBackdrop,
  ModalBody,
  ModalCloseTrigger,
  ModalContainer,
  ModalDialog,
  ModalFooter,
  ModalHeader,
  ModalHeading
} from '@heroui/react';
import { ArrowLeft, ArrowRight, CheckCircle2, RefreshCw, UserPlus } from 'lucide-react';
import { createAndReplicatePlan, createClient } from '../lib/api';
import { showToast } from '../lib/toastStore';
import PlanMetadataForm from './plan-builder/PlanMetadataForm';
import DayTabSelector, { DAYS_OF_WEEK } from './plan-builder/DayTabSelector';
import DayRoutineEditor from './plan-builder/DayRoutineEditor';
import { usePlanDraft } from './plan-builder/usePlanDraft';
import ExerciseSelectorModal from './ExerciseSelectorModal';
import type { Client } from '../types';

interface ClientOnboardingModalProps {
  isOpen: boolean;
  onClose: () => void;
  onClientCreated: (client: Client) => void;
}

const STEP_SUBTITLES: Record<1 | 2 | 3, string> = {
  1: 'Datos personales y perfil del cliente',
  2: 'Duración del mesociclo y días de entrenamiento',
  3: 'Selección de splits y armado de ejercicios'
};

const INPUT_CLASS =
  'w-full h-10 px-3.5 rounded-xl border border-border bg-surface text-foreground font-medium text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-emerald-400 focus:bg-background transition-colors shadow-2xs';

export default function ClientOnboardingModal({ isOpen, onClose, onClientCreated }: ClientOnboardingModalProps) {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [profile, setProfile] = useState({ name: '', email: '', phone: '', goal: '', weight: '', height: '', notes: '' });
  const draft = usePlanDraft('Plan de Entrenamiento');
  const [isExerciseSelectorOpen, setIsExerciseSelectorOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const setField = (key: keyof typeof profile, value: string) => setProfile((prev) => ({ ...prev, [key]: value }));

  const handleNext = () => {
    if (step === 1) {
      if (!profile.name.trim()) {
        showToast('Ingresa el nombre del cliente', 'info');
        return;
      }
      const firstName = profile.name.trim().split(/\s+/)[0] || 'Cliente';
      if (!draft.planName || draft.planName === 'Plan de Entrenamiento') {
        draft.setPlanName(`Plan de ${firstName}`);
      }
      setStep(2);
      return;
    }
    if (!draft.planName.trim()) {
      showToast('Ingresa el nombre del mesociclo', 'info');
      return;
    }
    if (draft.selectedDaysOfWeek.length === 0) {
      showToast('Selecciona al menos un día de entrenamiento', 'info');
      return;
    }
    setStep(3);
  };

  const handleSubmit = async () => {
    try {
      setSaving(true);
      const newClient = await createClient({
        name: profile.name.trim(),
        email: profile.email.trim(),
        phone: profile.phone.trim(),
        goal: profile.goal.trim(),
        current_weight: parseFloat(profile.weight || '0') || 0,
        height: parseFloat(profile.height || '0') || 0,
        notes: profile.notes.trim()
      });
      await createAndReplicatePlan({
        clientId: newClient.id,
        planName: draft.planName.trim(),
        startDateStr: draft.startDateStr,
        endDateStr: draft.endDateStr,
        selectedDaysOfWeek: draft.selectedDaysOfWeek,
        dayRoutinesConfig: draft.dayRoutinesConfig
      });
      showToast(`Cliente "${newClient.name}" y mesociclo creados exitosamente`, 'success');
      onClientCreated(newClient);
      onClose();
    } catch (err) {
      console.error('[ClientOnboardingModal] Submit failed:', err);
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
                <div className="w-9 h-9 rounded-xl border border-emerald-500/30 bg-emerald-500/10 flex items-center justify-center shrink-0 text-emerald-400">
                  <UserPlus className="w-5 h-5 shrink-0" aria-hidden="true" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <ModalHeading className="text-sm sm:text-base font-extrabold text-foreground tracking-tight">
                      Nuevo Cliente y Mesociclo
                    </ModalHeading>
                    <Chip size="sm" variant="soft" className="font-bold text-[10px] text-emerald-400 border border-emerald-500/30 h-5 px-1.5">
                      Paso {step}/3
                    </Chip>
                  </div>
                  <p className="text-[11px] sm:text-xs font-medium text-muted truncate">{STEP_SUBTITLES[step]}</p>
                </div>
              </div>
              <ModalCloseTrigger onClick={onClose} aria-label="Cerrar ventana de nuevo cliente" />
            </ModalHeader>

            <ModalBody className="py-4 sm:py-5 space-y-4 max-h-[70vh] overflow-y-auto">
              {step === 1 && (
                <div className="space-y-4">
                  <div className="space-y-1.5">
                    <label htmlFor="new-client-name" className="text-xs font-bold text-foreground block">
                      Nombre <span className="text-emerald-500">*</span>
                    </label>
                    <input id="new-client-name" type="text" placeholder="Ej. Juan Pérez" value={profile.name} onChange={(e) => setField('name', e.target.value)} className={INPUT_CLASS} />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div className="space-y-1.5">
                      <label htmlFor="new-client-email" className="text-xs font-bold text-foreground block">Correo Electrónico</label>
                      <input id="new-client-email" type="email" placeholder="juan@email.com" value={profile.email} onChange={(e) => setField('email', e.target.value)} className={INPUT_CLASS} />
                    </div>
                    <div className="space-y-1.5">
                      <label htmlFor="new-client-phone" className="text-xs font-bold text-foreground block">Teléfono</label>
                      <input id="new-client-phone" type="tel" placeholder="+56 9 1234 5678" value={profile.phone} onChange={(e) => setField('phone', e.target.value)} className={INPUT_CLASS} />
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <label htmlFor="new-client-goal" className="text-xs font-bold text-foreground block">Objetivo Principal</label>
                    <input id="new-client-goal" type="text" placeholder="Ej. Hipertrofia Muscular y Fuerza" value={profile.goal} onChange={(e) => setField('goal', e.target.value)} className={INPUT_CLASS} />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div className="space-y-1.5">
                      <label htmlFor="new-client-weight" className="text-xs font-bold text-foreground block">Peso Actual (kg)</label>
                      <input id="new-client-weight" type="number" step="0.1" placeholder="75.0" value={profile.weight} onChange={(e) => setField('weight', e.target.value)} className={`${INPUT_CLASS} tabular-nums`} />
                    </div>
                    <div className="space-y-1.5">
                      <label htmlFor="new-client-height" className="text-xs font-bold text-foreground block">Altura (cm)</label>
                      <input id="new-client-height" type="number" step="0.1" placeholder="175.0" value={profile.height} onChange={(e) => setField('height', e.target.value)} className={`${INPUT_CLASS} tabular-nums`} />
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <label htmlFor="new-client-notes" className="text-xs font-bold text-foreground block">Notas / Observaciones</label>
                    <input id="new-client-notes" type="text" placeholder="Ej. Lesiones previas, disponibilidad…" value={profile.notes} onChange={(e) => setField('notes', e.target.value)} className={INPUT_CLASS} />
                  </div>
                </div>
              )}

              {step === 2 && (
                <div className="space-y-4">
                  <PlanMetadataForm
                    embedded
                    idPrefix="onboarding"
                    planName={draft.planName}
                    onPlanNameChange={draft.setPlanName}
                    startDateStr={draft.startDateStr}
                    onStartDateChange={draft.setStartDateStr}
                    endDateStr={draft.endDateStr}
                    onEndDateChange={draft.setEndDateStr}
                  />
                  <DayTabSelector selectedDaysOfWeek={draft.selectedDaysOfWeek} onToggleDay={draft.toggleDay} hideActiveTabs />
                </div>
              )}

              {step === 3 && (
                <div className="space-y-4">
                  <div className="space-y-1.5">
                    <span className="text-xs font-bold text-foreground block">Selecciona el día para configurar su rutina:</span>
                    <div role="tablist" aria-label="Días para configurar rutina" className="flex flex-wrap items-center gap-1.5 p-1.5 rounded-2xl border border-border bg-surface-secondary/50 max-w-fit">
                      {draft.selectedDaysOfWeek.map((dayId) => {
                        const dayObj = DAYS_OF_WEEK.find((d) => d.id === dayId);
                        const isActive = draft.activeDayTab === dayId;
                        const count = draft.dayRoutinesConfig[dayId]?.exercises.length ?? 0;
                        return (
                          <button
                            key={dayId}
                            type="button"
                            role="tab"
                            aria-selected={isActive}
                            onClick={() => draft.setActiveDayTab(dayId)}
                            className={`shrink-0 font-bold text-xs h-8 px-3 rounded-xl transition-all cursor-pointer flex items-center gap-1.5 ${
                              isActive ? 'bg-emerald-500 text-slate-950 font-black shadow-xs' : 'bg-surface border border-border text-muted hover:text-foreground hover:border-emerald-500/30'
                            }`}
                          >
                            <span>{dayObj ? dayObj.name : `Día ${dayId}`}</span>
                            <span
                              className={`text-[10px] font-black px-1.5 py-0.5 rounded tabular-nums leading-none ${
                                isActive ? 'bg-slate-950/15 text-slate-950' : 'bg-surface-secondary text-muted'
                              }`}
                            >
                              {count}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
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
                </div>
              )}
            </ModalBody>

            <ModalFooter className="border-t border-border pt-3.5 flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-between gap-2.5">
              <div className="flex items-center gap-2 w-full sm:w-auto">
                {step > 1 && (
                  <Button variant="ghost" size="sm" onPress={() => setStep((s) => (s === 3 ? 2 : 1))} className="font-bold flex-1 sm:flex-initial">
                    <ArrowLeft className="w-4 h-4 mr-1" aria-hidden="true" />
                    <span>Atrás</span>
                  </Button>
                )}
                <Button variant="ghost" size="sm" onPress={onClose} className="font-bold flex-1 sm:flex-initial">Cancelar</Button>
              </div>
              <div className="flex items-center gap-2 w-full sm:w-auto">
                {step < 3 ? (
                  <Button variant="primary" size="sm" onPress={handleNext} className="font-bold w-full sm:w-auto shadow-sm">
                    <span>Siguiente</span>
                    <ArrowRight className="w-4 h-4 ml-1" aria-hidden="true" />
                  </Button>
                ) : (
                  <Button variant="primary" size="sm" isDisabled={saving} onPress={handleSubmit} className="font-bold w-full sm:w-auto min-w-0 shadow-sm">
                    {saving ? (
                      <>
                        <RefreshCw className="w-4 h-4 animate-spin shrink-0 mr-1" aria-hidden="true" />
                        <span className="truncate">Creando Cliente y Mesociclo…</span>
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="w-4 h-4 shrink-0 mr-1" aria-hidden="true" />
                        <span className="truncate">Crear Cliente y Mesociclo</span>
                      </>
                    )}
                  </Button>
                )}
              </div>
            </ModalFooter>
          </ModalDialog>
        </ModalContainer>
      </ModalBackdrop>

      {isExerciseSelectorOpen && (
        <ExerciseSelectorModal
          isOpen={isExerciseSelectorOpen}
          onClose={() => setIsExerciseSelectorOpen(false)}
          onAddExercises={(selected) => {
            draft.addExercises(selected);
            setIsExerciseSelectorOpen(false);
          }}
        />
      )}
    </>
  );
}
