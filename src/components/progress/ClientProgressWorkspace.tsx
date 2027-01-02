import { useState } from 'react';
import { Camera, Ruler } from 'lucide-react';
import { useT } from '../../lib/i18n';
import BodyMeasurementsView from './BodyMeasurementsView';
import ProgressPhotosView from './ProgressPhotosView';

type ProgressSubTab = 'measurements' | 'photos';

export default function ClientProgressWorkspace({ clientId }: { clientId: string }) {
  const { t } = useT();
  const [subTab, setSubTab] = useState<ProgressSubTab>('measurements');

  return (
    <div className="space-y-4">
      <div
        role="tablist"
        aria-label={t('Secciones de progreso del atleta', 'Athlete progress sections')}
        className="inline-flex items-center gap-1 p-1 rounded-lg border border-border bg-surface-secondary/60"
      >
        <button
          type="button"
          role="tab"
          aria-selected={subTab === 'measurements'}
          onClick={() => setSubTab('measurements')}
          className={`h-8 px-3 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
            subTab === 'measurements'
              ? 'bg-emerald-500 text-slate-950 font-bold'
              : 'text-muted hover:text-foreground hover:bg-surface'
          }`}
        >
          <Ruler className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{t('Medidas', 'Measurements')}</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={subTab === 'photos'}
          onClick={() => setSubTab('photos')}
          className={`h-8 px-3 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
            subTab === 'photos'
              ? 'bg-emerald-500 text-slate-950 font-bold'
              : 'text-muted hover:text-foreground hover:bg-surface'
          }`}
        >
          <Camera className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{t('Fotos', 'Photos')}</span>
        </button>
      </div>

      {subTab === 'measurements' ? (
        <BodyMeasurementsView key={`bm-${clientId}`} clientId={clientId} />
      ) : (
        <ProgressPhotosView key={`ph-${clientId}`} clientId={clientId} />
      )}
    </div>
  );
}
