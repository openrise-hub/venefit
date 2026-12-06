import React, { useState, useEffect } from 'react';
import { Target, Weight, Ruler, Trash2, Plus, Check, Edit3, Calendar } from 'lucide-react';
import { Client, ClientPlan } from '../types';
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

export default function ClientHeader({
  client,
  plans = [],
  onOpenPlanBuilder,
  onDeleteClient,
  onUpdateClient,
  onPlansChanged
}: ClientHeaderProps) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isPlanManagerOpen, setIsPlanManagerOpen] = useState(false);

  // Reset inline delete confirmation whenever active client changes
  useEffect(() => {
    setConfirmDelete(false);
  }, [client?.id]);

  if (!client) return null;

  const hasWeight = client.current_weight != null && client.current_weight > 0;
  const hasHeight = client.height != null && client.height > 0;

  const handleDelete = () => {
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }
    onDeleteClient(client.id);
    setConfirmDelete(false);
  };

  return (
    <section
      aria-label={`Perfil de ${client.name}`}
      className="mb-3 rounded-xl border border-border bg-surface px-3 py-2.5 sm:px-4 sm:py-3"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        {/* Identity & Goal */}
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-lg flex items-center justify-center text-sm font-black shrink-0 border border-emerald-500/30 bg-emerald-500/12 text-emerald-500">
            {client.name ? client.name.charAt(0).toUpperCase() : 'C'}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 min-w-0">
              <h1 className="text-sm sm:text-base font-black tracking-tight text-foreground truncate font-heading">
                {client.name}
              </h1>
              <button
                type="button"
                onClick={() => setIsPlanManagerOpen(true)}
                aria-label={`Gestionar planes de ${client.name}. ${plans.length} plan${plans.length !== 1 ? 'es' : ''} registrado${plans.length !== 1 ? 's' : ''}`}
                title="Ver y gestionar mesociclos"
                className="inline-flex items-center gap-1 h-6 px-2 rounded-md border border-emerald-500/30 bg-emerald-500/10 hover:bg-emerald-500/18 text-emerald-500 text-[11px] font-bold shrink-0 transition-colors cursor-pointer tabular-nums"
              >
                <Calendar className="w-3 h-3" aria-hidden="true" />
                <span>{plans.length} {plans.length === 1 ? 'Plan' : 'Planes'}</span>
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

        {/* Compact Metrics & Actions Row */}
        <div className="flex items-center justify-between sm:justify-end gap-1.5 flex-wrap pt-2 sm:pt-0 border-t sm:border-t-0 border-border/60">
          {/* Unified clickable metrics strip */}
          <button
            type="button"
            onClick={() => onUpdateClient && setIsEditModalOpen(true)}
            title="Editar peso, altura y perfil"
            aria-label={`Métricas: ${hasWeight ? `${client.current_weight} kg` : 'peso sin registrar'}, ${hasHeight ? `${client.height} cm` : 'altura sin registrar'}. Haz clic para editar`}
            className="h-8 px-2.5 rounded-lg border border-border bg-surface-secondary hover:border-foreground/25 flex items-center gap-2.5 text-xs transition-colors cursor-pointer"
          >
            <span className="inline-flex items-center gap-1 tabular-nums">
              <Weight className="w-3.5 h-3.5 text-emerald-500" aria-hidden="true" />
              <strong className="font-bold text-foreground">
                {hasWeight ? `${client.current_weight} kg` : '--'}
              </strong>
            </span>
            <span className="text-border" aria-hidden="true">|</span>
            <span className="inline-flex items-center gap-1 tabular-nums">
              <Ruler className="w-3.5 h-3.5 text-emerald-500" aria-hidden="true" />
              <strong className="font-bold text-foreground">
                {hasHeight ? `${client.height} cm` : '--'}
              </strong>
            </span>
          </button>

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
                onClick={() => setIsEditModalOpen(true)}
                aria-label={`Editar datos de ${client.name}`}
                title="Editar perfil"
                className="h-8 px-2 rounded-lg border border-border bg-surface-secondary hover:border-foreground/25 text-muted hover:text-foreground text-xs font-semibold flex items-center gap-1 transition-colors cursor-pointer"
              >
                <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                <span className="hidden md:inline">Editar</span>
              </button>
            )}

            {confirmDelete ? (
              <div className="flex items-center gap-1 bg-rose-500/12 border border-rose-500/35 rounded-lg px-1.5 h-8">
                <button
                  type="button"
                  onClick={handleDelete}
                  aria-label={`Confirmar eliminar cliente ${client.name}`}
                  className="h-6 px-2 rounded bg-rose-500 hover:bg-rose-600 text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                >
                  <Check className="w-3 h-3" aria-hidden="true" />
                  <span>Eliminar</span>
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  aria-label="Cancelar eliminación"
                  className="h-6 px-1.5 text-[11px] text-muted hover:text-foreground font-semibold cursor-pointer"
                >
                  No
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                aria-label={`Eliminar cliente ${client.name}`}
                title="Eliminar cliente"
                className="w-8 h-8 rounded-lg text-muted hover:text-rose-400 hover:bg-rose-500/10 flex items-center justify-center transition-colors cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Edit Client Modal */}
      {isEditModalOpen && onUpdateClient && (
        <EditClientModal
          isOpen={isEditModalOpen}
          onClose={() => setIsEditModalOpen(false)}
          client={client}
          onClientUpdated={onUpdateClient}
        />
      )}

      {/* Plan Management Modal */}
      {isPlanManagerOpen && (
        <PlanManagementModal
          isOpen={isPlanManagerOpen}
          onClose={() => setIsPlanManagerOpen(false)}
          clientId={client.id}
          clientName={client.name}
          plans={plans}
          onOpenPlanBuilder={onOpenPlanBuilder}
          onPlansChanged={() => {
            onPlansChanged?.();
          }}
        />
      )}
    </section>
  );
}
