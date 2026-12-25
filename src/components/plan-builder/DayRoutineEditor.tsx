import type React from 'react';
import { memo, useMemo } from 'react';
import { Plus } from 'lucide-react';
import { useT, type Locale } from '../../lib/i18n';
import type { DayRoutineConfig, PlanExerciseDraft } from '../../types';
import VenefitSelect, { type VenefitSelectOption } from '../VenefitSelect';
import ExerciseParamRow from './ExerciseParamRow';

const ROUTINE_SPLIT_OPTIONS_BY_LOCALE: Record<Locale, readonly string[]> = {
  es: [
    'Empuje (Pecho, Hombro, Tríceps)',
    'Tracción (Espalda, Bíceps)',
    'Pierna (Cuádriceps, Isquios, Glúteos)',
    'Torso (Pecho, Espalda, Hombro)',
    'Pierna y Core',
    'Full Body (Cuerpo Completo)',
    'Tren Superior',
    'Tren Inferior',
    'Pecho y Bíceps',
    'Espalda y Tríceps',
    'Hombro y Brazo',
    'Glúteo y Femoral',
    'Cardio y Core',
    'Personalizada'
  ],
  en: [
    'Push (Chest, Shoulders, Triceps)',
    'Pull (Back, Biceps)',
    'Legs (Quads, Hamstrings, Glutes)',
    'Upper Torso (Chest, Back, Shoulders)',
    'Legs & Core',
    'Full Body',
    'Upper Body',
    'Lower Body',
    'Chest & Biceps',
    'Back & Triceps',
    'Shoulders & Arms',
    'Glutes & Hamstrings',
    'Conditioning & Core',
    'Custom'
  ]
};

interface DayRoutineEditorProps {
  activeDayTab: number;
  activeConfig: DayRoutineConfig;
  onRoutineNameChange: (dayId: number, name: string) => void;
  onOpenExerciseSelector: () => void;
  onUpdateExerciseParam: <K extends keyof PlanExerciseDraft>(
    dayId: number,
    index: number,
    key: K,
    val: PlanExerciseDraft[K]
  ) => void;
  onRemoveExercise: (dayId: number, index: number) => void;
  onMoveExercise: (dayId: number, from: number, to: number) => void;
  onDragStart: (e: React.DragEvent, index: number) => void;
  onDrop: (e: React.DragEvent, toIndex: number) => void;
}

function DayRoutineEditor({
  activeDayTab,
  activeConfig,
  onRoutineNameChange,
  onOpenExerciseSelector,
  onUpdateExerciseParam,
  onRemoveExercise,
  onMoveExercise,
  onDragStart,
  onDrop
}: DayRoutineEditorProps) {
  const { locale, t } = useT();
  const optionsList = ROUTINE_SPLIT_OPTIONS_BY_LOCALE[locale];
  const customSentinel = locale === 'es' ? 'Personalizada' : 'Custom';
  const { exercises } = activeConfig;
  const currentRoutineName = activeConfig.routineName ?? optionsList[0] ?? '';
  const isStandardPreset = optionsList.includes(currentRoutineName) && currentRoutineName !== customSentinel;
  const selectValue = isStandardPreset ? currentRoutineName : customSentinel;

  const splitOptions = useMemo<VenefitSelectOption[]>(
    () => optionsList.map((opt) => ({ value: opt, label: opt })),
    [optionsList]
  );

  return (
    <div className="p-3.5 sm:p-4 rounded-xl border border-border bg-surface-secondary/20 space-y-3.5">
      <div className="space-y-2">
        <label htmlFor="routine-split-select" className="text-xs font-bold text-foreground block">
          {t('Tipo de Rutina / Split del Día', 'Workout Split / Day Focus')}
        </label>
        <VenefitSelect
          id="routine-split-select"
          aria-label={t('Tipo de rutina o split del día', 'Workout split or day focus')}
          value={selectValue}
          onChange={(val) => {
            if (val !== customSentinel) {
              onRoutineNameChange(activeDayTab, val);
              return;
            }
            onRoutineNameChange(activeDayTab, isStandardPreset ? '' : currentRoutineName);
          }}
          options={splitOptions}
          surfaceTone="background"
        />

        {!isStandardPreset && (
          <div className="space-y-1">
            <label htmlFor="custom-routine-name" className="text-[11px] font-bold text-muted block">
              {t('Nombre personalizado del día', 'Custom day title')}
            </label>
            <input
              id="custom-routine-name"
              type="text"
              placeholder={t('Ej. Fuerza Tren Superior + Core', 'e.g. Upper Strength + Core')}
              value={currentRoutineName === customSentinel ? '' : currentRoutineName}
              onChange={(e) => onRoutineNameChange(activeDayTab, e.target.value)}
              className="w-full h-9 px-3 rounded-lg border border-border bg-background text-foreground text-xs font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/50 focus-visible:border-emerald-500"
            />
          </div>
        )}
      </div>

      <div className="flex items-center justify-between pt-1">
        <span className="text-xs font-bold text-foreground tabular-nums">
          {t('Ejercicios', 'Exercises')} ({exercises.length})
        </span>
        <button
          type="button"
          onClick={onOpenExerciseSelector}
          aria-label={t('Agregar ejercicio al día actual', 'Add exercise to current day')}
          className="h-8 px-3 rounded-lg bg-emerald-500 hover:bg-emerald-400 active:scale-95 text-slate-950 font-bold text-xs inline-flex items-center gap-1 transition-transform cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5 stroke-[2.75]" aria-hidden="true" />
          <span>{t('Agregar ejercicio', 'Add exercise')}</span>
        </button>
      </div>

      <div className="space-y-2.5">
        {exercises.length === 0 ? (
          <div className="text-center py-6 text-xs border border-dashed border-border rounded-lg text-muted">
            {t(
              'Presiona "Agregar Ejercicio" para armar la rutina de este día.',
              'Tap "Add Exercise" to build today’s workout.'
            )}
          </div>
        ) : (
          exercises.map((ex, idx) => (
            <ExerciseParamRow
              key={ex.draftId}
              ex={ex}
              idx={idx}
              totalExercises={exercises.length}
              onUpdateParam={(index, key, val) => onUpdateExerciseParam(activeDayTab, index, key, val)}
              onRemove={(index) => onRemoveExercise(activeDayTab, index)}
              onMove={(from, to) => onMoveExercise(activeDayTab, from, to)}
              onDragStart={onDragStart}
              onDrop={onDrop}
            />
          ))
        )}
      </div>
    </div>
  );
}

export default memo(DayRoutineEditor);
