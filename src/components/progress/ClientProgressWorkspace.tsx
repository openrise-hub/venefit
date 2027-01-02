import { useState } from 'react';
import { CalendarCheck, Camera, Ruler, Trophy } from 'lucide-react';
import { useT } from '../../lib/i18n';
import AdherenceView from './AdherenceView';
import BodyMeasurementsView from './BodyMeasurementsView';
import ExercisePrsView from './ExercisePrsView';
import ProgressPhotosView from './ProgressPhotosView';

type ProgressSubTab = 'measurements' | 'photos' | 'prs' | 'adherence';

export default function ClientProgressWorkspace({ clientId }: { clientId: string }) {
  const { t } = useT();
  const [subTab, setSubTab] = useState<ProgressSubTab>('measurements');

  const tabs: Array<{ id: ProgressSubTab; label: string; Icon: typeof Ruler }> = [
    { id: 'measurements', label: t('Medidas', 'Measurements'), Icon: Ruler },
    { id: 'photos', label: t('Fotos', 'Photos'), Icon: Camera },
    { id: 'prs', label: t('Ejercicios y PRs', 'Exercises & PRs'), Icon: Trophy },
    { id: 'adherence', label: t('Adherencia', 'Adherence'), Icon: CalendarCheck }
  ];

  return (
    <div className="space-y-4">
      <div
        role="tablist"
        aria-label={t('Secciones de progreso del atleta', 'Athlete progress sections')}
        className="flex items-center gap-1 p-1 rounded-lg border border-border bg-surface-secondary/60 overflow-x-auto max-w-full"
      >
        {tabs.map(({ id, label, Icon }) => {
          const active = subTab === id;
          return (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setSubTab(id)}
              className={`h-8 px-3 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                active
                  ? 'bg-emerald-500 text-slate-950 font-bold'
                  : 'text-muted hover:text-foreground hover:bg-surface'
              }`}
            >
              <Icon className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{label}</span>
            </button>
          );
        })}
      </div>

      {subTab === 'measurements' && <BodyMeasurementsView key={`bm-${clientId}`} clientId={clientId} />}
      {subTab === 'photos' && <ProgressPhotosView key={`ph-${clientId}`} clientId={clientId} />}
      {subTab === 'prs' && <ExercisePrsView key={`pr-${clientId}`} clientId={clientId} />}
      {subTab === 'adherence' && <AdherenceView key={`ad-${clientId}`} clientId={clientId} />}
    </div>
  );
}
