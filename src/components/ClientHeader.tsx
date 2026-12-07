import { useState } from 'react';
import { Calendar, Check, Edit3, Plus, Ruler, Target, Trash2, Weight } from 'lucide-react';
import type { Client, ClientPlan } from '../types';
import EditClientModal from './EditClientModal';
import PlanManagementModal from './PlanManagementModal';

interface ClientHeaderProps {
  client: Client | null;
  plans?: ClientPlan[];
  onOpenPlanBuilder: () => void;
  onDeleteClient: (clientId: string) => void;
  onUpdateClient?: (updatedClient: Client) => void;
  onPlansChanged?: () => void;
}

type HeaderOverlay = 'none' | 'confirm_delete' | 'edit_client' | 'plan_manager';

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
  if (confirming) {
    return (
      <div className="flex items-center gap-1 bg-rose-500/12 border border-rose-500/35 rounded-lg px-1.5 h-8">
        <button
          type="button"
          onClick={onConfirm}
          aria-label={`Confirmar eliminar cliente ${clientName}`}
          className="h-6 px-2 rounded bg-rose-500 hover:bg-rose-600 text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer"
        >
          <Check className="w-3 h-3" aria-hidden="true" />
          <span>Eliminar</span>
        </button>
        <button
          type="button"
          onClick={onCancel}
          aria-label="Cancelar eliminación"
          className="h-6 px-1.5 text-[11px] text-muted hover:text-foreground font-semibold cursor-pointer"
        >
          No
        </button>
      </div>
    );
  }
  return (
    <button
      type="button"
      onClick={onAskConfirm}
      aria-label={`Eliminar cliente ${clientName}`}
      title="Eliminar cliente"
      className="w-8 h-8 rounded-lg text-muted hover:text-rose-400 hover:bg-rose-500/10 flex items-center justify-center transition-colors cursor-pointer"
    >
      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
    </button>
  );
}

function ClientMetricsStrip({
  client,
  onEdit
}: {
  client: Client;
  onEdit?: () => void;
}) {
  const weightLabel = client.current_weight > 0 ? `${client.current_weight} kg` : '--';
  const heightLabel = client.height > 0 ? `${client.height} cm` : '--';
  return (
    <button
      type="button"
      onClick={onEdit}
      title="Editar peso, altura y perfil"
      aria-label={`Métricas: ${weightLabel}, ${heightLabel}. Haz clic para editar`}
      className="h-8 px-2.5 rounded-lg border border-border bg-surface-secondary hover:border-foreground/25 flex items-center gap-2.5 text-xs transition-colors cursor-pointer"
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
    </button>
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
  onOpenPlanBuilder: () => void;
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
  const [overlay, setOverlay] = useState<HeaderOverlay>('none');

  if (!client) return null;

  const planCountLabel = `${plans.length} ${plans.length === 1 ? 'Plan' : 'Planes'}`;

  return (
    <section aria-label={`Perfil de ${client.name}`} className="mb-3 rounded-xl border border-border bg-surface px-3 py-2.5 sm:px-4 sm:py-3">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-lg flex items-center justify-center text-sm font-black shrink-0 border border-emerald-500/30 bg-emerald-500/12 text-emerald-500">
            {client.name.charAt(0).toUpperCase() || 'C'}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 min-w-0">
              <h1 className="text-sm sm:text-base font-black tracking-tight text-foreground truncate font-heading">
                {client.name}
              </h1>
              <button
                type="button"
                onClick={() => setOverlay('plan_manager')}
                aria-label={`Gestionar planes de ${client.name}. ${planCountLabel}`}
                title="Ver y gestionar mesociclos"
                className="inline-flex items-center gap-1 h-6 px-2 rounded-md border border-emerald-500/30 bg-emerald-500/10 hover:bg-emerald-500/18 text-emerald-500 text-[11px] font-bold shrink-0 transition-colors cursor-pointer tabular-nums"
              >
                <Calendar className="w-3 h-3" aria-hidden="true" />
                <span>{planCountLabel}</span>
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
          <ClientMetricsStrip client={client} onEdit={onUpdateClient ? () => setOverlay('edit_client') : undefined} />

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={onOpenPlanBuilder}
              aria-label="Crear nuevo plan de entrenamiento"
              className="h-8 px-2.5 rounded-lg border border-emerald-500/35 bg-emerald-500/10 hover:bg-emerald-500/18 text-emerald-500 font-bold text-xs flex items-center gap-1 active:scale-95 transition-all cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5 stroke-[2.5]" aria-hidden="true" />
              <span>Plan</span>
            </button>

            {onUpdateClient && (
              <button
                type="button"
                onClick={() => setOverlay('edit_client')}
                aria-label={`Editar datos de ${client.name}`}
                title="Editar perfil"
                className="h-8 px-2 rounded-lg border border-border bg-surface-secondary hover:border-foreground/25 text-muted hover:text-foreground text-xs font-semibold flex items-center gap-1 transition-colors cursor-pointer"
              >
                <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                <span className="hidden md:inline">Editar</span>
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
