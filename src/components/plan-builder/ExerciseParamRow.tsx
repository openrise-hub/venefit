import type React from 'react';
import { memo, useId } from 'react';
import { Button, Card, CardContent, Chip } from '@heroui/react';
import { ArrowDown, ArrowUp, GripVertical, Trash2 } from 'lucide-react';
import { useT, type Locale } from '../../lib/i18n';
import { translateExerciseName, translateModality, translateMuscle } from '../../lib/i18nCatalog';
import type { PlanExerciseDraft, TrainingTechnique, WeightUnit } from '../../types';
import VenefitSelect, { type VenefitSelectOption } from '../VenefitSelect';

const TECHNIQUE_OPTIONS_BY_LOCALE: Record<Locale, ReadonlyArray<{ key: TrainingTechnique; label: string }>> = {
  es: [
    { key: 'straight', label: 'Serie Normal' },
    { key: 'superset', label: 'Superserie' },
    { key: 'multiseries', label: 'Multiserie / Serie Gigante' },
    { key: 'dropset', label: 'Drop Set (Serie Descendente)' },
    { key: 'rest_pause', label: 'Rest-Pause' },
    { key: 'myo_reps', label: 'Myo-Reps' },
    { key: 'top_backoff', label: 'Top Set / Back-off' }
  ],
  en: [
    { key: 'straight', label: 'Straight Sets' },
    { key: 'superset', label: 'Superset' },
    { key: 'multiseries', label: 'Giant Set / Circuit' },
    { key: 'dropset', label: 'Drop Set' },
    { key: 'rest_pause', label: 'Rest-Pause' },
    { key: 'myo_reps', label: 'Myo-Reps' },
    { key: 'top_backoff', label: 'Top Set / Back-off' }
  ]
};

const GROUP_TAG_OPTIONS_BY_LOCALE: Record<Locale, VenefitSelectOption[]> = {
  es: [
    { value: '', label: 'Individual' },
    { value: 'A', label: 'Bloque A (A1, A2…)' },
    { value: 'B', label: 'Bloque B (B1, B2…)' },
    { value: 'C', label: 'Bloque C (C1, C2…)' },
    { value: 'D', label: 'Bloque D (D1, D2…)' }
  ],
  en: [
    { value: '', label: 'Single' },
    { value: 'A', label: 'Block A (A1, A2…)' },
    { value: 'B', label: 'Block B (B1, B2…)' },
    { value: 'C', label: 'Block C (C1, C2…)' },
    { value: 'D', label: 'Block D (D1, D2…)' }
  ]
};

const RIR_OPTIONS_BY_LOCALE: Record<Locale, VenefitSelectOption[]> = {
  es: [
    { value: '0', label: 'RIR 0 (Fallo)', triggerLabel: 'RIR 0' },
    { value: '1', label: 'RIR 1' },
    { value: '2', label: 'RIR 2' },
    { value: '3', label: 'RIR 3' },
    { value: '4', label: 'RIR 4+' }
  ],
  en: [
    { value: '0', label: 'RIR 0 (Failure)', triggerLabel: 'RIR 0' },
    { value: '1', label: 'RIR 1' },
    { value: '2', label: 'RIR 2' },
    { value: '3', label: 'RIR 3' },
    { value: '4', label: 'RIR 4+' }
  ]
};

const WEIGHT_UNIT_OPTIONS: VenefitSelectOption[] = [
  { value: 'kg', label: 'kg' },
  { value: 'lb', label: 'lb' }
];

interface ExerciseParamRowProps {
  ex: PlanExerciseDraft;
  idx: number;
  totalExercises: number;
  onUpdateParam: <K extends keyof PlanExerciseDraft>(index: number, key: K, val: PlanExerciseDraft[K]) => void;
  onRemove: (index: number) => void;
  onMove: (from: number, to: number) => void;
  onDragStart: (e: React.DragEvent, index: number) => void;
  onDrop: (e: React.DragEvent, toIndex: number) => void;
}

const INPUT_NUM =
  'w-full h-9 rounded-xl border border-border px-2.5 text-xs font-bold bg-background text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/50 focus-visible:border-emerald-500 tabular-nums';

function ExerciseParamRow({ ex, idx, totalExercises, onUpdateParam, onRemove, onMove, onDragStart, onDrop }: ExerciseParamRowProps) {
  const { locale, t } = useT();
  const fieldPrefix = useId();
  const isSpecialTechnique = ex.technique !== 'straight';
  const hasGroup = ex.group_tag.length > 0;
  const displayName = translateExerciseName(ex.name, locale, ex.exercise_id);
  const techOptions = TECHNIQUE_OPTIONS_BY_LOCALE[locale];
  const techSelectOptions: VenefitSelectOption[] = techOptions.map((opt) => ({ value: opt.key, label: opt.label }));

  return (
    <div draggable onDragStart={(e) => onDragStart(e, idx)} onDragOver={(e) => e.preventDefault()} onDrop={(e) => onDrop(e, idx)}>
      <Card className={`p-2.5 sm:p-3 transition-colors border bg-surface ${hasGroup ? 'border-emerald-500/35' : 'border-border'}`}>
        <CardContent className="p-0 space-y-3">
          <div className="flex items-center justify-between gap-2 border-b border-border pb-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="cursor-grab opacity-60 hover:opacity-100 p-1 shrink-0" aria-hidden="true" title={t('Arrastrar para ordenar', 'Drag to reorder')}>
                <GripVertical className="w-4 h-4" />
              </span>
              <span className="w-5 h-5 rounded-md text-xs font-bold flex items-center justify-center border border-border bg-background shrink-0 tabular-nums">
                {idx + 1}
              </span>
              <div className="min-w-0">
                <h5 className="text-xs sm:text-sm font-bold truncate text-foreground">{displayName}</h5>
                <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                  {hasGroup && <Chip size="sm" variant="primary" className="text-[10px] font-bold">{t('Bloque', 'Block')} {ex.group_tag}</Chip>}
                  {isSpecialTechnique && (
                    <Chip size="sm" variant="soft" className="text-[10px] font-semibold text-emerald-500 border border-emerald-500/30">
                      {techOptions.find((opt) => opt.key === ex.technique)?.label ?? ex.technique}
                    </Chip>
                  )}
                  {(ex.primary_muscle || ex.modality) && (
                    <span className="text-[11px] text-muted">
                      {[ex.primary_muscle ? translateMuscle(ex.primary_muscle, locale) : '', ex.modality ? translateModality(ex.modality, locale) : ''].filter(Boolean).join(' · ')}
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <Button isIconOnly size="sm" variant="ghost" isDisabled={idx === 0} onPress={() => onMove(idx, idx - 1)} aria-label={t(`Mover ${displayName} hacia arriba`, `Move ${displayName} up`)} className="h-7 w-7 text-foreground/80 hover:text-foreground">
                <ArrowUp className="w-3.5 h-3.5" aria-hidden="true" />
              </Button>
              <Button isIconOnly size="sm" variant="ghost" isDisabled={idx === totalExercises - 1} onPress={() => onMove(idx, idx + 1)} aria-label={t(`Mover ${displayName} hacia abajo`, `Move ${displayName} down`)} className="h-7 w-7 text-foreground/80 hover:text-foreground">
                <ArrowDown className="w-3.5 h-3.5" aria-hidden="true" />
              </Button>
              <Button isIconOnly size="sm" variant="danger-soft" onPress={() => onRemove(idx)} aria-label={t(`Eliminar ${displayName} de este día`, `Remove ${displayName} from this day`)} className="h-7 w-7 text-rose-400 hover:text-rose-300">
                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              </Button>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
            <div className="space-y-1">
              <label htmlFor={`${fieldPrefix}-technique`} className="text-[10px] font-bold text-foreground block">{t('Técnica de Ejecución', 'Set Technique')}</label>
              <VenefitSelect
                id={`${fieldPrefix}-technique`}
                aria-label={t(`Técnica de ejecución para ${displayName}`, `Set technique for ${displayName}`)}
                value={ex.technique}
                onChange={(val) => onUpdateParam(idx, 'technique', val as TrainingTechnique)}
                options={techSelectOptions}
                surfaceTone="background"
                triggerClassName="h-9"
                popoverClassName="min-w-[max(var(--trigger-width),210px)]"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor={`${fieldPrefix}-group-tag`} className="text-[10px] font-bold text-foreground block">{t('Enlace Superserie / Bloque', 'Superset / Block')}</label>
              <VenefitSelect
                id={`${fieldPrefix}-group-tag`}
                aria-label={t(`Enlace superserie o bloque para ${displayName}`, `Superset or block for ${displayName}`)}
                value={ex.group_tag}
                onChange={(val) => onUpdateParam(idx, 'group_tag', val)}
                options={GROUP_TAG_OPTIONS_BY_LOCALE[locale]}
                surfaceTone="background"
                triggerClassName="h-9"
                popoverClassName="min-w-[max(var(--trigger-width),190px)]"
              />
            </div>

            <div className="space-y-1 col-span-2">
              <label htmlFor={`${fieldPrefix}-notes`} className="text-[10px] font-bold text-foreground block">{t('Notas / Indicaciones', 'Notes / Cues')}</label>
              <input
                id={`${fieldPrefix}-notes`}
                type="text"
                placeholder={t('Ej. Reducir 25% peso en último set', 'e.g. Drop weight 25% on final set')}
                value={ex.notes}
                onChange={(e) => onUpdateParam(idx, 'notes', e.target.value)}
                aria-label={t(`Notas e indicaciones para ${displayName}`, `Notes and cues for ${displayName}`)}
                className="w-full h-9 rounded-xl border border-border px-3 text-xs font-medium bg-background text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/50 focus-visible:border-emerald-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 text-xs p-2 rounded-xl border border-border bg-surface-secondary/50">
            <div className="space-y-1">
              <label htmlFor={`${fieldPrefix}-sets`} className="text-[10px] font-bold text-foreground block">{t('Series', 'Sets')}</label>
              <input id={`${fieldPrefix}-sets`} type="number" min="1" value={ex.target_sets} onChange={(e) => onUpdateParam(idx, 'target_sets', Math.max(1, parseInt(e.target.value, 10) || 1))} aria-label={t(`Series meta para ${displayName}`, `Target sets for ${displayName}`)} className={INPUT_NUM} />
            </div>
            <div className="space-y-1">
              <label htmlFor={`${fieldPrefix}-reps`} className="text-[10px] font-bold text-foreground block">{t('Reps Meta', 'Target Reps')}</label>
              <input id={`${fieldPrefix}-reps`} type="text" value={ex.target_reps} onChange={(e) => onUpdateParam(idx, 'target_reps', e.target.value)} aria-label={t(`Reps meta para ${displayName}`, `Target reps for ${displayName}`)} className={INPUT_NUM} />
            </div>
            <div className="space-y-1">
              <label htmlFor={`${fieldPrefix}-rir`} className="text-[10px] font-bold text-foreground block">{t('RIR Meta', 'Target RIR')}</label>
              <VenefitSelect
                id={`${fieldPrefix}-rir`}
                aria-label={t(`RIR meta para ${displayName}`, `Target RIR for ${displayName}`)}
                value={String(ex.target_rir)}
                onChange={(val) => onUpdateParam(idx, 'target_rir', parseInt(val, 10) || 0)}
                options={RIR_OPTIONS_BY_LOCALE[locale]}
                surfaceTone="background"
                triggerClassName="h-9"
                popoverClassName="min-w-[max(var(--trigger-width),160px)]"
              />
            </div>
            <div className="space-y-1">
              <label htmlFor={`${fieldPrefix}-rest`} className="text-[10px] font-bold text-foreground block">{t('Descanso (s)', 'Rest (s)')}</label>
              <input id={`${fieldPrefix}-rest`} type="number" step="15" value={ex.target_rest_sec} onChange={(e) => onUpdateParam(idx, 'target_rest_sec', parseInt(e.target.value, 10) || 0)} aria-label={t(`Descanso en segundos para ${displayName}`, `Rest in seconds for ${displayName}`)} className={INPUT_NUM} />
            </div>
            <div className="space-y-1 col-span-2 sm:col-span-1">
              <label htmlFor={`${fieldPrefix}-weight`} className="text-[10px] font-bold text-foreground block">{t('Peso & Unidad', 'Weight & Unit')}</label>
              <div className="flex gap-1.5 items-center">
                <input id={`${fieldPrefix}-weight`} type="number" step="0.5" value={ex.target_weight} onChange={(e) => onUpdateParam(idx, 'target_weight', parseFloat(e.target.value) || 0)} aria-label={t(`Peso meta para ${displayName}`, `Target weight for ${displayName}`)} className="w-full min-w-0 flex-1 h-9 rounded-xl border border-border px-2.5 sm:px-2 text-xs font-bold bg-background text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/50 focus-visible:border-emerald-500 tabular-nums" />
                <VenefitSelect
                  aria-label={t(`Unidad de peso para ${displayName}`, `Weight unit for ${displayName}`)}
                  value={ex.weight_unit}
                  onChange={(val) => onUpdateParam(idx, 'weight_unit', val as WeightUnit)}
                  options={WEIGHT_UNIT_OPTIONS}
                  compact
                  fullWidth={false}
                  surfaceTone="background"
                  triggerClassName="h-9 w-[54px] shrink-0"
                  popoverClassName="min-w-[max(var(--trigger-width),88px)]"
                />
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

export default memo(ExerciseParamRow);
