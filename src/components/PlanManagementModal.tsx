import { useState } from 'react';
import {
  ModalBackdrop,
  ModalContainer,
  ModalDialog,
  ModalHeader,
  ModalHeading,
  ModalBody,
  ModalFooter,
  ModalCloseTrigger,
  Button,
  Chip,
  Card,
  CardContent
} from '@heroui/react';
import { Calendar, Trash2, Plus, Archive, ArchiveRestore, AlertCircle, Check } from 'lucide-react';
import type { ClientPlan, PlanStatus } from '../types';
import { deletePlan, toggleArchivePlan } from '../lib/api';
import { useT } from '../lib/i18n';
import { formatDateISO } from '../lib/utils';

interface PlanManagementModalProps {
  isOpen: boolean;
  onClose: () => void;
  clientName: string;
  plans: ClientPlan[];
  onOpenPlanBuilder: () => void;
  onPlansChanged: () => void;
}

export default function PlanManagementModal({
  isOpen,
  onClose,
  clientName,
  plans,
  onOpenPlanBuilder,
  onPlansChanged
}: PlanManagementModalProps) {
  const { t } = useT();
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [busyPlanId, setBusyPlanId] = useState<string | null>(null);
  const [todayStr] = useState(() => formatDateISO(new Date()));

  if (!isOpen) return null;

  const getPlanStatus = (plan: ClientPlan): PlanStatus => {
    if (plan.notes.includes('[ARCHIVADO]')) {
      return { kind: 'archived', label: t('Archivado', 'Archived'), chipClass: 'text-amber-400 border-amber-500/30 bg-amber-500/10' };
    }
    if (plan.end_date && todayStr > plan.end_date) {
      return { kind: 'finished', label: t('Finalizado', 'Finished'), chipClass: 'text-muted border-border bg-surface-secondary' };
    }
    if (plan.start_date && todayStr < plan.start_date) {
      return { kind: 'upcoming', label: t('Próximo', 'Upcoming'), chipClass: 'text-sky-400 border-sky-500/30 bg-sky-500/10' };
    }
    return { kind: 'active', label: t('Activo', 'Active'), chipClass: 'text-emerald-400 border-emerald-500/30 bg-emerald-500/10 font-bold' };
  };

  const handleToggleArchive = async (plan: ClientPlan) => {
    try {
      setBusyPlanId(plan.id);
      const isArchived = Boolean(plan.notes && plan.notes.includes('[ARCHIVADO]'));
      await toggleArchivePlan(plan.id, !isArchived);
      onPlansChanged();
    } finally {
      setBusyPlanId(null);
    }
  };

  const handleDelete = async (planId: string) => {
    try {
      setBusyPlanId(planId);
      await deletePlan(planId);
      setConfirmDeleteId(null);
      onPlansChanged();
    } finally {
      setBusyPlanId(null);
    }
  };

  return (
    <ModalBackdrop isOpen={isOpen} onOpenChange={(open) => !open && onClose()}>
      <ModalContainer size="lg" placement="center" className="p-2 sm:p-4">
        <ModalDialog className="w-full max-w-2xl mx-auto overflow-hidden border border-border bg-surface rounded-xl">
          <ModalHeader className="flex items-start sm:items-center justify-between border-b border-border pb-3.5 gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-xl border border-emerald-500/30 bg-emerald-500/10 flex items-center justify-center shrink-0 text-emerald-400">
                <Calendar className="w-5 h-5" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <ModalHeading className="text-sm sm:text-base font-extrabold text-foreground tracking-tight">
                  {t(`Mesociclos y Planes: ${clientName}`, `Programs & Blocks: ${clientName}`)}
                </ModalHeading>
                <p className="text-[11px] sm:text-xs font-medium text-muted truncate">
                  {t('Historial de periodización, estado de mesociclos y archivado', 'Periodization history, active blocks, and archiving')}
                </p>
              </div>
            </div>
            <ModalCloseTrigger onClick={onClose} aria-label={t('Cerrar modal de gestión de planes', 'Close plans modal')} />
          </ModalHeader>

          <ModalBody className="py-4 sm:py-5 space-y-3.5 max-h-[70vh] overflow-y-auto">
            {plans.length === 0 ? (
              <Card className="border border-border shadow-xs bg-surface-secondary/40">
                <CardContent className="p-8 text-center">
                  <Calendar className="w-10 h-10 mx-auto mb-2.5 text-emerald-400/80" aria-hidden="true" />
                  <h4 className="text-sm font-bold text-foreground mb-1">
                    {t('Sin Planes Registrados', 'No Plans Yet')}
                  </h4>
                  <p className="text-xs text-muted max-w-xs mx-auto mb-4">
                    {t('Este cliente aún no tiene un plan replicado asignado.', 'This athlete does not have a replicated training block yet.')}
                  </p>
                  <Button
                    size="sm"
                    variant="primary"
                    onPress={() => {
                      onClose();
                      onOpenPlanBuilder();
                    }}
                    className="font-bold text-xs"
                  >
                    <Plus className="w-3.5 h-3.5 mr-1" aria-hidden="true" />
                    <span>{t('Crear Plan', 'Create Plan')}</span>
                  </Button>
                </CardContent>
              </Card>
            ) : (
              <div className="space-y-2.5">
                {plans.map((p) => {
                  const status = getPlanStatus(p);
                  const isBusy = busyPlanId === p.id;
                  const isConfirming = confirmDeleteId === p.id;

                  return (
                    <div
                      key={p.id}
                      className="border border-border rounded-xl p-3 sm:p-4 bg-surface hover:border-foreground/20 transition-all shadow-2xs space-y-2.5"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <h4 className="text-sm font-extrabold text-foreground truncate">
                              {p.name || t('Plan de Entrenamiento', 'Training Plan')}
                            </h4>
                            <Chip
                              size="sm"
                              variant="soft"
                              className={`text-[10px] uppercase font-bold border h-5 px-1.5 ${status.chipClass}`}
                            >
                              {status.label}
                            </Chip>
                          </div>
                          <p className="text-[11px] sm:text-xs text-muted font-medium mt-0.5 tabular-nums">
                            {p.start_date || '--'} {t('a', 'to')} {p.end_date || '--'}
                          </p>
                        </div>

                        <div className="flex items-center gap-1.5 self-end sm:self-auto shrink-0">
                          <Button
                            size="sm"
                            variant="ghost"
                            isDisabled={isBusy}
                            onPress={() => handleToggleArchive(p)}
                            aria-label={
                              status.kind === 'archived'
                                ? t(`Reactivar ${p.name}`, `Restore ${p.name}`)
                                : t(`Archivar ${p.name}`, `Archive ${p.name}`)
                            }
                            className="h-8 px-2.5 text-xs font-semibold text-muted hover:text-foreground rounded-lg"
                          >
                            {status.kind === 'archived' ? (
                              <>
                                <ArchiveRestore className="w-3.5 h-3.5 mr-1 text-emerald-400" aria-hidden="true" />
                                <span>{t('Reactivar', 'Restore')}</span>
                              </>
                            ) : (
                              <>
                                <Archive className="w-3.5 h-3.5 mr-1" aria-hidden="true" />
                                <span>{t('Archivar', 'Archive')}</span>
                              </>
                            )}
                          </Button>

                          {isConfirming ? (
                            <div className="flex items-center gap-1 bg-rose-500/10 border border-rose-500/30 rounded-lg p-0.5">
                              <Button
                                size="sm"
                                variant="danger"
                                isDisabled={isBusy}
                                onPress={() => handleDelete(p.id)}
                                aria-label={t('Confirmar eliminación del plan', 'Confirm plan deletion')}
                                className="h-7 px-2 text-[10px] font-bold bg-rose-500 hover:bg-rose-600 text-white"
                              >
                                <Check className="w-3 h-3 mr-1" aria-hidden="true" />
                                <span>{t('¿Eliminar?', 'Delete?')}</span>
                              </Button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="h-7 px-1.5 text-[10px] text-muted hover:text-foreground cursor-pointer font-medium"
                              >
                                {t('Cancelar', 'Cancel')}
                              </button>
                            </div>
                          ) : (
                            <Button
                              isIconOnly
                              size="sm"
                              variant="ghost"
                              isDisabled={isBusy}
                              onPress={() => setConfirmDeleteId(p.id)}
                              aria-label={t(`Eliminar plan ${p.name}`, `Delete plan ${p.name}`)}
                              className="h-8 w-8 text-muted hover:text-rose-400 hover:bg-rose-500/10 rounded-lg"
                            >
                              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                            </Button>
                          )}
                        </div>
                      </div>

                      {isConfirming && (
                        <div className="flex items-center gap-1.5 text-[11px] text-rose-400/90 bg-rose-500/[0.06] p-2 rounded-lg border border-rose-500/20">
                          <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span>
                            {t(
                              'Esta acción eliminará todas las rutinas diarias y ejercicios programados bajo este plan.',
                              'This will delete all daily routines and exercises scheduled under this plan.'
                            )}
                          </span>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </ModalBody>

          <ModalFooter className="border-t border-border pt-3.5 flex items-center justify-between gap-2.5">
            <Button
              size="sm"
              variant="outline"
              onPress={() => {
                onClose();
                onOpenPlanBuilder();
              }}
              className="font-bold text-xs sm:text-sm h-9 sm:h-10 px-3.5 border-emerald-500/40 text-emerald-400 hover:bg-emerald-500/10 rounded-xl"
            >
              <Plus className="w-3.5 h-3.5 mr-1" aria-hidden="true" />
              <span>{t('Nuevo Mesociclo', 'New Program')}</span>
            </Button>

            <Button
              size="sm"
              variant="ghost"
              onPress={onClose}
              className="font-bold text-xs h-9 sm:h-10 px-4"
            >
              {t('Cerrar', 'Close')}
            </Button>
          </ModalFooter>
        </ModalDialog>
      </ModalContainer>
    </ModalBackdrop>
  );
}
