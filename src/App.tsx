import { Suspense, lazy, useCallback, useEffect, useMemo, useState } from 'react';
import { useSWRConfig } from 'swr';
import { Plus, Users } from 'lucide-react';
import Header from './components/Header';
import Navigation from './components/Navigation';
import DesktopSidebar from './components/DesktopSidebar';
import ClientHeader from './components/ClientHeader';
import WeekStrip from './components/WeekStrip';
import DailyWorkoutView from './components/DailyWorkoutView';
import WeeklyOverviewView from './components/WeeklyOverviewView';
import ClientsDirectory from './components/ClientsDirectory';
import AuthView from './components/AuthView';
import PwaPrompt from './components/PwaPrompt';
import ToastContainer from './components/ToastContainer';
import DemoBanner from './components/DemoBanner';
import EditClientModal from './components/EditClientModal';
import { deleteClient, getClientPlans, getClients } from './lib/api';
import { useWeekRoutinesList } from './lib/useWorkoutData';
import { formatDateISO, getWeekDates } from './lib/utils';
import { getAuthSession, subscribeAuthChange } from './lib/auth';
import { showToast } from './lib/toastStore';
import { AppModal, AuthSession, Client, ClientPlan } from './types';

const PlanBuilderModal = lazy(() => import('./components/PlanBuilderModal'));
const ClientOnboardingModal = lazy(() => import('./components/ClientOnboardingModal'));

const LAST_CLIENT_KEY = 'venefit_last_client_id';

function getStoredClientId(): string | undefined {
  try {
    return localStorage.getItem(LAST_CLIENT_KEY) || undefined;
  } catch {
    return undefined;
  }
}

function storeClientId(clientId: string | null): void {
  try {
    if (clientId) localStorage.setItem(LAST_CLIENT_KEY, clientId);
    else localStorage.removeItem(LAST_CLIENT_KEY);
  } catch {
    // Ignore storage errors
  }
}

export default function App() {
  const { mutate: mutateGlobal } = useSWRConfig();
  const [session, setSession] = useState<AuthSession>(() => getAuthSession());
  const [activeTab, setActiveTab] = useState('workout');
  const [selectedDateStr, setSelectedDateStr] = useState(() => formatDateISO(new Date()));
  const [viewMode, setViewMode] = useState<'daily' | 'weekly'>('daily');
  const [clients, setClients] = useState<Client[]>([]);
  const [selectedClient, setSelectedClient] = useState<Client | null>(null);
  const [clientPlans, setClientPlans] = useState<ClientPlan[]>([]);
  const [loadingClients, setLoadingClients] = useState(true);
  const [modal, setModal] = useState<AppModal>({ kind: 'none' });

  const isAuthenticated = session.kind !== 'anonymous';

  const weekDateStrings = useMemo(() => getWeekDates(selectedDateStr).map((d) => d.dateStr), [selectedDateStr]);
  const { weekData, mutateWeek } = useWeekRoutinesList(
    isAuthenticated && selectedClient ? selectedClient.id : undefined,
    weekDateStrings
  );

  const weekActiveDates = useMemo(() => {
    const map: Record<string, boolean> = {};
    for (const [dateKey, entry] of Object.entries(weekData)) {
      if (entry?.routine) map[dateKey] = true;
    }
    return map;
  }, [weekData]);

  const fetchClientPlans = useCallback(async (clientId: string) => {
    setClientPlans(await getClientPlans(clientId));
  }, []);

  const loadClientsData = useCallback(
    async (targetClientId?: string) => {
      if (getAuthSession().kind === 'anonymous') {
        setClients([]);
        setSelectedClient(null);
        setClientPlans([]);
        setLoadingClients(false);
        return;
      }
      try {
        setLoadingClients(true);
        const data = await getClients();
        setClients(data);
        const preferredId = targetClientId ?? getStoredClientId();
        const nextClient = (preferredId ? data.find((c) => c.id === preferredId) : undefined) ?? data[0] ?? null;
        setSelectedClient(nextClient);
        storeClientId(nextClient?.id ?? null);
        if (nextClient) void fetchClientPlans(nextClient.id);
        else setClientPlans([]);
      } finally {
        setLoadingClients(false);
      }
    },
    [fetchClientPlans]
  );

  useEffect(() => {
    const init = async () => {
      await loadClientsData();
    };
    void init();
    return subscribeAuthChange((nextSession) => {
      void mutateGlobal(() => true, undefined, { revalidate: false });
      setSession(nextSession);
      if (nextSession.kind !== 'anonymous') {
        void loadClientsData();
      } else {
        storeClientId(null);
        setClients([]);
        setSelectedClient(null);
        setClientPlans([]);
      }
    });
  }, [loadClientsData, mutateGlobal]);

  const handleSelectClient = useCallback(
    (client: Client) => {
      setSelectedClient(client);
      storeClientId(client.id);
      void fetchClientPlans(client.id);
    },
    [fetchClientPlans]
  );

  const handleDeleteClient = useCallback(
    async (clientId: string) => {
      await deleteClient(clientId);
      await loadClientsData();
    },
    [loadClientsData]
  );

  const handleUpdateClient = useCallback((updated: Client) => {
    setClients((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
    setSelectedClient((prev) => (prev?.id === updated.id ? updated : prev));
  }, []);

  const openNewClient = useCallback(() => setModal({ kind: 'new_client' }), []);

  const openPlanBuilder = useCallback(() => {
    if (!selectedClient) {
      showToast('Por favor selecciona o crea un cliente primero', 'info');
      setModal({ kind: 'new_client' });
      return;
    }
    setModal({ kind: 'plan_builder' });
  }, [selectedClient]);

  const handlePlansMutated = useCallback(() => {
    if (selectedClient) void fetchClientPlans(selectedClient.id);
    void mutateWeek();
  }, [selectedClient, fetchClientPlans, mutateWeek]);

  if (session.kind === 'anonymous') {
    return (
      <div className="min-h-dvh font-sans antialiased bg-background text-foreground">
        <ToastContainer />
        <AuthView onLoginSuccess={() => setSession(getAuthSession())} />
      </div>
    );
  }

  return (
    <div className="min-h-dvh flex flex-col font-sans antialiased bg-background text-foreground transition-colors">
      <a href="#main-content" className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:px-4 focus:py-2 focus:bg-emerald-500 focus:text-slate-950 focus:font-black focus:rounded-lg">
        Saltar al contenido principal
      </a>

      <ToastContainer />

      <div className="flex-1 flex min-w-0">
        <DesktopSidebar
          clients={clients}
          selectedClient={selectedClient}
          activeTab={activeTab}
          onSelectClient={handleSelectClient}
          onSelectTab={setActiveTab}
          onOpenNewClient={openNewClient}
          onOpenPlanBuilder={openPlanBuilder}
        />

        <div className="flex-1 flex flex-col min-w-0">
          {session.kind === 'preview' && (
            <DemoBanner
              onResetData={() => {
                void loadClientsData();
                void mutateWeek();
              }}
            />
          )}

          <Header
            clients={clients}
            selectedClient={selectedClient}
            onSelectClient={handleSelectClient}
            onOpenNewClientModal={openNewClient}
          />

          <main id="main-content" className="flex-1 min-w-0 pb-24 lg:pb-10 px-3 sm:px-5 lg:px-7 py-3 sm:py-5">
            <div className="max-w-5xl mx-auto">
              {loadingClients && clients.length === 0 ? (
                <div role="status" aria-busy="true" aria-label="Cargando clientes" className="space-y-3">
                  <div className="h-16 rounded-xl bg-surface border border-border animate-pulse" />
                  <div className="h-24 rounded-xl bg-surface border border-border animate-pulse" />
                  <div className="h-48 rounded-xl bg-surface border border-border animate-pulse" />
                </div>
              ) : !loadingClients && clients.length === 0 ? (
                <div className="my-6 rounded-xl border border-border bg-surface p-8 flex flex-col items-center justify-center text-center">
                  <div className="w-12 h-12 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-500 mb-3">
                    <Users className="w-6 h-6" aria-hidden="true" />
                  </div>
                  <h1 className="text-lg font-black mb-1 text-foreground font-heading">Bienvenido a Venefit</h1>
                  <p className="text-xs text-muted max-w-sm mb-4 leading-relaxed">
                    Agrega un cliente para comenzar a crear mesociclos de entrenamiento y registrar rutinas diarias.
                  </p>
                  <button
                    type="button"
                    onClick={openNewClient}
                    aria-label="Agregar primer cliente"
                    className="h-10 px-4 rounded-lg bg-emerald-500 hover:bg-emerald-400 active:scale-95 text-slate-950 font-black text-xs inline-flex items-center gap-1.5 transition-transform cursor-pointer"
                  >
                    <Plus className="w-4 h-4 stroke-[2.75]" aria-hidden="true" />
                    <span>Agregar Primer Cliente</span>
                  </button>
                </div>
              ) : null}

              {selectedClient && activeTab === 'workout' && (
                <div>
                  <ClientHeader
                    client={selectedClient}
                    plans={clientPlans}
                    onOpenPlanBuilder={openPlanBuilder}
                    onDeleteClient={(id) => void handleDeleteClient(id)}
                    onUpdateClient={handleUpdateClient}
                    onPlansChanged={handlePlansMutated}
                  />
                  <WeekStrip
                    selectedDateStr={selectedDateStr}
                    onSelectDate={setSelectedDateStr}
                    viewMode={viewMode}
                    onToggleViewMode={setViewMode}
                    activeDates={weekActiveDates}
                  />
                  {viewMode === 'daily' ? (
                    <DailyWorkoutView
                      key={`${selectedClient.id}-${selectedDateStr}`}
                      clientId={selectedClient.id}
                      dateStr={selectedDateStr}
                      onOpenPlanBuilder={openPlanBuilder}
                      onRoutineMutated={() => void mutateWeek()}
                    />
                  ) : (
                    <WeeklyOverviewView
                      clientId={selectedClient.id}
                      selectedDateStr={selectedDateStr}
                      onSelectDate={setSelectedDateStr}
                      onSwitchToDailyView={() => setViewMode('daily')}
                      onOpenPlanBuilder={openPlanBuilder}
                    />
                  )}
                </div>
              )}

              {activeTab === 'clients' && (
                <ClientsDirectory
                  clients={clients}
                  selectedClientId={selectedClient?.id}
                  onSelectClient={(c) => {
                    handleSelectClient(c);
                    setActiveTab('workout');
                  }}
                  onEditClient={(c) => setModal({ kind: 'edit_client', client: c })}
                  onOpenNewClient={openNewClient}
                />
              )}
            </div>
          </main>
        </div>
      </div>

      <Navigation activeTab={activeTab} setActiveTab={setActiveTab} onOpenPlanBuilder={openPlanBuilder} />

      <Suspense fallback={null}>
        {modal.kind === 'plan_builder' && selectedClient && (
          <PlanBuilderModal
            isOpen
            onClose={() => setModal({ kind: 'none' })}
            clientId={selectedClient.id}
            client={selectedClient}
            existingPlans={clientPlans}
            onPlanCreated={handlePlansMutated}
          />
        )}

        {modal.kind === 'new_client' && (
          <ClientOnboardingModal
            isOpen
            onClose={() => setModal({ kind: 'none' })}
            onClientCreated={(newClient) => {
              void loadClientsData(newClient.id);
              setActiveTab('workout');
            }}
          />
        )}
      </Suspense>

      {modal.kind === 'edit_client' && (
        <EditClientModal
          isOpen
          onClose={() => setModal({ kind: 'none' })}
          client={modal.client}
          onClientUpdated={handleUpdateClient}
        />
      )}

      <PwaPrompt />
    </div>
  );
}
