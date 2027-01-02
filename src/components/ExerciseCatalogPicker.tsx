import { useEffect, useMemo, useState } from 'react';
import { Button, ModalBody, ModalFooter } from '@heroui/react';
import { Check, ExternalLink, Plus, Search, Trash2, X } from 'lucide-react';
import { isSafeVideoUrl } from '../../shared/blueprint';
import { EQUIPMENT_MODALITIES, MUSCLE_GROUPS } from '../../shared/domain';
import { createCustomExercise, deleteCustomExercise, filterExercisesCatalog, getExercises } from '../lib/api';
import { DEFAULT_EXERCISES } from '../lib/exerciseCatalog';
import { formatPlural, useT } from '../lib/i18n';
import { getExerciseSearchText, translateExercise, translateModality, translateMuscle } from '../lib/i18nCatalog';
import type { EquipmentModality, Exercise, MuscleGroupCategory } from '../types';
import VenefitSelect from './VenefitSelect';

const MODALITY_OPTIONS = ['Todos', ...EQUIPMENT_MODALITIES] as const;

export interface ExerciseCatalogPickerProps {
  onConfirm: (exercises: Exercise[]) => void;
  onCancel: () => void;
  cancelLabel?: string;
  confirmLabel?: (count: number) => string;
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
      className={`inline-flex items-center gap-1.5 h-8 px-3 rounded-lg text-xs border transition-colors duration-75 cursor-pointer select-none ${
        active
          ? 'bg-emerald-500 text-slate-950 border-emerald-500 font-bold'
          : 'bg-background border-border text-muted hover:text-foreground hover:border-foreground/30 font-semibold'
      }`}
    >
      {active && <Check className="w-3.5 h-3.5 stroke-[2.5]" aria-hidden="true" />}
      <span>{label}</span>
    </button>
  );
}

function CustomExerciseForm({
  onCreated,
  onCancel
}: {
  onCreated: (exercise: Exercise) => void;
  onCancel: () => void;
}) {
  const { locale, t } = useT();
  const [name, setName] = useState('');
  const [primaryMuscle, setPrimaryMuscle] = useState<MuscleGroupCategory>('Pectoral');
  const [modality, setModality] = useState<EquipmentModality>('Peso Libre');
  const [equipment, setEquipment] = useState('');
  const [videoUrl, setVideoUrl] = useState('');
  const [description, setDescription] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const muscleOptions = useMemo(
    () => MUSCLE_GROUPS.map((m) => ({ value: m, label: translateMuscle(m, locale) })),
    [locale]
  );
  const modalityOptions = useMemo(
    () => EQUIPMENT_MODALITIES.map((m) => ({ value: m, label: translateModality(m, locale) })),
    [locale]
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError(t('Ingresa el nombre del ejercicio.', 'Enter an exercise name.'));
      return;
    }
    if (!isSafeVideoUrl(videoUrl)) {
      setError(t('El enlace del video debe empezar con https://', 'Demo link must start with https://'));
      return;
    }
    setError(null);
    try {
      setSaving(true);
      const created = await createCustomExercise({
        name: name.trim(),
        primary_muscle: primaryMuscle,
        modality,
        equipment: equipment.trim(),
        video_url: videoUrl.trim(),
        description: description.trim()
      });
      onCreated(created);
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="rounded-xl border border-emerald-500/35 bg-surface-secondary/35 p-3.5 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-bold text-foreground">
          {t('Nuevo ejercicio personalizado', 'New custom exercise')}
        </span>
        <button type="button" onClick={onCancel} className="text-xs font-semibold text-muted hover:text-foreground cursor-pointer">
          {t('Cerrar', 'Close')}
        </button>
      </div>

      {error && (
        <p role="alert" className="text-xs font-medium text-rose-500">
          {error}
        </p>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <div className="sm:col-span-2 space-y-1">
          <label htmlFor="custom-ex-name" className="text-[11px] font-semibold text-muted block">
            {t('Nombre del ejercicio', 'Exercise name')} *
          </label>
          <input
            id="custom-ex-name"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={t('Ej. Press unilateral en polea', 'e.g. Single-arm cable press')}
            className="w-full h-9 px-3 rounded-lg border border-border bg-background text-xs font-semibold text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/50"
          />
        </div>

        <div className="space-y-1">
          <label htmlFor="custom-ex-muscle" className="text-[11px] font-semibold text-muted block">
            {t('Grupo muscular', 'Muscle group')}
          </label>
          <VenefitSelect
            id="custom-ex-muscle"
            aria-label={t('Grupo muscular', 'Muscle group')}
            value={primaryMuscle}
            onChange={(v) => setPrimaryMuscle(v as MuscleGroupCategory)}
            options={muscleOptions}
          />
        </div>

        <div className="space-y-1">
          <label htmlFor="custom-ex-modality" className="text-[11px] font-semibold text-muted block">
            {t('Modalidad', 'Equipment type')}
          </label>
          <VenefitSelect
            id="custom-ex-modality"
            aria-label={t('Modalidad', 'Equipment type')}
            value={modality}
            onChange={(v) => setModality(v as EquipmentModality)}
            options={modalityOptions}
          />
        </div>

        <div className="space-y-1">
          <label htmlFor="custom-ex-equip" className="text-[11px] font-semibold text-muted block">
            {t('Equipo (opcional)', 'Equipment note (optional)')}
          </label>
          <input
            id="custom-ex-equip"
            type="text"
            value={equipment}
            onChange={(e) => setEquipment(e.target.value)}
            placeholder={t('Ej. Banco 30° y polea', 'e.g. 30-deg bench & cable')}
            className="w-full h-9 px-3 rounded-lg border border-border bg-background text-xs text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/50"
          />
        </div>

        <div className="space-y-1">
          <label htmlFor="custom-ex-video" className="text-[11px] font-semibold text-muted block">
            {t('Link video demo (https://)', 'Demo video link (https://)')}
          </label>
          <input
            id="custom-ex-video"
            type="url"
            value={videoUrl}
            onChange={(e) => setVideoUrl(e.target.value)}
            placeholder="https://youtube.com/..."
            className="w-full h-9 px-3 rounded-lg border border-border bg-background text-xs text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/50"
          />
        </div>

        <div className="sm:col-span-2 space-y-1">
          <label htmlFor="custom-ex-desc" className="text-[11px] font-semibold text-muted block">
            {t('Indicaciones técnicas (opcional)', 'Form cues (optional)')}
          </label>
          <input
            id="custom-ex-desc"
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder={t('Ej. Pausa de 1 s en máximo estiramiento', 'e.g. 1s pause in the stretched position')}
            className="w-full h-9 px-3 rounded-lg border border-border bg-background text-xs text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/50"
          />
        </div>
      </div>

      <div className="flex items-center justify-end gap-2">
        <button type="button" onClick={onCancel} className="h-8 px-2.5 rounded-lg text-xs font-semibold text-muted hover:text-foreground cursor-pointer">
          {t('Cancelar', 'Cancel')}
        </button>
        <button
          type="submit"
          disabled={saving}
          className="h-8 px-3.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-bold text-xs cursor-pointer"
        >
          {saving ? t('Guardando…', 'Saving…') : t('Crear y seleccionar', 'Create & select')}
        </button>
      </div>
    </form>
  );
}

function ExerciseResultList({
  exercises,
  selectedIds,
  onToggle,
  onDeleteCustom
}: {
  exercises: readonly Exercise[];
  selectedIds: ReadonlySet<string>;
  onToggle: (ex: Exercise) => void;
  onDeleteCustom: (id: string) => void;
}) {
  const { locale, t } = useT();
  if (exercises.length === 0) {
    return (
      <p className="text-center py-6 text-xs font-medium text-muted">
        {t('No se encontraron ejercicios con los filtros seleccionados.', 'No exercises match the selected filters.')}
      </p>
    );
  }
  return (
    <>
      {exercises.map((exercise) => {
        const isSelected = selectedIds.has(exercise.id);
        const tr = translateExercise(exercise, locale);
        const muscleLabel = translateMuscle(exercise.primary_muscle, locale);
        return (
          <div
            key={exercise.id}
            className={`catalog-row w-full rounded-lg border flex items-center gap-1.5 transition-colors ${
              isSelected ? 'border-emerald-500 bg-emerald-500/10' : 'border-border bg-background hover:border-foreground/30'
            }`}
          >
            <button
              type="button"
              role="checkbox"
              aria-checked={isSelected}
              aria-label={t(`Seleccionar ejercicio ${tr.name}, ${muscleLabel}`, `Select exercise ${tr.name}, ${muscleLabel}`)}
              onClick={() => onToggle(exercise)}
              className="flex-1 min-w-0 text-left px-3 py-2.5 min-h-[44px] flex items-center justify-between gap-2.5 cursor-pointer"
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="text-xs sm:text-sm font-semibold text-foreground truncate">{tr.name}</span>
                  {exercise.is_custom && (
                    <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-500 shrink-0">
                      {t('Propio', 'Custom')}
                    </span>
                  )}
                  {exercise.video_url && (
                    <ExternalLink className="w-3 h-3 text-muted shrink-0" aria-hidden="true" />
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-1.5 mt-0.5 text-[11px] text-muted">
                  <span className="font-medium text-emerald-500">{muscleLabel}</span>
                  {exercise.modality && <span>· {translateModality(exercise.modality, locale)}</span>}
                  {tr.equipment && <span className="truncate">· {tr.equipment}</span>}
                </div>
              </div>
              <span
                className={`w-6 h-6 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
                  isSelected ? 'bg-emerald-500 border-emerald-500 text-slate-950' : 'border-border bg-surface text-transparent'
                }`}
                aria-hidden="true"
              >
                <Check className="w-3.5 h-3.5 stroke-[2.5]" />
              </span>
            </button>

            {exercise.is_custom && (
              <button
                type="button"
                onClick={() => onDeleteCustom(exercise.id)}
                aria-label={t(`Eliminar ejercicio personalizado ${tr.name}`, `Delete custom exercise ${tr.name}`)}
                className="w-8 h-8 mr-1.5 rounded-lg text-muted hover:text-rose-400 hover:bg-rose-500/10 flex items-center justify-center shrink-0 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
        );
      })}
    </>
  );
}

function formatSelectedSummary(count: number, locale: 'es' | 'en'): string {
  return formatPlural(
    count,
    {
      es: ['ejercicio seleccionado', 'ejercicios seleccionados'],
      en: ['exercise selected', 'exercises selected']
    },
    locale
  );
}

export default function ExerciseCatalogPicker({
  onConfirm,
  onCancel,
  cancelLabel,
  confirmLabel
}: ExerciseCatalogPickerProps) {
  const { locale, t } = useT();
  const [selectedMuscleGroups, setSelectedMuscleGroups] = useState<string[]>([]);
  const [selectedModality, setSelectedModality] = useState<string>('Todos');
  const [includeSecondary, setIncludeSecondary] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [onlyCustom, setOnlyCustom] = useState(false);
  const [showCustomForm, setShowCustomForm] = useState(false);
  const [catalog, setCatalog] = useState<Exercise[]>(DEFAULT_EXERCISES);
  const [selectedExercises, setSelectedExercises] = useState<Exercise[]>([]);

  useEffect(() => {
    let active = true;
    getExercises()
      .then((data) => {
        if (active && data.length > 0) setCatalog(data);
      })
      .catch((e: unknown) => {
        console.error('[ExerciseCatalogPicker] Failed to hydrate exercises:', e);
      });
    return () => {
      active = false;
    };
  }, []);

  const customCount = useMemo(() => catalog.filter((e) => e.is_custom).length, [catalog]);

  const exercisesList = useMemo(() => {
    const source = onlyCustom ? catalog.filter((e) => e.is_custom) : catalog;
    const base = filterExercisesCatalog(source, selectedMuscleGroups, selectedModality, '', includeSecondary);
    const q = searchQuery.trim().toLowerCase();
    if (!q) return base;
    return base.filter((ex) => getExerciseSearchText(ex).includes(q));
  }, [catalog, onlyCustom, selectedMuscleGroups, selectedModality, searchQuery, includeSecondary]);

  const selectedIds = useMemo(() => new Set(selectedExercises.map((e) => e.id)), [selectedExercises]);

  const handleDeleteCustom = async (id: string) => {
    const ok = await deleteCustomExercise(id);
    if (!ok) return;
    setCatalog((prev) => prev.filter((e) => e.id !== id));
    setSelectedExercises((prev) => prev.filter((e) => e.id !== id));
  };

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
    onConfirm(selectedExercises);
    setSelectedExercises([]);
  };

  const selectedCount = selectedExercises.length;
  const selectedLabel = formatSelectedSummary(selectedCount, locale);
  const foundLabel = formatPlural(
    exercisesList.length,
    {
      es: ['ejercicio encontrado', 'ejercicios encontrados'],
      en: ['exercise found', 'exercises found']
    },
    locale
  );
  const resolvedCancel = cancelLabel ?? t('Cancelar', 'Cancel');
  const resolvedConfirm = confirmLabel ? confirmLabel(selectedCount) : `${t('Agregar', 'Add')} (${selectedCount})`;

  return (
    <>
      <ModalBody className="py-4 sm:py-5 space-y-4 max-h-[68vh] overflow-y-auto">
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
            <input
              type="text"
              name="exercise-search"
              autoComplete="off"
              placeholder={t('Buscar ejercicio por nombre…', 'Search exercises by name…')}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              aria-label={t('Buscar ejercicio por nombre', 'Search exercise by name')}
              className="w-full h-10 pl-10 pr-9 rounded-xl border border-border bg-surface text-foreground font-medium text-xs sm:text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/50 focus-visible:border-emerald-500 focus:bg-background transition-colors"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label={t('Limpiar búsqueda', 'Clear search')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted hover:text-foreground p-1 rounded-lg transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => setShowCustomForm((prev) => !prev)}
            className="h-10 px-3 rounded-xl border border-emerald-500/40 bg-emerald-500/10 hover:bg-emerald-500/18 text-emerald-500 font-bold text-xs inline-flex items-center gap-1 shrink-0 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5 stroke-[2.5]" aria-hidden="true" />
            <span>{t('Nuevo', 'Custom')}</span>
          </button>
        </div>

        {showCustomForm && (
          <CustomExerciseForm
            onCancel={() => setShowCustomForm(false)}
            onCreated={(created) => {
              setCatalog((prev) => [created, ...prev]);
              setSelectedExercises((prev) => [...prev, created]);
              setShowCustomForm(false);
            }}
          />
        )}

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-muted">{t('Modalidad', 'Equipment')}</span>
            {selectedModality !== 'Todos' && (
              <button type="button" onClick={() => setSelectedModality('Todos')} className="text-[11px] text-emerald-500 font-semibold hover:underline cursor-pointer">
                {t('Restablecer', 'Reset')}
              </button>
            )}
          </div>
          <div className="flex flex-wrap gap-1.5 sm:gap-2">
            {MODALITY_OPTIONS.map((modality) => {
              const chipLabel =
                modality === 'Todos' ? t('Todos', 'All') : translateModality(modality as EquipmentModality, locale);
              return (
                <FilterChip
                  key={modality}
                  label={chipLabel}
                  active={selectedModality === modality}
                  onClick={() => setSelectedModality(modality)}
                />
              );
            })}
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <span className="text-xs font-semibold text-muted">{t('Grupo muscular', 'Muscle group')}</span>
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
                  <span>{t('Incluir secundarios', 'Include secondary')}</span>
                </label>
                <button type="button" onClick={() => setSelectedMuscleGroups([])} className="text-[11px] text-emerald-500 font-semibold hover:underline cursor-pointer">
                  {t('Limpiar', 'Clear')} ({selectedMuscleGroups.length})
                </button>
              </div>
            )}
          </div>
          <div className="flex flex-wrap gap-1.5 sm:gap-2">
            {MUSCLE_GROUPS.map((group) => (
              <FilterChip
                key={group}
                label={translateMuscle(group, locale)}
                active={selectedMuscleGroups.includes(group)}
                onClick={() => toggleMuscleGroup(group)}
              />
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between text-[11px] text-muted font-medium gap-2">
          <span className="tabular-nums">{foundLabel}</span>
          {customCount > 0 && (
            <button
              type="button"
              onClick={() => setOnlyCustom((prev) => !prev)}
              className={`h-6 px-2 rounded-md border text-[11px] font-semibold cursor-pointer ${
                onlyCustom
                  ? 'border-emerald-500 bg-emerald-500/15 text-emerald-500'
                  : 'border-border bg-surface text-muted hover:text-foreground'
              }`}
            >
              {t(`Mis ejercicios (${customCount})`, `Custom (${customCount})`)}
            </button>
          )}
        </div>

        <div className="space-y-1.5 max-h-[40vh] overflow-y-auto scroll-contain pr-1">
          <ExerciseResultList
            exercises={exercisesList}
            selectedIds={selectedIds}
            onToggle={toggleSelectExercise}
            onDeleteCustom={(id) => void handleDeleteCustom(id)}
          />
        </div>
      </ModalBody>

      <ModalFooter className="border-t border-border pt-3.5 flex flex-col sm:flex-row justify-between items-stretch sm:items-center gap-2.5">
        <span className="text-xs font-semibold text-foreground/80 text-center sm:text-left tabular-nums" role="status" aria-live="polite">
          {selectedLabel}
        </span>
        <div className="flex gap-2">
          <Button variant="ghost" size="sm" onPress={onCancel} className="font-semibold flex-1 sm:flex-initial">
            {resolvedCancel}
          </Button>
          <button
            type="button"
            disabled={selectedCount === 0}
            onClick={handleConfirm}
            className={`h-9 px-4 rounded-lg text-xs font-bold flex-1 sm:flex-initial transition-colors cursor-pointer ${
              selectedCount === 0
                ? 'bg-surface-secondary text-muted border border-border cursor-not-allowed'
                : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
            }`}
          >
            {resolvedConfirm}
          </button>
        </div>
      </ModalFooter>
    </>
  );
}
