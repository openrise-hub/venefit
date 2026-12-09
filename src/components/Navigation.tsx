import { Calendar, Plus, Users } from 'lucide-react';
import { useT } from '../lib/i18n';

interface NavigationProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  onOpenPlanBuilder: () => void;
}

export default function Navigation({
  activeTab,
  setActiveTab,
  onOpenPlanBuilder
}: NavigationProps) {
  const { t } = useT();

  return (
    <nav
      aria-label={t('Navegación móvil principal', 'Primary mobile navigation')}
      className="lg:hidden fixed bottom-0 left-0 right-0 z-40 border-t border-border bg-background safe-bottom transition-colors"
    >
      <div className="max-w-lg mx-auto h-14 px-3 grid grid-cols-3 items-center gap-2">
        <button
          type="button"
          onClick={() => setActiveTab('workout')}
          aria-label={t('Rutinas y Calendario', 'Workouts & Calendar')}
          aria-current={activeTab === 'workout' ? 'page' : undefined}
          className={`relative h-12 rounded-lg flex flex-col items-center justify-center gap-0.5 active:scale-95 transition-transform cursor-pointer ${
            activeTab === 'workout'
              ? 'text-emerald-500 font-black'
              : 'text-muted hover:text-foreground font-semibold'
          }`}
        >
          {activeTab === 'workout' && (
            <span
              className="absolute top-0 left-1/2 -translate-x-1/2 w-8 h-0.5 rounded-full bg-emerald-500"
              aria-hidden="true"
            />
          )}
          <Calendar
            className={`w-5 h-5 ${activeTab === 'workout' ? 'stroke-[2.4]' : 'stroke-[1.9]'}`}
            aria-hidden="true"
          />
          <span className="text-[11px] leading-none">{t('Rutinas', 'Workouts')}</span>
        </button>

        <button
          type="button"
          onClick={onOpenPlanBuilder}
          aria-label={t('Crear nuevo plan de entrenamiento', 'Create new training plan')}
          className="h-11 rounded-lg bg-emerald-500 hover:bg-emerald-400 active:scale-95 text-slate-950 font-black text-xs flex items-center justify-center gap-1.5 transition-transform cursor-pointer"
        >
          <Plus className="w-4 h-4 stroke-[2.75]" aria-hidden="true" />
          <span>{t('Plan', 'Plan')}</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('clients')}
          aria-label={t('Lista de Clientes', 'Client Roster')}
          aria-current={activeTab === 'clients' ? 'page' : undefined}
          className={`relative h-12 rounded-lg flex flex-col items-center justify-center gap-0.5 active:scale-95 transition-transform cursor-pointer ${
            activeTab === 'clients'
              ? 'text-emerald-500 font-black'
              : 'text-muted hover:text-foreground font-semibold'
          }`}
        >
          {activeTab === 'clients' && (
            <span
              className="absolute top-0 left-1/2 -translate-x-1/2 w-8 h-0.5 rounded-full bg-emerald-500"
              aria-hidden="true"
            />
          )}
          <Users
            className={`w-5 h-5 ${activeTab === 'clients' ? 'stroke-[2.4]' : 'stroke-[1.9]'}`}
            aria-hidden="true"
          />
          <span className="text-[11px] leading-none">{t('Clientes', 'Clients')}</span>
        </button>
      </div>
    </nav>
  );
}
