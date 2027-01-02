import { useState } from 'react';
import {
  ModalBackdrop,
  ModalContainer,
  ModalDialog,
  ModalHeader,
  ModalHeading,
  ModalBody,
  ModalFooter,
  Button,
  Chip,
  Card,
  CardContent
} from '@heroui/react';
import { Calendar, Trash2, Plus, Archive, ArchiveRestore, AlertCircle, Check, Copy, BookmarkPlus } from 'lucide-react';
import type { ClientPlan, PlanStatus, ProgramBlueprint } from '../types';
import { createProgramTemplate, deletePlan, getPlanBlueprint, toggleArchivePlan } from '../lib/api';
import { useT } from '../lib/i18n';
import { formatDateISO } from '../lib/utils';
import ModalCloseButton from './ModalCloseButton';

interface PlanManagementModalProps {
  isOpen: boolean;
  onClose: () => void;
  clientName: string;
  plans: ClientPlan[];
  onOpenPlanBuilder: (initialBlueprint?: ProgramBlueprint) => void;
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

  const handleClonePlan = async (plan: ClientPlan) => {
    try {
      setBusyPlanId(plan.id);
      const bp = await getPlanBlueprint(plan.id);
      if (!bp) return;
      onClose();
      onOpenPlanBuilder({
        ...bp,
        name: t(`${plan.name} (Bloque 2)`, `${plan.name} (Block 2)`)
      });
    } finally {
      setBusyPlanId(null);
    }
  };

  const handleSaveAsTemplate = async (plan: ClientPlan) => {
    try {
      setBusyPlanId(plan.id);
      const bp = await getPlanBlueprint(plan.id);
      if (!bp) return;
      await createProgramTemplate(bp);
    } finally {
      setBusyPlanId(null);
    }
  };

  return (
    <ModalBackdrop isOpen={isOpen} onOpenChange={(open) => !open && onClose()}>
      <ModalContainer size="lg" placement="center" className="p-2 sm:p-4">
        <ModalDialog className="w-full max-w-2xl mx-auto overflow-hidden border border-border bg-surface rounded-xl">
          <ModalHeader className="flex items-center justify-between border-b border-border pb-3.5 gap-2">
            <ModalHeading className="text-sm sm:text-base font-bold text-foreground tracking-tight min-w-0 truncate">
              {t(`Planes de ${clientName}`, `Programs: ${clientName}`)}
            </ModalHeading>
            <ModalCloseButton onClick={onClose} ariaLabel={t('Cerrar modal de gestión de planes', 'Close plans modal')} />
          </ModalHeader>

          <ModalBody className="py-4 sm:py-5 space-y-3.5 max-h-[70vh] overflow-y-auto">
            {plans.length === 0 ? (
              <Card className="border border-border shadow-xs bg-surface-secondary/40">
                <CardContent className="p-8 text-center">
                  <Calendar className="w-10 h-10 mx-auto mb-2.5 text-emerald-400/80" aria-hidden="true" />
                  <h4 className="text-sm font-bold text-foreground mb-1">
                    {t('Sin planes registrados', 'No plans yet')}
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
                    <span>{t('Crear plan', 'Create plan')}</span>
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
                      className="border border-border rounded-xl p-3 sm:p-4 bg-surface hover:border-foreground/20 transition-colors shadow-2xs space-y-2.5"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <h4 className="text-sm font-bold text-foreground truncate">
                              {p.name || t('Plan de entrenamiento', 'Training plan')}
                            </h4>
                            {status.kind !== 'active' && (
                              <Chip
                                size="sm"
                                variant="soft"
                                className={`text-[10px] font-semibold border h-5 px-1.5 ${status.chipClass}`}
                              >
                                {status.label}
                              </Chip>
                            )}
                          </div>
                          <p className="text-[11px] sm:text-xs text-muted font-medium mt-0.5 tabular-nums">
                            {p.start_date || '--'} {t('a', 'to')} {p.end_date || '--'}
                          </p>
                        </div>

                        <div className="flex items-center gap-1 self-end sm:self-auto shrink-0 flex-wrap justify-end">
                          <Button
                            size="sm"
                            variant="ghost"
                            isDisabled={isBusy}
                            onPress={() => void handleClonePlan(p)}
                            aria-label={t(`Clonar mesociclo ${p.name}`, `Clone program ${p.name}`)}
                            className="h-8 px-2 text-xs font-semibold text-emerald-500 hover:bg-emerald-500/10 rounded-lg"
                          >
                            <Copy className="w-3.5 h-3.5 mr-1" aria-hidden="true" />
                            <span>{t('Clonar', 'Clone')}</span>
                          </Button>

                          <Button
                            size="sm"
                            variant="ghost"
                            isDisabled={isBusy}
                            onPress={() => void handleSaveAsTemplate(p)}
                            aria-label={t(`Guardar ${p.name} como plantilla`, `Save ${p.name} as template`)}
                            className="h-8 px-2 text-xs font-semibold text-muted hover:text-foreground rounded-lg"
                          >
                            <BookmarkPlus className="w-3.5 h-3.5 mr-1" aria-hidden="true" />
                            <span>{t('Plantilla', 'Template')}</span>
                          </Button>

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
              <span>{t('Nuevo mesociclo', 'New program')}</span>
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
