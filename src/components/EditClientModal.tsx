import type React from 'react';
import { useState } from 'react';
import {
  Button,
  ModalBackdrop,
  ModalBody,
  ModalContainer,
  ModalDialog,
  ModalFooter,
  ModalHeader,
  ModalHeading
} from '@heroui/react';
import { RefreshCw } from 'lucide-react';
import { updateClient } from '../lib/api';
import { useT } from '../lib/i18n';
import type { Client } from '../types';
import ModalCloseButton from './ModalCloseButton';

interface EditClientModalProps {
  isOpen: boolean;
  onClose: () => void;
  client: Client;
  onClientUpdated: (updatedClient: Client) => void;
}

interface ClientFormState {
  name: string;
  email: string;
  phone: string;
  goal: string;
  weight: string;
  height: string;
  notes: string;
}

function buildInitialForm(client: Client): ClientFormState {
  return {
    name: client.name || '',
    email: client.email || '',
    phone: client.phone || '',
    goal: client.goal || '',
    weight: client.current_weight > 0 ? String(client.current_weight) : '',
    height: client.height > 0 ? String(client.height) : '',
    notes: client.notes || ''
  };
}

const INPUT_CLASS =
  'w-full h-10 px-3.5 rounded-xl border border-border bg-surface text-foreground font-medium text-xs sm:text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/50 focus-visible:border-emerald-500 focus:bg-background transition-colors';

export default function EditClientModal({
  isOpen,
  onClose,
  client,
  onClientUpdated
}: EditClientModalProps) {
  const { t } = useT();
  const [form, setForm] = useState<ClientFormState>(() => buildInitialForm(client));
  const [nameError, setNameError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const setField = <K extends keyof ClientFormState>(key: K, value: ClientFormState[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (key === 'name' && nameError) setNameError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) {
      setNameError(t('El nombre del cliente es obligatorio', 'Client name is required'));
      document.getElementById('edit-client-name')?.focus();
      return;
    }
    setNameError(null);

    try {
      setSaving(true);
      const updated = await updateClient(client.id, {
        name: form.name.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
        goal: form.goal.trim(),
        current_weight: form.weight ? Number.parseFloat(form.weight) : 0,
        height: form.height ? Number.parseFloat(form.height) : 0,
        notes: form.notes.trim()
      });

      if (updated) {
        onClientUpdated(updated);
        onClose();
      }
    } finally {
      setSaving(false);
    }
  };

  if (!isOpen) return null;

  return (
    <ModalBackdrop isOpen={isOpen} onOpenChange={(open) => !open && onClose()}>
      <ModalContainer size="lg" placement="center" className="p-2 sm:p-4">
        <ModalDialog className="w-full max-w-xl mx-auto overflow-hidden border border-border bg-surface rounded-xl">
          <ModalHeader className="flex items-center justify-between border-b border-border pb-3.5 gap-2">
            <ModalHeading className="text-sm sm:text-base font-bold text-foreground tracking-tight min-w-0 truncate">
              {t('Editar perfil del cliente', 'Edit client profile')}
            </ModalHeading>
            <ModalCloseButton onClick={onClose} ariaLabel={t('Cerrar modal de edición', 'Close edit modal')} />
          </ModalHeader>

          <form onSubmit={handleSubmit} noValidate>
            <ModalBody className="py-4 sm:py-5 space-y-4 max-h-[70vh] overflow-y-auto">
              <div className="space-y-1.5 min-w-0">
                <label htmlFor="edit-client-name" className="text-xs font-bold text-foreground block">
                  {t('Nombre', 'Name')} <span className="text-emerald-500">*</span>
                </label>
                <input
                  id="edit-client-name"
                  name="name"
                  autoComplete="name"
                  type="text"
                  required
                  aria-invalid={Boolean(nameError)}
                  aria-describedby={nameError ? 'edit-client-name-error' : undefined}
                  placeholder={t('Ej. Juan Pérez', 'e.g. Jordan Blake')}
                  value={form.name}
                  onChange={(e) => setField('name', e.target.value)}
                  className={INPUT_CLASS}
                />
                {nameError && (
                  <p id="edit-client-name-error" role="alert" className="text-xs text-rose-500 font-medium">
                    {nameError}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 sm:gap-4">
                <div className="space-y-1.5 min-w-0">
                  <label htmlFor="edit-client-email" className="text-xs font-bold text-foreground block">
                    {t('Correo Electrónico', 'Email')}
                  </label>
                  <input
                    id="edit-client-email"
                    name="email"
                    autoComplete="email"
                    spellCheck={false}
                    type="email"
                    placeholder={t('juan@email.com', 'jordan@email.com')}
                    value={form.email}
                    onChange={(e) => setField('email', e.target.value)}
                    className={INPUT_CLASS}
                  />
                </div>

                <div className="space-y-1.5 min-w-0">
                  <label htmlFor="edit-client-phone" className="text-xs font-bold text-foreground block">
                    {t('Teléfono / WhatsApp', 'Phone / WhatsApp')}
                  </label>
                  <input
                    id="edit-client-phone"
                    name="phone"
                    autoComplete="tel"
                    spellCheck={false}
                    type="tel"
                    placeholder="+1 555 014 2890"
                    value={form.phone}
                    onChange={(e) => setField('phone', e.target.value)}
                    className={INPUT_CLASS}
                  />
                </div>
              </div>

              <div className="space-y-1.5 min-w-0">
                <label htmlFor="edit-client-goal" className="text-xs font-bold text-foreground block">
                  {t('Objetivo Principal', 'Primary Goal')}
                </label>
                <input
                  id="edit-client-goal"
                  name="goal"
                  type="text"
                  placeholder={t('Ej. Hipertrofia y Ganancia de Fuerza', 'e.g. Hypertrophy & Strength Gain')}
                  value={form.goal}
                  onChange={(e) => setField('goal', e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 sm:gap-4">
                <div className="space-y-1.5 min-w-0">
                  <label htmlFor="edit-client-weight" className="text-xs font-bold text-foreground block">
                    {t('Peso Actual (kg)', 'Current Weight (kg)')}
                  </label>
                  <input
                    id="edit-client-weight"
                    name="weight"
                    spellCheck={false}
                    type="number"
                    step="0.1"
                    placeholder="75.0"
                    value={form.weight}
                    onChange={(e) => setField('weight', e.target.value)}
                    className={`${INPUT_CLASS} tabular-nums`}
                  />
                </div>

                <div className="space-y-1.5 min-w-0">
                  <label htmlFor="edit-client-height" className="text-xs font-bold text-foreground block">
                    {t('Altura (cm)', 'Height (cm)')}
                  </label>
                  <input
                    id="edit-client-height"
                    name="height"
                    spellCheck={false}
                    type="number"
                    step="0.5"
                    placeholder="175"
                    value={form.height}
                    onChange={(e) => setField('height', e.target.value)}
                    className={`${INPUT_CLASS} tabular-nums`}
                  />
                </div>
              </div>

              <div className="space-y-1.5 min-w-0">
                <label htmlFor="edit-client-notes" className="text-xs font-bold text-foreground block">
                  {t('Notas de Coaching & Consideraciones Médicas', 'Coaching Notes & Medical Considerations')}
                </label>
                <textarea
                  id="edit-client-notes"
                  name="notes"
                  rows={3}
                  placeholder={t(
                    'Antecedentes de lesiones, preferencias, disponibilidad horaria o indicaciones específicas…',
                    'Injury history, exercise preferences, schedule notes, or specific coaching cues…'
                  )}
                  value={form.notes}
                  onChange={(e) => setField('notes', e.target.value)}
                  className="w-full p-3 rounded-xl border border-border bg-surface text-foreground font-medium text-xs sm:text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/50 focus-visible:border-emerald-500 focus:bg-background transition-colors resize-none"
                />
              </div>
            </ModalBody>

            <ModalFooter className="border-t border-border pt-3.5 flex items-center justify-end gap-2.5">
              <Button type="button" variant="ghost" onPress={onClose} isDisabled={saving} className="font-bold text-xs h-9 sm:h-10 px-4">
                {t('Cancelar', 'Cancel')}
              </Button>
              <Button type="submit" variant="primary" isDisabled={saving} className="font-bold text-xs sm:text-sm h-9 sm:h-10 px-5 shadow-xs">
                {saving ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 mr-1.5 animate-spin" aria-hidden="true" />
                    <span>{t('Guardando…', 'Saving…')}</span>
                  </>
                ) : (
                  <span>{t('Guardar Cambios', 'Save Changes')}</span>
                )}
              </Button>
            </ModalFooter>
          </form>
        </ModalDialog>
      </ModalContainer>
    </ModalBackdrop>
  );
}
