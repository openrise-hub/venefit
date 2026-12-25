import { ModalBackdrop, ModalContainer, ModalDialog, ModalHeader, ModalHeading } from '@heroui/react';
import { useT } from '../lib/i18n';
import type { Exercise } from '../types';
import ExerciseCatalogPicker from './ExerciseCatalogPicker';
import ModalCloseButton from './ModalCloseButton';

interface ExerciseSelectorModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAddExercises: (exercises: Exercise[]) => void;
}

export default function ExerciseSelectorModal({ isOpen, onClose, onAddExercises }: ExerciseSelectorModalProps) {
  const { t } = useT();

  if (!isOpen) return null;

  return (
    <ModalBackdrop isOpen={isOpen} onOpenChange={(open) => !open && onClose()}>
      <ModalContainer size="lg" placement="center" className="p-2 sm:p-4">
        <ModalDialog className="w-full max-w-2xl mx-auto overflow-hidden border border-border bg-surface rounded-xl">
          <ModalHeader className="flex items-center justify-between border-b border-border pb-3.5 gap-2">
            <ModalHeading className="text-sm sm:text-base font-bold text-foreground min-w-0 truncate">
              {t('Catálogo de ejercicios', 'Exercise catalog')}
            </ModalHeading>
            <ModalCloseButton
              onClick={onClose}
              ariaLabel={t('Cerrar catálogo de ejercicios', 'Close exercise catalog')}
            />
          </ModalHeader>

          <ExerciseCatalogPicker
            onCancel={onClose}
            onConfirm={(exercises) => {
              onAddExercises(exercises);
              onClose();
            }}
          />
        </ModalDialog>
      </ModalContainer>
    </ModalBackdrop>
  );
}
