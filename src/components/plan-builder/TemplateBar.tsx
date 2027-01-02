import { useMemo, useState } from 'react';
import useSWR from 'swr';
import { BookmarkPlus, Layers, Trash2, TrendingUp } from 'lucide-react';
import { createProgramTemplate, deleteProgramTemplate, getProgramTemplates } from '../../lib/api';
import { useT } from '../../lib/i18n';
import type { ProgramBlueprint, ProgramTemplate } from '../../types';
import VenefitSelect, { type VenefitSelectOption } from '../VenefitSelect';

interface TemplateBarProps {
  hasExercises: boolean;
  onLoadTemplate: (template: ProgramTemplate) => void;
  onBumpWeight: () => void;
  onBumpSets: () => void;
  onBuildBlueprint: () => ProgramBlueprint;
}

export default function TemplateBar({
  hasExercises,
  onLoadTemplate,
  onBumpWeight,
  onBumpSets,
  onBuildBlueprint
}: TemplateBarProps) {
  const { t } = useT();
  const { data: templates = [], mutate } = useSWR<ProgramTemplate[]>(
    'program_templates',
    getProgramTemplates,
    { revalidateOnFocus: false }
  );
  const [selectedId, setSelectedId] = useState('');
  const [savingTpl, setSavingTpl] = useState(false);

  const options = useMemo<VenefitSelectOption[]>(
    () =>
      templates.map((tpl) => ({
        value: tpl.id,
        label: `${tpl.name} (${tpl.selectedDaysOfWeek.length}d)`
      })),
    [templates]
  );

  const activeTemplate = useMemo(
    () => templates.find((tpl) => tpl.id === selectedId) ?? templates[0] ?? null,
    [templates, selectedId]
  );

  const handleSaveTemplate = async () => {
    const bp = onBuildBlueprint();
    if (!bp.name.trim() || bp.selectedDaysOfWeek.length === 0) return;
    try {
      setSavingTpl(true);
      const created = await createProgramTemplate(bp);
      setSelectedId(created.id);
      void mutate();
    } finally {
      setSavingTpl(false);
    }
  };

  const handleDeleteSelected = async () => {
    if (!activeTemplate) return;
    const ok = await deleteProgramTemplate(activeTemplate.id);
    if (!ok) return;
    setSelectedId('');
    void mutate();
  };

  return (
    <div className="rounded-xl border border-border bg-surface-secondary/35 p-3 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs font-bold text-foreground">
          <Layers className="w-3.5 h-3.5 text-emerald-500" aria-hidden="true" />
          <span>{t('Plantillas y progresión rápida', 'Templates & quick progression')}</span>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          {hasExercises && (
            <>
              <button
                type="button"
                onClick={onBumpWeight}
                title={t('Sumar +2.5 kg a los ejercicios con peso asignado', 'Add +2.5 kg to loaded exercises')}
                className="h-7 px-2 rounded-lg border border-border bg-background hover:border-emerald-500/40 text-[11px] font-semibold text-foreground hover:text-emerald-500 inline-flex items-center gap-1 cursor-pointer tabular-nums"
              >
                <TrendingUp className="w-3 h-3 text-emerald-500" aria-hidden="true" />
                <span>+2.5 kg</span>
              </button>
              <button
                type="button"
                onClick={onBumpSets}
                title={t('Sumar +1 serie a todos los ejercicios del bloque', 'Add +1 set to all exercises in block')}
                className="h-7 px-2 rounded-lg border border-border bg-background hover:border-emerald-500/40 text-[11px] font-semibold text-foreground hover:text-emerald-500 cursor-pointer tabular-nums"
              >
                +1 {t('serie', 'set')}
              </button>
            </>
          )}

          <button
            type="button"
            disabled={savingTpl || !hasExercises}
            onClick={() => void handleSaveTemplate()}
            className="h-7 px-2.5 rounded-lg border border-emerald-500/35 bg-emerald-500/10 hover:bg-emerald-500/18 disabled:opacity-45 text-emerald-500 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
          >
            <BookmarkPlus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{savingTpl ? t('Guardando…', 'Saving…') : t('Guardar plantilla', 'Save template')}</span>
          </button>
        </div>
      </div>

      {templates.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex-1 min-w-[180px]">
            <VenefitSelect
              id="plan-template-select"
              aria-label={t('Elegir plantilla guardada', 'Choose saved template')}
              value={activeTemplate?.id ?? ''}
              onChange={setSelectedId}
              options={options}
              compact
            />
          </div>
          <button
            type="button"
            disabled={!activeTemplate}
            onClick={() => activeTemplate && onLoadTemplate(activeTemplate)}
            className="h-8 px-3 rounded-lg border border-border bg-background hover:border-emerald-500/50 text-xs font-semibold text-foreground hover:text-emerald-500 cursor-pointer"
          >
            {t('Cargar plantilla', 'Load template')}
          </button>
          <button
            type="button"
            disabled={!activeTemplate}
            onClick={() => void handleDeleteSelected()}
            aria-label={t('Eliminar plantilla seleccionada', 'Delete selected template')}
            className="w-8 h-8 rounded-lg border border-border bg-background text-muted hover:text-rose-400 hover:border-rose-500/40 flex items-center justify-center cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
}
