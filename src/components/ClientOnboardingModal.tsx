import { useMemo, useState } from 'react';
import {
  Button,
  Chip,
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
import { createAndReplicatePlan, createClient } from '../lib/api';
import { getWeekdayLabel, useT, type Locale } from '../lib/i18n';
import { showToast } from '../lib/toastStore';
import ExerciseCatalogPicker from './ExerciseCatalogPicker';
import ModalCloseButton from './ModalCloseButton';
import MuscleVolumeStrip from './MuscleVolumeStrip';
import PlanMetadataForm from './plan-builder/PlanMetadataForm';
import DayTabSelector from './plan-builder/DayTabSelector';
import DayRoutineEditor from './plan-builder/DayRoutineEditor';
import { usePlanDraft } from './plan-builder/usePlanDraft';
import type { Client } from '../types';

interface ClientOnboardingModalProps {
  isOpen: boolean;
  onClose: () => void;
  onClientCreated: (client: Client) => void;
}

interface OnboardingProfile {
  name: string;
  email: string;
  phone: string;
  goal: string;
  weight: string;
  height: string;
  notes: string;
}

const STEP_SUBTITLES: Record<Locale, Record<1 | 2 | 3, string>> = {
  es: {
    1: 'Datos personales y perfil del cliente',
    2: 'Duración del mesociclo y días de entrenamiento',
    3: 'Selección de splits y armado de ejercicios'
  },
  en: {
    1: 'Client profile and body metrics',
    2: 'Program length and weekly training days',
    3: 'Split selection and exercise programming'
  }
};

const INPUT_CLASS =
  'w-full h-10 px-3.5 rounded-xl border border-border bg-surface text-foreground font-medium text-xs sm:text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/50 focus-visible:border-emerald-500 focus:bg-background transition-colors';

function OnboardingProfileStep({
  profile,
  onChange
}: {
  profile: OnboardingProfile;
  onChange: (key: keyof OnboardingProfile, value: string) => void;
}) {
  const { t } = useT();
  return (
    <div className="space-y-4">
      <div className="space-y-1.5">
        <label htmlFor="new-client-name" className="text-xs font-bold text-foreground block">
          {t('Nombre', 'Name')} <span className="text-emerald-500">*</span>
        </label>
        <input id="new-client-name" name="name" autoComplete="name" type="text" placeholder={t('Ej. Juan Pérez', 'e.g. Jordan Blake')} value={profile.name} onChange={(e) => onChange('name', e.target.value)} className={INPUT_CLASS} />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        <div className="space-y-1.5">
          <label htmlFor="new-client-email" className="text-xs font-bold text-foreground block">{t('Correo electrónico', 'Email')}</label>
          <input id="new-client-email" name="email" autoComplete="email" spellCheck={false} type="email" placeholder={t('juan@email.com', 'jordan@email.com')} value={profile.email} onChange={(e) => onChange('email', e.target.value)} className={INPUT_CLASS} />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="new-client-phone" className="text-xs font-bold text-foreground block">{t('Teléfono', 'Phone')}</label>
          <input id="new-client-phone" name="phone" autoComplete="tel" spellCheck={false} type="tel" placeholder="+1 555 014 2890" value={profile.phone} onChange={(e) => onChange('phone', e.target.value)} className={INPUT_CLASS} />
        </div>
      </div>
      <div className="space-y-1.5">
        <label htmlFor="new-client-goal" className="text-xs font-bold text-foreground block">{t('Objetivo principal', 'Primary goal')}</label>
        <input id="new-client-goal" name="goal" type="text" placeholder={t('Ej. Hipertrofia muscular y fuerza', 'e.g. Hypertrophy and strength')} value={profile.goal} onChange={(e) => onChange('goal', e.target.value)} className={INPUT_CLASS} />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        <div className="space-y-1.5">
          <label htmlFor="new-client-weight" className="text-xs font-bold text-foreground block">{t('Peso actual (kg)', 'Current weight (kg)')}</label>
          <input id="new-client-weight" name="weight" type="number" step="0.1" placeholder="75.0" value={profile.weight} onChange={(e) => onChange('weight', e.target.value)} className={`${INPUT_CLASS} tabular-nums`} />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="new-client-height" className="text-xs font-bold text-foreground block">{t('Altura (cm)', 'Height (cm)')}</label>
          <input id="new-client-height" name="height" type="number" step="0.1" placeholder="175.0" value={profile.height} onChange={(e) => onChange('height', e.target.value)} className={`${INPUT_CLASS} tabular-nums`} />
        </div>
      </div>
      <div className="space-y-1.5">
        <label htmlFor="new-client-notes" className="text-xs font-bold text-foreground block">{t('Notas / Observaciones', 'Notes / Considerations')}</label>
        <input id="new-client-notes" name="notes" type="text" placeholder={t('Ej. Lesiones previas, disponibilidad…', 'e.g. Prior injuries, availability…')} value={profile.notes} onChange={(e) => onChange('notes', e.target.value)} className={INPUT_CLASS} />
      </div>
    </div>
  );
}

function OnboardingDayTabs({
  draft
}: {
  draft: ReturnType<typeof usePlanDraft>;
}) {
  const { locale, t } = useT();
  return (
    <div className="space-y-1.5">
      <span className="text-xs font-bold text-foreground block">
        {t('Selecciona el día para configurar su rutina:', 'Select a day to configure its workout:')}
      </span>
      <div role="tablist" aria-label={t('Días para configurar rutina', 'Days to configure workout')} className="flex flex-wrap items-center gap-1.5 p-1.5 rounded-2xl border border-border bg-surface-secondary/50 max-w-fit">
        {draft.selectedDaysOfWeek.map((dayId) => {
          const dayLabel = getWeekdayLabel(dayId, locale) || `${t('Día', 'Day')} ${dayId}`;
          const isActive = draft.activeDayTab === dayId;
          const count = draft.dayRoutinesConfig[dayId]?.exercises.length ?? 0;
          return (
            <button
              key={dayId}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => draft.setActiveDayTab(dayId)}
              className={`shrink-0 text-xs h-8 px-3 rounded-xl transition-colors cursor-pointer flex items-center gap-1.5 ${
                isActive ? 'bg-emerald-500 text-slate-950 font-bold' : 'bg-surface border border-border text-muted hover:text-foreground hover:border-emerald-500/30 font-semibold'
              }`}
            >
              <span>{dayLabel}</span>
              <span
                className={`text-[10px] font-bold px-1.5 py-0.5 rounded tabular-nums leading-none ${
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
  );
}

function OnboardingHeader({
  isPickingExercises,
  activeDayLabel,
  step,
  onBackFromPicker,
  onDismiss
}: {
  isPickingExercises: boolean;
  activeDayLabel: string;
  step: 1 | 2 | 3;
  onBackFromPicker: () => void;
  onDismiss: () => void;
}) {
  const { locale, t } = useT();
  const closeAriaLabel = isPickingExercises
    ? t('Volver al editor del día', 'Back to day editor')
    : t('Cerrar ventana de nuevo cliente', 'Close new client dialog');

  return (
    <ModalHeader className="flex items-center justify-between border-b border-border pb-3.5 gap-2">
      {isPickingExercises ? (
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={onBackFromPicker}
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
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <ModalHeading className="text-sm sm:text-base font-bold text-foreground tracking-tight">
              {t('Nuevo cliente y plan', 'New client and program')}
            </ModalHeading>
            <Chip size="sm" variant="soft" className="font-semibold text-[11px] text-emerald-500 border border-emerald-500/30 h-5 px-1.5">
              {t('Paso', 'Step')} {step}/3
            </Chip>
          </div>
          <p className="text-xs font-medium text-muted truncate">{STEP_SUBTITLES[locale][step]}</p>
        </div>
      )}
      <ModalCloseButton onClick={onDismiss} ariaLabel={closeAriaLabel} />
    </ModalHeader>
  );
}

function OnboardingFooter({
  step,
  saving,
  onBack,
  onClose,
  onNext,
  onSubmit
}: {
  step: 1 | 2 | 3;
  saving: boolean;
  onBack: () => void;
  onClose: () => void;
  onNext: () => void;
  onSubmit: () => void;
}) {
  const { t } = useT();
  return (
    <ModalFooter className="border-t border-border pt-3.5 flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-between gap-2.5">
      <div className="flex items-center gap-2 w-full sm:w-auto">
        {step > 1 && (
          <Button variant="ghost" size="sm" onPress={onBack} className="font-semibold flex-1 sm:flex-initial">
            <ArrowLeft className="w-4 h-4 mr-1" aria-hidden="true" />
            <span>{t('Atrás', 'Back')}</span>
          </Button>
        )}
        <Button variant="ghost" size="sm" onPress={onClose} className="font-semibold flex-1 sm:flex-initial">
          {t('Cancelar', 'Cancel')}
        </Button>
      </div>
      <div className="flex items-center gap-2 w-full sm:w-auto">
        {step < 3 ? (
          <Button variant="primary" size="sm" onPress={onNext} className="font-bold w-full sm:w-auto">
            <span>{t('Siguiente', 'Next')}</span>
          </Button>
        ) : (
          <Button variant="primary" size="sm" isDisabled={saving} onPress={onSubmit} className="font-bold w-full sm:w-auto min-w-0">
            {saving ? (
              <>
                <RefreshCw className="w-4 h-4 animate-spin shrink-0 mr-1" aria-hidden="true" />
                <span className="truncate">{t('Creando cliente y plan…', 'Creating client and plan…')}</span>
              </>
            ) : (
              <>
                <CheckCircle2 className="w-4 h-4 shrink-0 mr-1" aria-hidden="true" />
                <span className="truncate">{t('Crear cliente y plan', 'Create client and plan')}</span>
              </>
            )}
          </Button>
        )}
      </div>
    </ModalFooter>
  );
}

function validateOnboardingStep(
  step: 1 | 2 | 3,
  profileName: string,
  planName: string,
  daysCount: number,
  locale: Locale
): { message: string; focusId?: string } | null {
  if (step === 1 && !profileName.trim()) {
    return {
      message: locale === 'es' ? 'Ingresa el nombre del cliente' : 'Enter the client name',
      focusId: 'new-client-name'
    };
  }
  if (step === 2 && !planName.trim()) {
    return {
      message: locale === 'es' ? 'Ingresa el nombre del mesociclo' : 'Enter a program name',
      focusId: 'onboarding-name-input'
    };
  }
  if (step === 2 && daysCount === 0) {
    return {
      message: locale === 'es' ? 'Selecciona al menos un día de entrenamiento' : 'Select at least one training day'
    };
  }
  return null;
}

export default function ClientOnboardingModal({ isOpen, onClose, onClientCreated }: ClientOnboardingModalProps) {
  const { locale, t } = useT();
  const defaultTitle = t('Plan de Entrenamiento', 'Training Program');
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [profile, setProfile] = useState<OnboardingProfile>({ name: '', email: '', phone: '', goal: '', weight: '', height: '', notes: '' });
  const draft = usePlanDraft(defaultTitle);
  const [isPickingExercises, setIsPickingExercises] = useState(false);
  const [stepError, setStepError] = useState<string | null>(null);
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

  const setField = (key: keyof OnboardingProfile, value: string) => {
    setProfile((prev) => ({ ...prev, [key]: value }));
    if (key === 'name' && stepError) setStepError(null);
  };
  const activeDayLabel = getWeekdayLabel(draft.activeDayTab, locale, true) || `${t('Día', 'Day')} ${draft.activeDayTab}`;

  const handleDismiss = () => {
    if (isPickingExercises) {
      setIsPickingExercises(false);
      return;
    }
    onClose();
  };

  const handleNext = () => {
    const err = validateOnboardingStep(step, profile.name, draft.planName, draft.selectedDaysOfWeek.length, locale);
    if (err) {
      setStepError(err.message);
      if (err.focusId) document.getElementById(err.focusId)?.focus();
      return;
    }
    setStepError(null);
    if (step === 1) {
      const firstName = profile.name.trim().split(/\s+/)[0] || t('Cliente', 'Client');
      if (!draft.planName || draft.planName === defaultTitle) {
        draft.setPlanName(locale === 'es' ? `Plan de ${firstName}` : `${firstName}'s Plan`);
      }
      setStep(2);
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
      showToast(
        t(
          `Cliente "${newClient.name}" y mesociclo creados exitosamente`,
          `Client "${newClient.name}" and training block created`
        ),
        'success'
      );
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
    <ModalBackdrop isOpen={isOpen} onOpenChange={(open) => !open && handleDismiss()}>
      <ModalContainer size="lg" placement="center" className="p-2 sm:p-4">
        <ModalDialog className="w-full max-w-2xl mx-auto overflow-hidden border border-border bg-surface rounded-xl">
          <OnboardingHeader
            isPickingExercises={isPickingExercises}
            activeDayLabel={activeDayLabel}
            step={step}
            onBackFromPicker={() => setIsPickingExercises(false)}
            onDismiss={handleDismiss}
          />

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
                {stepError && (
                  <p role="alert" className="text-xs font-medium text-rose-500 rounded-lg border border-rose-500/35 bg-rose-500/[0.06] px-3 py-2">
                    {stepError}
                  </p>
                )}
                {step === 1 && <OnboardingProfileStep profile={profile} onChange={setField} />}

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
                    <OnboardingDayTabs draft={draft} />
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
                  </div>
                )}
              </ModalBody>

              <OnboardingFooter
                step={step}
                saving={saving}
                onBack={() => {
                  setStepError(null);
                  setStep((s) => (s === 3 ? 2 : 1));
                }}
                onClose={onClose}
                onNext={handleNext}
                onSubmit={handleSubmit}
              />
            </>
          )}
        </ModalDialog>
      </ModalContainer>
    </ModalBackdrop>
  );
}
