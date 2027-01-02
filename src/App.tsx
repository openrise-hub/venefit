import { Suspense, lazy, useCallback, useEffect, useMemo, useState } from 'react';
import { useSWRConfig } from 'swr';
import { AlertCircle, Calendar, Plus, RotateCcw, TrendingUp, Users } from 'lucide-react';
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
import { WorkspaceSkeleton } from './components/LoadingSkeletons';
import ClientProgressWorkspace from './components/progress/ClientProgressWorkspace';
import { deleteClient, getClientPlans, getClients } from './lib/api';
import { getAuthSession, restoreCloudSession, subscribeAuthChange, enablePreviewSession } from './lib/auth';
import { initDemoStorage } from './lib/demoData';
import { subscribeLocale, useT } from './lib/i18n';
import { readString, writeString } from './lib/storage';
import { showToast } from './lib/toastStore';
import { useWeekRoutinesList } from './lib/useWorkoutData';
import { formatDateISO, getWeekDates } from './lib/utils';
import type { AppModal, AuthSession, Client, ClientPlan, ClientsState, ProgramBlueprint, WorkspaceSection } from './types';

const PlanBuilderModal = lazy(() => import('./components/PlanBuilderModal'));
const ClientOnboardingModal = lazy(() => import('./components/ClientOnboardingModal'));
const LandingPage = lazy(() => import('./components/landing/LandingPage'));
const SharedClientView = lazy(() => import('./components/SharedClientView'));

function readPublicShareToken(): string | null {
  if (typeof window === 'undefined') return null;
  const match = /^\/share\/([^/]+)\/?$/.exec(window.location.pathname);
  return match?.[1] ? decodeURIComponent(match[1]) : null;
}

type AnonymousView = 'landing' | 'login' | 'register';

function shouldForceLanding(): boolean {
  if (typeof window === 'undefined') return false;
  return new URLSearchParams(window.location.search).get('landing') === '1';
}

function AnonymousEntry({ onAuthenticated }: { onAuthenticated: () => void }) {
  const { t } = useT();
  const [view, setView] = useState<AnonymousView>('landing');

  const handleStartPreview = useCallback(() => {
    enablePreviewSession('populated');
    showToast(t('Vista previa activa con clientes de ejemplo', 'Preview active with sample athletes'), 'info');
    onAuthenticated();
  }, [onAuthenticated, t]);

  if (view === 'landing') {
    return (
      <div className="min-h-dvh font-sans antialiased bg-[#0c0d10] text-[#f2f2ee]">
        <ToastContainer />
        <Suspense fallback={<div className="min-h-dvh bg-[#0c0d10]" />}>
          <LandingPage
            onRegister={() => {
              window.scrollTo({ top: 0, behavior: 'instant' });
              setView('register');
            }}
            onLogin={() => {
              window.scrollTo({ top: 0, behavior: 'instant' });
              setView('login');
            }}
            onPreview={handleStartPreview}
          />
        </Suspense>
      </div>
    );
  }

  return (
    <div className="min-h-dvh font-sans antialiased bg-background text-foreground">
      <ToastContainer />
      <AuthView
        key={view}
        initialMode={view}
        onBack={() => setView('landing')}
        onLoginSuccess={onAuthenticated}
      />
    </div>
  );
}

const LAST_CLIENT_KEY = 'venefit_last_client_id';

function ClientsStatusView({
  state,
  onOpenNewClient,
  onRetry
}: {
  state: ClientsState;
  onOpenNewClient: () => void;
  onRetry: () => void;
}) {
  const { t } = useT();
  if (state.status === 'loading') {
    return <WorkspaceSkeleton />;
  }
  if (state.status === 'error') {
    return (
      <div role="alert" className="my-6 rounded-xl border border-rose-500/35 bg-surface p-7 flex flex-col items-center justify-center text-center">
        <AlertCircle className="w-6 h-6 text-rose-500 mb-2.5" aria-hidden="true" />
        <h1 className="text-base font-bold mb-1 text-foreground font-heading">
          {t('No se pudieron cargar tus clientes', 'Could not load your clients')}
        </h1>
        <p className="text-xs text-muted max-w-sm mb-4 leading-relaxed">{state.message}</p>
        <button
          type="button"
          onClick={onRetry}
          className="h-10 px-4 rounded-lg border border-border bg-surface-secondary hover:border-foreground/30 text-foreground font-semibold text-xs inline-flex items-center gap-1.5 transition-colors cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{t('Reintentar', 'Retry')}</span>
        </button>
      </div>
    );
  }
  if (state.status === 'empty') {
    return (
      <div className="my-6 rounded-xl border border-border bg-surface p-8 flex flex-col items-center justify-center text-center">
        <Users className="w-6 h-6 text-emerald-500 mb-2.5" aria-hidden="true" />
        <h1 className="text-lg font-bold mb-1 text-foreground font-heading">
          {t('Sin clientes todavía', 'No clients yet')}
        </h1>
        <p className="text-xs text-muted max-w-sm mb-4 leading-relaxed">
          {t(
            'Agrega un cliente para crear planes de entrenamiento y registrar sesiones diarias.',
            'Add a client to build training programs and log daily sessions.'
          )}
        </p>
        <button
          type="button"
          onClick={onOpenNewClient}
          aria-label={t('Agregar primer cliente', 'Add first client')}
          className="h-10 px-4 rounded-lg bg-emerald-500 hover:bg-emerald-400 active:scale-95 text-slate-950 font-bold text-xs inline-flex items-center gap-1.5 transition-transform cursor-pointer"
        >
          <Plus className="w-4 h-4 stroke-[2.5]" aria-hidden="true" />
          <span>{t('Agregar cliente', 'Add client')}</span>
        </button>
      </div>
    );
  }
  return null;
}

function buildClientsState(data: Client[], targetClientId?: string): ClientsState {
  if (data.length === 0) return { status: 'empty' };
  const preferredId = targetClientId ?? readString(LAST_CLIENT_KEY) ?? undefined;
  const selected = (preferredId ? data.find((c) => c.id === preferredId) : undefined) ?? data[0];
  if (!selected) return { status: 'empty' };
  return { status: 'ready', clients: data, selected };
}

function AppModals({
  modal,
  selectedClient,
  clientPlans,
  onClose,
  onPlanCreated,
  onClientCreated,
  onClientUpdated
}: {
  modal: AppModal;
  selectedClient: Client | null;
  clientPlans: ClientPlan[];
  onClose: () => void;
  onPlanCreated: () => void;
  onClientCreated: (client: Client) => void;
  onClientUpdated: (client: Client) => void;
}) {
  return (
    <>
      <Suspense fallback={null}>
        {modal.kind === 'plan_builder' && selectedClient && (
          <PlanBuilderModal
            isOpen
            onClose={onClose}
            clientId={selectedClient.id}
            client={selectedClient}
            existingPlans={clientPlans}
            initialBlueprint={modal.initialBlueprint}
            onPlanCreated={onPlanCreated}
          />
        )}
        {modal.kind === 'new_client' && (
          <ClientOnboardingModal isOpen onClose={onClose} onClientCreated={onClientCreated} />
        )}
      </Suspense>

      {modal.kind === 'edit_client' && (
        <EditClientModal isOpen onClose={onClose} client={modal.client} onClientUpdated={onClientUpdated} />
      )}
    </>
  );
}

function WorkoutWorkspace({
  selectedClient,
  clientPlans,
  selectedDateStr,
  viewMode,
  workspaceSection,
  weekActiveDates,
  onSelectSection,
  onSelectDate,
  onToggleViewMode,
  onOpenPlanBuilder,
  onDeleteClient,
  onUpdateClient,
  onPlansMutated,
  onRoutineMutated
}: {
  selectedClient: Client;
  clientPlans: ClientPlan[];
  selectedDateStr: string;
  viewMode: 'daily' | 'weekly';
  workspaceSection: WorkspaceSection;
  weekActiveDates: Record<string, boolean>;
  onSelectSection: (section: WorkspaceSection) => void;
  onSelectDate: (dateStr: string) => void;
  onToggleViewMode: (mode: 'daily' | 'weekly') => void;
  onOpenPlanBuilder: (initialBlueprint?: ProgramBlueprint) => void;
  onDeleteClient: (id: string) => void;
  onUpdateClient: (client: Client) => void;
  onPlansMutated: () => void;
  onRoutineMutated: () => void;
}) {
  const { t } = useT();
  return (
    <div>
      <ClientHeader
        client={selectedClient}
        plans={clientPlans}
        onOpenPlanBuilder={onOpenPlanBuilder}
        onDeleteClient={onDeleteClient}
        onUpdateClient={onUpdateClient}
        onPlansChanged={onPlansMutated}
      />

      <div
        role="tablist"
        aria-label={t('Sección del atleta', 'Athlete section')}
        className="flex items-center gap-4 border-b border-border/80 mb-3.5"
      >
        <button
          type="button"
          role="tab"
          aria-selected={workspaceSection === 'training'}
          onClick={() => onSelectSection('training')}
          className={`relative pb-2.5 text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
            workspaceSection === 'training' ? 'text-foreground' : 'text-muted hover:text-foreground'
          }`}
        >
          <Calendar className={`w-3.5 h-3.5 ${workspaceSection === 'training' ? 'text-emerald-500' : ''}`} aria-hidden="true" />
          <span>{t('Entrenamiento', 'Training')}</span>
          {workspaceSection === 'training' && (
            <span className="absolute inset-x-0 bottom-0 h-0.5 rounded-full bg-emerald-500" aria-hidden="true" />
          )}
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={workspaceSection === 'progress'}
          onClick={() => onSelectSection('progress')}
          className={`relative pb-2.5 text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
            workspaceSection === 'progress' ? 'text-foreground' : 'text-muted hover:text-foreground'
          }`}
        >
          <TrendingUp className={`w-3.5 h-3.5 ${workspaceSection === 'progress' ? 'text-emerald-500' : ''}`} aria-hidden="true" />
          <span>{t('Progreso', 'Progress')}</span>
          {workspaceSection === 'progress' && (
            <span className="absolute inset-x-0 bottom-0 h-0.5 rounded-full bg-emerald-500" aria-hidden="true" />
          )}
        </button>
      </div>

      {workspaceSection === 'progress' ? (
        <ClientProgressWorkspace clientId={selectedClient.id} />
      ) : (
        <>
          <WeekStrip
            selectedDateStr={selectedDateStr}
            onSelectDate={onSelectDate}
            viewMode={viewMode}
            onToggleViewMode={onToggleViewMode}
            activeDates={weekActiveDates}
          />
          {viewMode === 'daily' ? (
            <DailyWorkoutView
              key={`${selectedClient.id}-${selectedDateStr}`}
              clientId={selectedClient.id}
              dateStr={selectedDateStr}
              onOpenPlanBuilder={() => onOpenPlanBuilder()}
              onRoutineMutated={onRoutineMutated}
            />
          ) : (
            <WeeklyOverviewView
              clientId={selectedClient.id}
              selectedDateStr={selectedDateStr}
              onSelectDate={onSelectDate}
              onSwitchToDailyView={() => onToggleViewMode('daily')}
              onOpenPlanBuilder={() => onOpenPlanBuilder()}
            />
          )}
        </>
      )}
    </div>
  );
}

function extractClientSelection(state: ClientsState): { clients: Client[]; selectedClient: Client | null } {
  if (state.status !== 'ready') return { clients: [], selectedClient: null };
  return { clients: state.clients, selectedClient: state.selected };
}

function CoachWorkspaceApp() {
  const { t } = useT();
  const { mutate: mutateGlobal } = useSWRConfig();
  const [session, setSession] = useState<AuthSession>(() => getAuthSession());
  const [activeTab, setActiveTab] = useState('workout');
  const [selectedDateStr, setSelectedDateStr] = useState(() => formatDateISO(new Date()));
  const [viewMode, setViewMode] = useState<'daily' | 'weekly'>('daily');
  const [workspaceSection, setWorkspaceSection] = useState<WorkspaceSection>('training');
  const [clientsState, setClientsState] = useState<ClientsState>({ status: 'loading' });
  const [clientPlans, setClientPlans] = useState<ClientPlan[]>([]);
  const [modal, setModal] = useState<AppModal>({ kind: 'none' });

  const { clients, selectedClient } = extractClientSelection(clientsState);

  const weekDateStrings = useMemo(() => getWeekDates(selectedDateStr).map((d) => d.dateStr), [selectedDateStr]);
  const { weekData, mutateWeek } = useWeekRoutinesList(
    session.kind !== 'anonymous' && selectedClient ? selectedClient.id : undefined,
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
        setClientsState({ status: 'empty' });
        setClientPlans([]);
        return;
      }
      setClientsState({ status: 'loading' });
      try {
        const data = await getClients();
        const nextState = buildClientsState(data, targetClientId);
        setClientsState(nextState);
        if (nextState.status === 'ready') {
          writeString(LAST_CLIENT_KEY, nextState.selected.id);
          void fetchClientPlans(nextState.selected.id);
        } else {
          writeString(LAST_CLIENT_KEY, null);
          setClientPlans([]);
        }
      } catch (err: unknown) {
        const message =
          err instanceof Error && err.message
            ? err.message
            : t(
                'Revisa tu conexión e intenta cargar tu lista de clientes de nuevo.',
                'Check your connection and try loading your client list again.'
              );
        setClientsState({ status: 'error', message });
        setClientPlans([]);
      }
    },
    [fetchClientPlans, t]
  );

  useEffect(() => {
    const boot = async () => {
      const verified = await restoreCloudSession();
      setSession(verified);
      await loadClientsData();
    };
    void boot();

    const unsubscribeAuth = subscribeAuthChange((nextSession) => {
      void mutateGlobal(() => true, undefined, { revalidate: false });
      setSession(nextSession);
      if (nextSession.kind !== 'anonymous') {
        void loadClientsData();
      } else {
        writeString(LAST_CLIENT_KEY, null);
        setClientsState({ status: 'empty' });
        setClientPlans([]);
      }
    });

    const unsubscribeLocale = subscribeLocale(() => {
      if (getAuthSession().kind !== 'preview') return;
      if (!initDemoStorage(false)) return;
      void mutateGlobal(() => true, undefined, { revalidate: false });
      void loadClientsData();
    });

    return () => {
      unsubscribeAuth();
      unsubscribeLocale();
    };
  }, [loadClientsData, mutateGlobal]);

  const handleSelectClient = useCallback(
    (client: Client) => {
      setClientsState((prev) => (prev.status === 'ready' ? { ...prev, selected: client } : prev));
      writeString(LAST_CLIENT_KEY, client.id);
      void fetchClientPlans(client.id);
      window.scrollTo({ top: 0, behavior: 'instant' });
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
    setClientsState((prev) => {
      if (prev.status !== 'ready') return prev;
      return {
        status: 'ready',
        clients: prev.clients.map((c) => (c.id === updated.id ? updated : c)),
        selected: prev.selected.id === updated.id ? updated : prev.selected
      };
    });
  }, []);

  const openNewClient = useCallback(() => setModal({ kind: 'new_client' }), []);
  const openPlanBuilder = useCallback(
    (initialBlueprint?: ProgramBlueprint) => {
      if (!selectedClient) {
        showToast(t('Por favor selecciona o crea un cliente primero', 'Select or create a client first'), 'info');
        setModal({ kind: 'new_client' });
        return;
      }
      setModal({ kind: 'plan_builder', initialBlueprint });
    },
    [selectedClient, t]
  );

  const handlePlansMutated = useCallback(() => {
    if (selectedClient) void fetchClientPlans(selectedClient.id);
    void mutateWeek();
  }, [selectedClient, fetchClientPlans, mutateWeek]);

  if (session.kind === 'anonymous' || shouldForceLanding()) {
    return <AnonymousEntry onAuthenticated={() => setSession(getAuthSession())} />;
  }

  return (
    <div className="min-h-dvh flex flex-col font-sans antialiased bg-background text-foreground transition-colors">
      <a href="#main-content" className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:px-4 focus:py-2 focus:bg-emerald-500 focus:text-slate-950 focus:font-bold focus:rounded-lg">
        {t('Saltar al contenido principal', 'Skip to main content')}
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
          onOpenPlanBuilder={() => openPlanBuilder()}
        />

        <div className="flex-1 flex flex-col min-w-0">
          <Header
            clients={clients}
            selectedClient={selectedClient}
            onSelectClient={handleSelectClient}
            onOpenNewClientModal={openNewClient}
          />

          {session.kind === 'preview' && (
            <DemoBanner
              onResetData={() => {
                void loadClientsData();
                void mutateWeek();
              }}
            />
          )}

          <main id="main-content" className="flex-1 min-w-0 pb-24 lg:pb-10 px-3 sm:px-5 lg:px-7 py-3 sm:py-5">
            <div className="max-w-5xl mx-auto">
              <ClientsStatusView
                state={clientsState}
                onOpenNewClient={openNewClient}
                onRetry={() => void loadClientsData()}
              />

              {selectedClient && activeTab === 'workout' && (
                <WorkoutWorkspace
                  selectedClient={selectedClient}
                  clientPlans={clientPlans}
                  selectedDateStr={selectedDateStr}
                  viewMode={viewMode}
                  workspaceSection={workspaceSection}
                  weekActiveDates={weekActiveDates}
                  onSelectSection={setWorkspaceSection}
                  onSelectDate={setSelectedDateStr}
                  onToggleViewMode={setViewMode}
                  onOpenPlanBuilder={openPlanBuilder}
                  onDeleteClient={(id) => void handleDeleteClient(id)}
                  onUpdateClient={handleUpdateClient}
                  onPlansMutated={handlePlansMutated}
                  onRoutineMutated={() => void mutateWeek()}
                />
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

      <Navigation activeTab={activeTab} setActiveTab={setActiveTab} onOpenPlanBuilder={() => openPlanBuilder()} />

      <AppModals
        modal={modal}
        selectedClient={selectedClient}
        clientPlans={clientPlans}
        onClose={() => setModal({ kind: 'none' })}
        onPlanCreated={handlePlansMutated}
        onClientCreated={(newClient) => {
          void loadClientsData(newClient.id);
          setActiveTab('workout');
          window.scrollTo({ top: 0, behavior: 'instant' });
        }}
        onClientUpdated={handleUpdateClient}
      />

      <PwaPrompt />
    </div>
  );
}

export default function App() {
  const publicShareToken = readPublicShareToken();
  if (publicShareToken) {
    return (
      <Suspense fallback={<div className="min-h-dvh bg-background" />}>
        <SharedClientView token={publicShareToken} />
      </Suspense>
    );
  }
  return <CoachWorkspaceApp />;
}
