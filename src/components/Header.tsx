import { useMemo } from 'react';
import { Plus, Users } from 'lucide-react';
import { getCurrentTrainer } from '../lib/auth';
import type { Client } from '../types';
import { SignOutButton, ThemeToggleButton } from './ToolbarControls';
import VenefitLogo from './VenefitLogo';
import VenefitSelect from './VenefitSelect';

interface HeaderProps {
  clients?: Client[];
  selectedClient?: Client | null;
  onSelectClient: (client: Client) => void;
  onOpenNewClientModal: () => void;
}

const EMPTY_CLIENTS: Client[] = [];

export default function Header({
  clients = EMPTY_CLIENTS,
  selectedClient,
  onSelectClient,
  onOpenNewClientModal
}: HeaderProps) {
  const currentTrainer = getCurrentTrainer();
  const clientOptions = useMemo(() => clients.map((c) => ({ value: c.id, label: c.name })), [clients]);

  return (
    <>
      <header className="lg:hidden fixed top-0 inset-x-0 z-30 border-b border-border bg-background safe-top px-3 pb-2 transition-colors">
        <div className="flex items-center gap-2 h-11">
          <VenefitLogo className="w-8 h-8 rounded-lg border border-border shrink-0" label="Venefit" />

          <div className="flex-1 min-w-0">
            <label htmlFor="client-selector-mobile" className="sr-only">
              Seleccionar cliente activo
            </label>
            <VenefitSelect
              id="client-selector-mobile"
              aria-label="Seleccionar cliente activo"
              value={selectedClient ? selectedClient.id : ''}
              onChange={(clientId) => {
                const found = clients.find((c) => c.id === clientId);
                if (found) onSelectClient(found);
              }}
              options={clientOptions}
              placeholder="Sin clientes"
              disabled={clients.length === 0}
              startIcon={<Users className="w-3.5 h-3.5 text-emerald-500" />}
              surfaceTone="surface"
              triggerClassName="h-9 font-bold rounded-lg"
            />
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={onOpenNewClientModal}
              aria-label="Agregar nuevo cliente"
              title="Nuevo Cliente"
              className="w-9 h-9 rounded-lg bg-emerald-500 hover:bg-emerald-400 active:scale-95 text-slate-950 flex items-center justify-center transition-transform cursor-pointer"
            >
              <Plus className="w-4 h-4 stroke-[2.75]" aria-hidden="true" />
            </button>

            <ThemeToggleButton variant="header" />

            {currentTrainer && (
              <SignOutButton trainerLabel={currentTrainer.name || currentTrainer.email} variant="header" />
            )}
          </div>
        </div>
      </header>
      <div
        className="lg:hidden shrink-0"
        style={{ height: 'calc(3.25rem + max(env(safe-area-inset-top, 0rem), 0.5rem) + 1px)' }}
        aria-hidden="true"
      />
    </>
  );
}
