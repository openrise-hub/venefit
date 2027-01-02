import { useState } from 'react';
import { Calendar, Check, ChevronRight, Edit3, Plus, Ruler, Share2, Target, Trash2, Weight } from 'lucide-react';
import { formatPlural, useT } from '../lib/i18n';
import type { Client, ClientPlan, ProgramBlueprint } from '../types';
import EditClientModal from './EditClientModal';
import PlanManagementModal from './PlanManagementModal';
import ShareClientModal from './ShareClientModal';

interface ClientHeaderProps {
  client: Client | null;
  plans?: ClientPlan[];
  onOpenPlanBuilder: (initialBlueprint?: ProgramBlueprint) => void;
  onDeleteClient: (clientId: string) => void;
  onUpdateClient?: (updatedClient: Client) => void;
  onPlansChanged?: () => void;
}

type HeaderOverlay = 'none' | 'confirm_delete' | 'edit_client' | 'plan_manager' | 'share_client';

const EMPTY_PLANS: ClientPlan[] = [];

function ClientDeleteControl({
  clientName,
  confirming,
  onAskConfirm,
  onConfirm,
  onCancel
}: {
  clientName: string;
  confirming: boolean;
  onAskConfirm: () => void;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const { t } = useT();
  if (confirming) {
    return (
      <div className="flex items-center gap-1 bg-rose-500/12 border border-rose-500/35 rounded-lg px-1.5 h-8">
        <button
          type="button"
          onClick={onConfirm}
          aria-label={t(`Confirmar eliminar cliente ${clientName}`, `Confirm delete client ${clientName}`)}
          className="h-6 px-2 rounded bg-rose-500 hover:bg-rose-600 text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer"
        >
          <Check className="w-3 h-3" aria-hidden="true" />
          <span>{t('Eliminar', 'Delete')}</span>
        </button>
        <button
          type="button"
          onClick={onCancel}
          aria-label={t('Cancelar eliminación', 'Cancel deletion')}
          className="h-6 px-1.5 text-[11px] text-muted hover:text-foreground font-semibold cursor-pointer"
        >
          {t('No', 'No')}
        </button>
      </div>
    );
  }
  return (
    <button
      type="button"
      onClick={onAskConfirm}
      aria-label={t(`Eliminar cliente ${clientName}`, `Delete client ${clientName}`)}
      title={t('Eliminar cliente', 'Delete client')}
      className="w-8 h-8 rounded-lg text-muted hover:text-rose-400 hover:bg-rose-500/10 flex items-center justify-center transition-colors cursor-pointer"
    >
      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
    </button>
  );
}

function ClientMetricsStrip({ client }: { client: Client }) {
  const { t } = useT();
  const weightLabel = client.current_weight > 0 ? `${client.current_weight} kg` : '--';
  const heightLabel = client.height > 0 ? `${client.height} cm` : '--';
  return (
    <div
      role="group"
      aria-label={t(`Métricas corporales: ${weightLabel}, ${heightLabel}`, `Body metrics: ${weightLabel}, ${heightLabel}`)}
      className="h-8 px-2.5 rounded-lg border border-border/70 bg-surface-secondary/60 flex items-center gap-2.5 text-xs"
    >
      <span className="inline-flex items-center gap-1 tabular-nums">
        <Weight className="w-3.5 h-3.5 text-emerald-500" aria-hidden="true" />
        <strong className="font-bold text-foreground">{weightLabel}</strong>
      </span>
      <span className="text-border" aria-hidden="true">|</span>
      <span className="inline-flex items-center gap-1 tabular-nums">
        <Ruler className="w-3.5 h-3.5 text-emerald-500" aria-hidden="true" />
        <strong className="font-bold text-foreground">{heightLabel}</strong>
      </span>
    </div>
  );
}

function ClientHeaderModals({
  overlay,
  client,
  plans,
  onClose,
  onUpdateClient,
  onOpenPlanBuilder,
  onPlansChanged
}: {
  overlay: HeaderOverlay;
  client: Client;
  plans: ClientPlan[];
  onClose: () => void;
  onUpdateClient?: (updatedClient: Client) => void;
  onOpenPlanBuilder: (initialBlueprint?: ProgramBlueprint) => void;
  onPlansChanged?: () => void;
}) {
  if (overlay === 'edit_client' && onUpdateClient) {
    return <EditClientModal isOpen onClose={onClose} client={client} onClientUpdated={onUpdateClient} />;
  }
  if (overlay === 'plan_manager') {
    return (
      <PlanManagementModal
        isOpen
        onClose={onClose}
        clientName={client.name}
        plans={plans}
        onOpenPlanBuilder={onOpenPlanBuilder}
        onPlansChanged={() => onPlansChanged?.()}
      />
    );
  }
  if (overlay === 'share_client') {
    return <ShareClientModal isOpen onClose={onClose} client={client} />;
  }
  return null;
}

export default function ClientHeader({
  client,
  plans = EMPTY_PLANS,
  onOpenPlanBuilder,
  onDeleteClient,
  onUpdateClient,
  onPlansChanged
}: ClientHeaderProps) {
  const { locale, t } = useT();
  const [overlay, setOverlay] = useState<HeaderOverlay>('none');

  if (!client) return null;

  const planCountLabel = formatPlural(
    plans.length,
    { es: ['plan', 'planes'], en: ['plan', 'plans'] },
    locale
  );

  return (
    <section aria-label={t(`Perfil de ${client.name}`, `${client.name} profile`)} className="pb-3 mb-3 border-b border-border/80">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-lg flex items-center justify-center text-sm font-bold shrink-0 border border-emerald-500/30 bg-emerald-500/12 text-emerald-500">
            {client.name.charAt(0).toUpperCase() || 'C'}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 min-w-0">
              <h1 className="text-sm sm:text-base font-bold tracking-tight text-foreground truncate [overflow-wrap:anywhere] font-heading">
                {client.name}
              </h1>
              <button
                type="button"
                onClick={() => setOverlay('plan_manager')}
                aria-label={t(`Gestionar planes de ${client.name}. ${planCountLabel}`, `Manage plans for ${client.name}. ${planCountLabel}`)}
                title={t('Ver y gestionar mesociclos', 'View and manage training blocks')}
                className="inline-flex items-center gap-1 h-6 pl-2 pr-1.5 rounded-md border border-emerald-500/35 bg-emerald-500/10 hover:bg-emerald-500/20 hover:border-emerald-500/60 active:scale-95 text-emerald-500 text-[11px] font-semibold shrink-0 transition-[background-color,border-color,color,transform] duration-150 cursor-pointer tabular-nums"
              >
                <Calendar className="w-3 h-3" aria-hidden="true" />
                <span>{planCountLabel}</span>
                <ChevronRight className="w-3 h-3 opacity-80" aria-hidden="true" />
              </button>
            </div>

            {client.goal && (
              <p className="text-[11px] sm:text-xs flex items-center gap-1 mt-0.5 text-muted truncate">
                <Target className="w-3 h-3 text-emerald-500 shrink-0" aria-hidden="true" />
                <span className="truncate">{client.goal}</span>
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center justify-between sm:justify-end gap-1.5 flex-wrap pt-2 sm:pt-0 border-t sm:border-t-0 border-border/60">
          <ClientMetricsStrip client={client} />

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => onOpenPlanBuilder()}
              aria-label={t('Crear nuevo plan de entrenamiento', 'Create new training plan')}
              className="h-8 px-2.5 rounded-lg border border-emerald-500/35 bg-emerald-500/10 hover:bg-emerald-500/18 text-emerald-500 font-semibold text-xs flex items-center gap-1 active:scale-95 transition-[background-color,border-color,color,transform] duration-150 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5 stroke-[2.25]" aria-hidden="true" />
              <span>{t('Nuevo plan', 'New plan')}</span>
            </button>

            <button
              type="button"
              onClick={() => setOverlay('share_client')}
              aria-label={t(`Compartir plan con ${client.name}`, `Share plan with ${client.name}`)}
              title={t('Compartir enlace de solo lectura', 'Share read-only link')}
              className="h-8 px-2.5 rounded-lg border border-border bg-surface-secondary hover:border-emerald-500/40 text-foreground/85 hover:text-emerald-500 text-xs font-semibold flex items-center gap-1 transition-colors cursor-pointer"
            >
              <Share2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">{t('Compartir', 'Share')}</span>
            </button>

            {onUpdateClient && (
              <button
                type="button"
                onClick={() => setOverlay('edit_client')}
                aria-label={t(`Editar datos de ${client.name}`, `Edit ${client.name} profile`)}
                title={t('Editar perfil y métricas', 'Edit profile & metrics')}
                className="h-8 px-2.5 rounded-lg border border-border bg-surface-secondary hover:border-foreground/30 text-foreground/85 hover:text-foreground text-xs font-semibold flex items-center gap-1 active:scale-95 transition-[background-color,border-color,color,transform] duration-150 cursor-pointer"
              >
                <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t('Editar', 'Edit')}</span>
              </button>
            )}

            <ClientDeleteControl
              clientName={client.name}
              confirming={overlay === 'confirm_delete'}
              onAskConfirm={() => setOverlay('confirm_delete')}
              onConfirm={() => {
                setOverlay('none');
                onDeleteClient(client.id);
              }}
              onCancel={() => setOverlay('none')}
            />
          </div>
        </div>
      </div>

      <ClientHeaderModals
        overlay={overlay}
        client={client}
        plans={plans}
        onClose={() => setOverlay('none')}
        onUpdateClient={onUpdateClient}
        onOpenPlanBuilder={onOpenPlanBuilder}
        onPlansChanged={onPlansChanged}
      />
    </section>
  );
}
