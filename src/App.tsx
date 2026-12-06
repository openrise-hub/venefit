import React, { useState, useEffect, useCallback, useMemo, lazy, Suspense } from 'react';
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
import { getClients, deleteClient, getClientPlans } from './lib/api';
import { useWeekRoutinesList } from './lib/useWorkoutData';
import { formatDateISO, getWeekDates } from './lib/utils';
import { subscribeAuthChange, isTrainerAuthenticated, isDevSession } from './lib/pocketbase';
import { showToast } from './lib/toastStore';
import { Users, Plus } from 'lucide-react';
import { Client, ClientPlan } from './types';

const PlanBuilderModal = lazy(() => import('./components/PlanBuilderModal'));
const ClientOnboardingModal = lazy(() => import('./components/ClientOnboardingModal'));

export default function App() {
  const [isAuthenticated, setIsAuthenticated] = useState(() => isTrainerAuthenticated());
  const [activeTab, setActiveTab] = useState('workout');
  const [selectedDateStr, setSelectedDateStr] = useState(() => formatDateISO(new Date()));
  const [viewMode, setViewMode] = useState<'daily' | 'weekly'>('daily');

  const [clients, setClients] = useState<Client[]>([]);
  const [selectedClient, setSelectedClient] = useState<Client | null>(null);
  const [clientPlans, setClientPlans] = useState<ClientPlan[]>([]);
  const [loadingClients, setLoadingClients] = useState(true);

  const [isPlanBuilderOpen, setIsPlanBuilderOpen] = useState(false);
  const [isNewClientOpen, setIsNewClientOpen] = useState(false);
  const [editingClient, setEditingClient] = useState<Client | null>(null);

  const weekDateStrings = useMemo(
    () => getWeekDates(selectedDateStr).map((d) => d.dateStr),
    [selectedDateStr]
  );

  const { weekData, mutateWeek } = useWeekRoutinesList(
    isAuthenticated && selectedClient ? selectedClient.id : undefined,
    weekDateStrings
  );

  const weekActiveDates = useMemo(() => {
    const map: Record<string, boolean> = {};
    Object.entries(weekData).forEach(([dateKey, entry]) => {
      if (entry && entry.routine) {
        map[dateKey] = true;
      }
    });
    return map;
  }, [weekData]);

  const fetchClientPlans = useCallback(async (clientId: string) => {
    try {
      const plans = await getClientPlans(clientId);
      setClientPlans(plans);
    } catch (e) {
      console.error('[App:fetchClientPlans] Failed to load client plans:', e);
    }
  }, []);

  const loadClientsData = useCallback(
    async (targetClientId?: string) => {
      if (!isTrainerAuthenticated()) {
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

        if (data && data.length > 0) {
          const found = targetClientId ? data.find((c) => c.id === targetClientId) : null;
          const toSelect = found || data[0];
          setSelectedClient(toSelect);
          fetchClientPlans(toSelect.id);
        } else {
          setSelectedClient(null);
          setClientPlans([]);
        }
      } catch (err) {
        console.error('[App:loadClientsData] Failed to load clients:', err);
      } finally {
        setLoadingClients(false);
      }
    },
    [fetchClientPlans]
  );

  useEffect(() => {
    loadClientsData();

    const unsubscribe = subscribeAuthChange(() => {
      const auth = isTrainerAuthenticated();
      setIsAuthenticated(auth);
      if (auth) {
        loadClientsData();
      } else {
        setClients([]);
        setSelectedClient(null);
        setClientPlans([]);
      }
    });

    return () => unsubscribe();
  }, [loadClientsData]);

  const handleSelectClient = useCallback(
    (client: Client) => {
      setSelectedClient(client);
      fetchClientPlans(client.id);
    },
    [fetchClientPlans]
  );

  const handleDeleteClient = useCallback(
    async (clientId: string) => {
      try {
        await deleteClient(clientId);
        await loadClientsData();
      } catch (e) {
        console.error('[App:handleDeleteClient] Failed to delete client:', e);
      }
    },
    [loadClientsData]
  );

  const handleUpdateClient = useCallback((updatedClient: Client) => {
    setClients((prev) => prev.map((c) => (c.id === updatedClient.id ? updatedClient : c)));
    setSelectedClient((prev) => (prev && prev.id === updatedClient.id ? updatedClient : prev));
  }, []);

  const handleOpenNewClient = useCallback(() => {
    setIsNewClientOpen(true);
  }, []);

  const handleOpenPlanBuilder = useCallback(() => {
    if (!selectedClient) {
      showToast('Por favor selecciona o crea un cliente primero', 'info');
      setIsNewClientOpen(true);
      return;
    }
    setIsPlanBuilderOpen(true);
  }, [selectedClient]);

  const handlePlansMutated = useCallback(() => {
    if (selectedClient) {
      fetchClientPlans(selectedClient.id);
    }
    mutateWeek();
  }, [selectedClient, fetchClientPlans, mutateWeek]);

  if (!isAuthenticated) {
    return (
      <div className="min-h-dvh font-sans antialiased bg-background text-foreground">
        <ToastContainer />
        <AuthView onLoginSuccess={() => setIsAuthenticated(true)} />
      </div>
    );
  }

  const isDemo = isDevSession();

  return (
    <div className="min-h-dvh flex flex-col font-sans antialiased bg-background text-foreground transition-colors">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:px-4 focus:py-2 focus:bg-emerald-500 focus:text-slate-950 focus:font-black focus:rounded-lg"
      >
        Saltar al contenido principal
      </a>

      <ToastContainer />

      {/* Unified Responsive Shell: Persistent Sidebar on PC (lg+) + Fluid Main Column */}
      <div className="flex-1 flex min-w-0">
        <DesktopSidebar
          clients={clients}
          selectedClient={selectedClient}
          activeTab={activeTab}
          onSelectClient={handleSelectClient}
          onSelectTab={setActiveTab}
          onOpenNewClient={handleOpenNewClient}
          onOpenPlanBuilder={handleOpenPlanBuilder}
        />

        <div className="flex-1 flex flex-col min-w-0">
          {isDemo && (
            <DemoBanner
              onResetData={() => {
                loadClientsData();
                mutateWeek();
              }}
            />
          )}

          {/* Mobile / Tablet Single-Row Sticky Header */}
          <Header
            clients={clients}
            selectedClient={selectedClient}
            onSelectClient={handleSelectClient}
            onOpenNewClientModal={handleOpenNewClient}
          />

          <main
            id="main-content"
            className="flex-1 min-w-0 pb-24 lg:pb-10 px-3 sm:px-5 lg:px-7 py-3 sm:py-5"
          >
          <div className="max-w-5xl mx-auto">
            {loadingClients && clients.length === 0 ? (
              <div
                role="status"
                aria-busy="true"
                aria-label="Cargando clientes"
                className="space-y-3"
              >
                <div className="h-16 rounded-xl bg-surface border border-border animate-pulse" />
                <div className="h-24 rounded-xl bg-surface border border-border animate-pulse" />
                <div className="h-48 rounded-xl bg-surface border border-border animate-pulse" />
              </div>
            ) : !loadingClients && clients.length === 0 ? (
              <div className="my-6 rounded-xl border border-border bg-surface p-8 flex flex-col items-center justify-center text-center">
                <div className="w-12 h-12 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-500 mb-3">
                  <Users className="w-6 h-6" aria-hidden="true" />
                </div>
                <h1 className="text-lg font-black mb-1 text-foreground font-heading">
                  Bienvenido a Venefit
                </h1>
                <p className="text-xs text-muted max-w-sm mb-4 leading-relaxed">
                  Agrega un cliente para comenzar a crear mesociclos de entrenamiento y registrar rutinas diarias.
                </p>
                <button
                  type="button"
                  onClick={handleOpenNewClient}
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
                  onOpenPlanBuilder={handleOpenPlanBuilder}
                  onDeleteClient={handleDeleteClient}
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
                    onOpenPlanBuilder={handleOpenPlanBuilder}
                    onRoutineMutated={mutateWeek}
                  />
                ) : (
                  <WeeklyOverviewView
                    clientId={selectedClient.id}
                    selectedDateStr={selectedDateStr}
                    onSelectDate={setSelectedDateStr}
                    onSwitchToDailyView={() => setViewMode('daily')}
                    onOpenPlanBuilder={handleOpenPlanBuilder}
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
                onEditClient={(c) => setEditingClient(c)}
                onOpenNewClient={handleOpenNewClient}
              />
            )}
          </div>
        </main>
        </div>
      </div>

      {/* Mobile / Tablet Bottom Navigation Bar */}
      <Navigation
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        onOpenPlanBuilder={handleOpenPlanBuilder}
      />

      <Suspense fallback={null}>
        {selectedClient && isPlanBuilderOpen && (
          <PlanBuilderModal
            isOpen={isPlanBuilderOpen}
            onClose={() => setIsPlanBuilderOpen(false)}
            clientId={selectedClient.id}
            client={selectedClient}
            existingPlans={clientPlans}
            onPlanCreated={handlePlansMutated}
          />
        )}

        {isNewClientOpen && (
          <ClientOnboardingModal
            isOpen={isNewClientOpen}
            onClose={() => setIsNewClientOpen(false)}
            onClientCreated={(newClient) => {
              loadClientsData(newClient.id);
              setActiveTab('workout');
            }}
          />
        )}
      </Suspense>

      {editingClient && (
        <EditClientModal
          isOpen={Boolean(editingClient)}
          onClose={() => setEditingClient(null)}
          client={editingClient}
          onClientUpdated={handleUpdateClient}
        />
      )}

      <PwaPrompt />
    </div>
  );
}
