import { useMemo, useRef, useState } from 'react';
import useSWR from 'swr';
import { AlertCircle, Camera, Plus, RotateCcw, Trash2, X } from 'lucide-react';
import { PHOTO_ANGLES } from '../../../shared/progress';
import { deleteClientPhoto, getClientPhotos, uploadClientPhoto } from '../../lib/api';
import { getIntlLocale, useT, type Locale } from '../../lib/i18n';
import { compressProgressPhoto } from '../../lib/imageCompress';
import { showToast } from '../../lib/toastStore';
import { formatDateISO } from '../../lib/utils';
import type { PhotoAngle, ProgressPhoto } from '../../types';
import VenefitSelect, { type VenefitSelectOption } from '../VenefitSelect';

const ANGLE_LABELS: Record<Locale, Record<PhotoAngle, string>> = {
  es: { front: 'Frente', side: 'Perfil', back: 'Espalda' },
  en: { front: 'Front', side: 'Side', back: 'Back' }
};

function formatPhotoDate(dateStr: string, locale: Locale): string {
  const parsed = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return dateStr;
  return parsed.toLocaleDateString(getIntlLocale(locale), {
    day: 'numeric',
    month: 'short',
    year: 'numeric'
  });
}

function PhotoUploadForm({
  clientId,
  defaultAngle,
  onUploaded,
  onCancel
}: {
  clientId: string;
  defaultAngle: PhotoAngle;
  onUploaded: (photo: ProgressPhoto) => void;
  onCancel: () => void;
}) {
  const { locale, t } = useT();
  const fileRef = useRef<HTMLInputElement>(null);
  const [date, setDate] = useState(() => formatDateISO(new Date()));
  const [angle, setAngle] = useState<PhotoAngle>(defaultAngle);
  const [notes, setNotes] = useState('');
  const [preview, setPreview] = useState<{ dataUrl: string; base64: string; contentType: string } | null>(null);
  const [uploading, setUploading] = useState(false);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressProgressPhoto(file);
      setPreview(compressed);
    } catch {
      showToast(t('No se pudo procesar la imagen seleccionada.', 'Could not process the selected image.'), 'error');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!preview) {
      showToast(t('Selecciona una imagen primero.', 'Choose an image first.'), 'info');
      return;
    }
    try {
      setUploading(true);
      const uploaded = await uploadClientPhoto(clientId, {
        date,
        angle,
        notes: notes.trim(),
        imageBase64: preview.base64,
        dataUrl: preview.dataUrl,
        contentType: preview.contentType
      });
      onUploaded(uploaded);
    } catch {
      // Toast handled by api wrapper or storage quota fallback
    } finally {
      setUploading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="rounded-xl border border-border bg-surface p-4 space-y-3.5">
      <div className="flex items-center justify-between gap-2 border-b border-border pb-2.5">
        <h3 className="text-sm font-bold text-foreground">{t('Subir foto de progreso', 'Upload progress photo')}</h3>
        <button
          type="button"
          onClick={onCancel}
          aria-label={t('Cerrar formulario de foto', 'Close photo upload form')}
          className="w-8 h-8 rounded-lg text-muted hover:text-foreground hover:bg-surface-secondary flex items-center justify-center cursor-pointer"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      <div className="flex flex-wrap items-end gap-3">
        <div className="space-y-1">
          <label htmlFor="photo-date" className="text-xs font-semibold text-foreground block">
            {t('Fecha', 'Date')}
          </label>
          <input
            id="photo-date"
            name="date"
            type="date"
            required
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="h-9 px-2.5 rounded-lg border border-border bg-background text-xs font-semibold text-foreground tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/50"
          />
        </div>

        <div role="radiogroup" aria-label={t('Ángulo de foto', 'Photo angle')} className="inline-flex rounded-lg border border-border bg-surface-secondary p-0.5 h-9">
          {PHOTO_ANGLES.map((a) => (
            <button
              key={a}
              type="button"
              role="radio"
              aria-checked={angle === a}
              onClick={() => setAngle(a)}
              className={`px-2.5 rounded-md text-xs font-semibold cursor-pointer transition-colors ${
                angle === a ? 'bg-emerald-500 text-slate-950 font-bold' : 'text-muted hover:text-foreground'
              }`}
            >
              {ANGLE_LABELS[locale][a]}
            </button>
          ))}
        </div>

        <div>
          <input
            ref={fileRef}
            id="photo-file"
            type="file"
            accept="image/*"
            onChange={(e) => void handleFileChange(e)}
            className="sr-only"
          />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="h-9 px-3 rounded-lg border border-border bg-background hover:border-emerald-500/50 text-xs font-semibold text-foreground inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Camera className="w-3.5 h-3.5 text-emerald-500" aria-hidden="true" />
            <span>{preview ? t('Cambiar imagen', 'Change image') : t('Elegir imagen', 'Choose image')}</span>
          </button>
        </div>
      </div>

      {preview && (
        <div className="w-32 aspect-[3/4] rounded-lg overflow-hidden border border-border bg-surface-secondary">
          <img src={preview.dataUrl} alt={t('Vista previa de foto', 'Photo preview')} className="w-full h-full object-cover" />
        </div>
      )}

      <div className="space-y-1">
        <label htmlFor="photo-notes" className="text-xs font-semibold text-muted block">
          {t('Nota (opcional)', 'Note (optional)')}
        </label>
        <input
          id="photo-notes"
          name="notes"
          type="text"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder={t('Ej. Semana 4, luz natural…', 'e.g. Week 4, morning light…')}
          className="w-full h-9 px-3 rounded-lg border border-border bg-background text-xs text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/50"
        />
      </div>

      <div className="flex items-center justify-end gap-2">
        <button
          type="button"
          onClick={onCancel}
          className="h-9 px-3 rounded-lg text-xs font-semibold text-muted hover:text-foreground hover:bg-surface-secondary cursor-pointer"
        >
          {t('Cancelar', 'Cancel')}
        </button>
        <button
          type="submit"
          disabled={!preview || uploading}
          className="h-9 px-4 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-bold text-xs cursor-pointer"
        >
          {uploading ? t('Subiendo…', 'Uploading…') : t('Guardar foto', 'Save photo')}
        </button>
      </div>
    </form>
  );
}

function PhotoFrame({
  photo,
  label,
  onDelete
}: {
  photo: ProgressPhoto;
  label: string;
  onDelete: () => void;
}) {
  const { locale, t } = useT();
  return (
    <figure className="space-y-1.5 min-w-0">
      <div className="relative aspect-[3/4] w-full rounded-xl overflow-hidden border border-border bg-surface-secondary">
        <img
          src={photo.url}
          alt={`${ANGLE_LABELS[locale][photo.angle]} - ${formatPhotoDate(photo.date, locale)}`}
          loading="lazy"
          className="w-full h-full object-cover"
        />
        <button
          type="button"
          onClick={onDelete}
          aria-label={t(`Eliminar foto del ${photo.date}`, `Delete photo from ${photo.date}`)}
          className="absolute top-2 right-2 w-8 h-8 rounded-lg bg-background/85 text-muted hover:text-rose-400 border border-border flex items-center justify-center cursor-pointer"
        >
          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      </div>
      <figcaption className="flex items-center justify-between gap-2 px-0.5">
        <span className="text-xs font-semibold text-foreground tabular-nums">
          {formatPhotoDate(photo.date, locale)}
        </span>
        <span className="text-[11px] text-muted">{label}</span>
      </figcaption>
      {photo.notes && <p className="text-[11px] text-muted px-0.5 truncate">{photo.notes}</p>}
    </figure>
  );
}

function PhotosCompareSection({
  angle,
  filtered,
  beforePhoto,
  currentPhoto,
  dateOptions,
  onSelectBefore,
  onSelectCurrent,
  onDelete
}: {
  angle: PhotoAngle;
  filtered: readonly ProgressPhoto[];
  beforePhoto: ProgressPhoto | null;
  currentPhoto: ProgressPhoto | null;
  dateOptions: VenefitSelectOption[];
  onSelectBefore: (id: string) => void;
  onSelectCurrent: (id: string) => void;
  onDelete: (id: string) => void;
}) {
  const { t } = useT();
  if (filtered.length === 0) {
    return (
      <div className="rounded-xl border border-border bg-surface p-8 text-center">
        <Camera className="w-6 h-6 text-muted mx-auto mb-2.5" aria-hidden="true" />
        <h3 className="text-sm font-bold text-foreground mb-1">
          {t(`Sin fotos de ${ANGLE_LABELS.es[angle].toLowerCase()}`, `No ${ANGLE_LABELS.en[angle].toLowerCase()} photos yet`)}
        </h3>
        <p className="text-xs text-muted max-w-sm mx-auto">
          {t(
            'Sube fotos por fecha para comparar frente, perfil o espalda lado a lado.',
            'Upload dated photos to compare front, side, or back check-ins side by side.'
          )}
        </p>
      </div>
    );
  }

  return (
    <>
      {filtered.length >= 2 && (
        <div className="grid grid-cols-2 gap-2.5">
          <div className="space-y-1">
            <label htmlFor="photo-compare-before" className="text-[11px] font-semibold text-muted block">
              {t('Anterior', 'Earlier')}
            </label>
            <VenefitSelect
              id="photo-compare-before"
              aria-label={t('Foto anterior para comparar', 'Earlier photo to compare')}
              value={beforePhoto?.id ?? ''}
              onChange={onSelectBefore}
              options={dateOptions}
            />
          </div>
          <div className="space-y-1">
            <label htmlFor="photo-compare-current" className="text-[11px] font-semibold text-muted block">
              {t('Actual', 'Latest')}
            </label>
            <VenefitSelect
              id="photo-compare-current"
              aria-label={t('Foto actual para comparar', 'Latest photo to compare')}
              value={currentPhoto?.id ?? ''}
              onChange={onSelectCurrent}
              options={dateOptions}
            />
          </div>
        </div>
      )}

      <div className={beforePhoto ? 'grid grid-cols-2 gap-3' : 'max-w-xs'}>
        {beforePhoto && (
          <PhotoFrame photo={beforePhoto} label={t('Anterior', 'Earlier')} onDelete={() => onDelete(beforePhoto.id)} />
        )}
        {currentPhoto && (
          <PhotoFrame photo={currentPhoto} label={t('Actual', 'Latest')} onDelete={() => onDelete(currentPhoto.id)} />
        )}
      </div>
    </>
  );
}

function PhotosToolbar({
  angle,
  onChangeAngle,
  onToggleUpload
}: {
  angle: PhotoAngle;
  onChangeAngle: (a: PhotoAngle) => void;
  onToggleUpload: () => void;
}) {
  const { locale, t } = useT();
  return (
    <div className="flex flex-wrap items-center justify-between gap-2.5">
      <div
        role="tablist"
        aria-label={t('Ángulos de foto', 'Photo angles')}
        className="inline-flex rounded-lg border border-border bg-surface-secondary p-0.5 h-8"
      >
        {PHOTO_ANGLES.map((a) => (
          <button
            key={a}
            type="button"
            role="tab"
            aria-selected={angle === a}
            onClick={() => onChangeAngle(a)}
            className={`px-2.5 rounded-md text-xs font-semibold cursor-pointer transition-colors ${
              angle === a ? 'bg-emerald-500 text-slate-950 font-bold' : 'text-muted hover:text-foreground'
            }`}
          >
            {ANGLE_LABELS[locale][a]}
          </button>
        ))}
      </div>

      <button
        type="button"
        onClick={onToggleUpload}
        className="h-8 px-3 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer"
      >
        <Plus className="w-3.5 h-3.5 stroke-[2.5]" aria-hidden="true" />
        <span>{t('Subir foto', 'Upload photo')}</span>
      </button>
    </div>
  );
}

export default function ProgressPhotosView({ clientId }: { clientId: string }) {
  const { locale, t } = useT();
  const { data: photos = [], error, isLoading, mutate } = useSWR<ProgressPhoto[]>(
    ['photos', clientId],
    () => getClientPhotos(clientId),
    { revalidateOnFocus: false }
  );

  const [angle, setAngle] = useState<PhotoAngle>('front');
  const [showUpload, setShowUpload] = useState(false);
  const [beforeId, setBeforeId] = useState<string | null>(null);
  const [currentId, setCurrentId] = useState<string | null>(null);

  const filtered = useMemo(() => photos.filter((p) => p.angle === angle), [photos, angle]);

  const currentPhoto = useMemo(
    () => filtered.find((p) => p.id === currentId) ?? filtered[0] ?? null,
    [filtered, currentId]
  );

  const beforePhoto = useMemo(() => {
    if (filtered.length < 2) return null;
    const explicit = filtered.find((p) => p.id === beforeId && p.id !== currentPhoto?.id);
    return explicit ?? filtered[filtered.length - 1] ?? null;
  }, [filtered, beforeId, currentPhoto]);

  const dateOptions = useMemo<VenefitSelectOption[]>(
    () => filtered.map((p) => ({ value: p.id, label: formatPhotoDate(p.date, locale) })),
    [filtered, locale]
  );

  const handleDelete = async (id: string) => {
    await deleteClientPhoto(id);
    void mutate();
  };

  if (isLoading && photos.length === 0) {
    return (
      <div role="status" aria-busy="true" className="grid grid-cols-2 gap-3">
        <div className="skeleton-block aspect-[3/4] w-full" />
        <div className="skeleton-block aspect-[3/4] w-full" />
      </div>
    );
  }

  if (error && photos.length === 0) {
    return (
      <div role="alert" className="rounded-xl border border-rose-500/35 bg-surface p-6 text-center space-y-3">
        <AlertCircle className="w-6 h-6 text-rose-500 mx-auto" aria-hidden="true" />
        <p className="text-xs text-muted">{t('No se pudieron cargar las fotos.', 'Could not load photos.')}</p>
        <button
          type="button"
          onClick={() => void mutate()}
          className="h-9 px-3.5 rounded-lg border border-border bg-surface-secondary text-xs font-semibold text-foreground inline-flex items-center gap-1.5 cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{t('Reintentar', 'Retry')}</span>
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <PhotosToolbar
        angle={angle}
        onChangeAngle={(next) => {
          setAngle(next);
          setBeforeId(null);
          setCurrentId(null);
        }}
        onToggleUpload={() => setShowUpload((prev) => !prev)}
      />

      {showUpload && (
        <PhotoUploadForm
          clientId={clientId}
          defaultAngle={angle}
          onCancel={() => setShowUpload(false)}
          onUploaded={(photo) => {
            setShowUpload(false);
            setAngle(photo.angle);
            setCurrentId(photo.id);
            void mutate();
          }}
        />
      )}

      <PhotosCompareSection
        angle={angle}
        filtered={filtered}
        beforePhoto={beforePhoto}
        currentPhoto={currentPhoto}
        dateOptions={dateOptions}
        onSelectBefore={setBeforeId}
        onSelectCurrent={setCurrentId}
        onDelete={(id) => void handleDelete(id)}
      />
    </div>
  );
}
