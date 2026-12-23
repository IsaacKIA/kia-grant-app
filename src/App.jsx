import React, { useState, useEffect, useCallback, lazy, Suspense } from 'react';
import AppShell from './components/AppShell';
import ToastContainer from './components/ToastProvider';
import ViewSkeleton from './components/ViewSkeleton';
import ErrorBoundary from './components/ErrorBoundary';
import LandingPage from './components/LandingPage';
import LoginPage from './components/LoginPage';
import ChangePasswordModal from './components/ChangePasswordModal';

import { authService } from './services/authService';
import { crmService } from './services/crmService';
import { dashboardService } from './services/dashboardService';
import { documentService } from './services/documentService';
import { taskService } from './services/taskService';
import { applicationService } from './services/applicationService';
import { financeService } from './services/financeService';
import { grantService } from './services/grantService';
import { readinessService } from './services/readinessService';
import { legacyRecoveryService } from './services/legacyRecoveryService';
import { INITIAL_CLIENTS } from './data/initialClients';
import { supabase, isSupabaseConfigured } from './lib/supabase';

// Lazy-loaded workspace views & modals for fast initial load and per-route code splitting
const CeoDashboardView = lazy(() => import('./components/CeoDashboardView'));
const CrmCasesView = lazy(() => import('./components/CrmCasesView'));
const DocumentHubView = lazy(() => import('./components/DocumentHubView'));
const TasksView = lazy(() => import('./components/TasksView'));
const ApplicationPipelineView = lazy(() => import('./components/ApplicationPipelineView'));
const GrantCatalogueView = lazy(() => import('./components/GrantCatalogueView'));
const GrantMatcher = lazy(() => import('./components/GrantMatcher'));
const ReadinessCalculator = lazy(() => import('./components/ReadinessCalculator'));
const FinanceDeskView = lazy(() => import('./components/FinanceDeskView'));
const AutomationControlView = lazy(() => import('./components/AutomationControlView'));
const OperationalReportsView = lazy(() => import('./components/OperationalReportsView'));
const PrintableReport = lazy(() => import('./components/PrintableReport'));
const LegacyRecoveryView = lazy(() => import('./components/LegacyRecoveryView'));
const ClientUploadPortal = lazy(() => import('./components/ClientUploadPortal'));
const CaseDossierModal = lazy(() => import('./components/CaseDossierModal'));
const NewClientIntakeModal = lazy(() => import('./components/NewClientIntakeModal'));
const TeamManagementModal = lazy(() => import('./components/TeamManagementModal'));
const GlobalSearchModal = lazy(() => import('./components/GlobalSearchModal'));

// Clean URL path <-> workspace tab mapping
const TAB_TO_PATH = {
  ceo_dashboard: '/overview',
  crm_cases: '/clients',
  documents: '/documents',
  tasks: '/tasks',
  grants: '/grants',
  matcher: '/matcher',
  pipeline: '/applications',
  calculator: '/readiness',
  finance: '/finance',
  automation: '/reminders',
  reports: '/reports',
  legacy_recovery: '/legacy'
};

const PATH_TO_TAB = Object.fromEntries(
  Object.entries(TAB_TO_PATH).map(([tab, path]) => [path, tab])
);

function getTabFromLocation() {
  if (typeof window === 'undefined') return 'ceo_dashboard';
  const cleanPath = window.location.pathname.replace(/\/+$/, '') || '/';
  return PATH_TO_TAB[cleanPath] || 'ceo_dashboard';
}

function pushBrowserPath(path) {
  if (typeof window === 'undefined') return;
  if (window.location.pathname !== path) {
    window.history.pushState({}, '', path);
  }
}

export default function App() {
  const [authScreen, setAuthScreen] = useState(() => {
    const savedId = sessionStorage.getItem('kia_auth_user_id');
    if (savedId) {
      const activeUser = authService.getActiveStaffUsers().find(u => u.id === savedId);
      if (activeUser) {
        authService.setCurrentUser(activeUser.id);
        return 'app';
      }
    }
    if (typeof window !== 'undefined' && window.location.pathname === '/login') {
      return 'login';
    }
    return 'landing';
  });
  const [currentUser, setCurrentUser] = useState(() => authService.getCurrentUser());
  const [cases, setCases] = useState(() => crmService.getCases());
  const [activeTab, setActiveTabState] = useState(() => getTabFromLocation());
  const [syncVersion, setSyncVersion] = useState(0);

  // Client upload token (from URL query string or manual paste)
  const [clientUploadToken, setClientUploadToken] = useState(() => {
    const urlParams = new URLSearchParams(window.location.search);
    return urlParams.get('token') || urlParams.get('portal') || null;
  });

  // Modals & Drawers
  const [selectedCaseForDossier, setSelectedCaseForDossier] = useState(null);
  const [isNewClientOpen, setIsNewClientOpen] = useState(false);
  const [isTeamModalOpen, setIsTeamModalOpen] = useState(false);
  const [isChangePasswordOpen, setIsChangePasswordOpen] = useState(false);
  const [isPasswordRecoveryMode, setIsPasswordRecoveryMode] = useState(() =>
    typeof window !== 'undefined' && window.location.hash.includes('type=recovery')
  );
  const [isSearchOpen, setIsSearchOpen] = useState(false);

  // Navigate tab with real browser URL sync
  const navigateToTab = useCallback((tab) => {
    const validTab = TAB_TO_PATH[tab] ? tab : 'ceo_dashboard';
    setActiveTabState(validTab);
    pushBrowserPath(TAB_TO_PATH[validTab]);
  }, []);

  // Support browser Back / Forward buttons
  useEffect(() => {
    const handlePopState = () => {
      const cleanPath = window.location.pathname.replace(/\/+$/, '') || '/';
      if (authScreen === 'app') {
        if (PATH_TO_TAB[cleanPath]) {
          setActiveTabState(PATH_TO_TAB[cleanPath]);
        }
      } else if (cleanPath === '/login') {
        setAuthScreen('login');
      } else if (cleanPath === '/') {
        setAuthScreen('landing');
      }
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [authScreen]);

  // Listen for Supabase Auth password recovery links
  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) return;
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'PASSWORD_RECOVERY') {
        setIsPasswordRecoveryMode(true);
      }
    });
    return () => subscription?.unsubscribe();
  }, []);

  // Global Ctrl+K / Cmd+K Quick Search shortcut
  useEffect(() => {
    if (authScreen !== 'app') return;
    const handleKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsSearchOpen(prev => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [authScreen]);

  // Legacy client readiness compatibility state
  const [legacyClients, setLegacyClients] = useState(() => {
    const saved = localStorage.getItem('kia_clients_v2');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (parsed.length >= INITIAL_CLIENTS.length) return parsed;
      } catch (e) {
        console.error('Failed to parse saved clients:', e);
      }
    }
    return INITIAL_CLIENTS;
  });
  const [selectedClientForCalc, setSelectedClientForCalc] = useState(null);

  useEffect(() => {
    localStorage.setItem('kia_clients_v2', JSON.stringify(legacyClients));
  }, [legacyClients]);

  const refreshAllState = useCallback(() => {
    setCases(crmService.getCases());
    setSyncVersion(v => v + 1);
  }, []);

  const syncAllFromSupabase = useCallback(async () => {
    await authService.syncStaffFromSupabase();
    await Promise.all([
      crmService.syncCasesFromSupabase(),
      documentService.syncDocumentsFromSupabase(),
      taskService.syncTasksFromSupabase(),
      applicationService.syncApplicationsFromSupabase(),
      financeService.syncFinanceFromSupabase(),
      grantService.syncGrantsFromSupabase(),
      readinessService.syncAssessmentsFromSupabase(),
      legacyRecoveryService.syncLegacyStagingFromSupabase()
    ]);
    const refreshedUser = authService.getCurrentUser();
    if (refreshedUser) setCurrentUser(refreshedUser);
    setCases(crmService.getCases());
    setSyncVersion(v => v + 1);
  }, []);

  const handleLoginSuccess = async (staffUser) => {
    const updated = authService.setCurrentUser(staffUser.id);
    setCurrentUser(updated);
    sessionStorage.setItem('kia_auth_user_id', updated.id);
    setAuthScreen('app');
    const targetTab = getTabFromLocation();
    setActiveTabState(targetTab);
    pushBrowserPath(TAB_TO_PATH[targetTab] || '/overview');
    await syncAllFromSupabase();
  };

  // Initial sync + Supabase Realtime multi-user subscription when authenticated
  useEffect(() => {
    if (authScreen !== 'app') return;
    let cancelled = false;
    let debounceTimer = null;

    syncAllFromSupabase().catch(err => console.warn('Initial Supabase sync error:', err));

    if (!isSupabaseConfigured || !supabase) {
      return () => { cancelled = true; };
    }

    const scheduleSync = () => {
      if (cancelled) return;
      if (debounceTimer) clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => {
        if (!cancelled) {
          syncAllFromSupabase().catch(() => {});
        }
      }, 650);
    };

    const channel = supabase
      .channel('kia-ops-realtime')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'cases' }, scheduleSync)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'tasks' }, scheduleSync)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'case_doc_requirements' }, scheduleSync)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'grant_applications' }, scheduleSync)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'payments' }, scheduleSync)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'invoices' }, scheduleSync)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'grant_opportunities' }, scheduleSync)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'readiness_assessments' }, scheduleSync)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'legacy_migration_staging' }, scheduleSync)
      .subscribe();

    return () => {
      cancelled = true;
      if (debounceTimer) clearTimeout(debounceTimer);
      supabase.removeChannel(channel);
    };
  }, [authScreen, syncAllFromSupabase]);

  const handleSignOut = async () => {
    await authService.signOut();
    setCurrentUser(null);
    sessionStorage.removeItem('kia_auth_user_id');
    setAuthScreen('landing');
    pushBrowserPath('/');
  };

  // Live metrics recalculated on state/realtime sync
  const ceoMetrics = dashboardService.getCeoMetrics();
  const underReviewDocsCount = documentService
    .getCaseRequirements()
    .filter(r => r.status === 'under_review' || r.status === 'uploaded').length;

  const handleSaveScores = (clientId, newScores) => {
    setLegacyClients(prev => prev.map(c => {
      if (c.id === clientId) {
        return {
          ...c,
          scores: newScores,
          checklist: {
            ...c.checklist,
            initialAssessmentDone: true
          }
        };
      }
      return c;
    }));
  };

  const handleExportReportForClient = (client, scores) => {
    if (scores) {
      handleSaveScores(client.id, scores);
    }
    setSelectedClientForCalc(client);
    navigateToTab('reports');
  };

  const handleClientRegistered = (newCase) => {
    refreshAllState();
    setSelectedCaseForDossier(newCase);
  };

  return (
    <div className="min-h-screen bg-[#f7f8fa] flex flex-col font-sans">
      {clientUploadToken ? (
        <Suspense fallback={<div className="p-8 max-w-4xl mx-auto w-full"><ViewSkeleton /></div>}>
          <ClientUploadPortal
            token={clientUploadToken}
            onExitPortal={() => {
              setClientUploadToken(null);
              if (window.location.search.includes('token=') || window.location.search.includes('portal=')) {
                window.history.replaceState({}, document.title, window.location.pathname);
              }
            }}
          />
        </Suspense>
      ) : authScreen === 'landing' ? (
        <LandingPage
          onGoToLogin={() => {
            setAuthScreen('login');
            pushBrowserPath('/login');
          }}
          onOpenClientToken={(token) => setClientUploadToken(token)}
        />
      ) : authScreen === 'login' || !currentUser ? (
        <LoginPage
          onLoginSuccess={handleLoginSuccess}
          onBackToWelcome={() => {
            setAuthScreen('landing');
            pushBrowserPath('/');
          }}
        />
      ) : (
        <>
          <AppShell
            activeTab={activeTab}
            setActiveTab={navigateToTab}
            currentUser={currentUser}
            clientCount={cases.length}
            verifiedFees={ceoMetrics.verifiedFeesAmount}
            overdueTasksCount={ceoMetrics.overdueTasksCount}
            underReviewDocsCount={underReviewDocsCount}
            onOpenNewClient={() => setIsNewClientOpen(true)}
            onOpenSearch={() => setIsSearchOpen(true)}
            onOpenTeamManagement={() => setIsTeamModalOpen(true)}
            onOpenChangePassword={() => setIsChangePasswordOpen(true)}
            onSignOut={handleSignOut}
          >
            <ErrorBoundary key={activeTab} onReset={refreshAllState}>
              <Suspense fallback={<ViewSkeleton />}>
                {activeTab === 'ceo_dashboard' && (
                  <CeoDashboardView
                    key={`ceo-${syncVersion}`}
                    onNavigateTab={navigateToTab}
                    onOpenNewClient={() => setIsNewClientOpen(true)}
                    onOpenTeamManagement={() => setIsTeamModalOpen(true)}
                  />
                )}

                {activeTab === 'crm_cases' && (
                  <CrmCasesView
                    syncVersion={syncVersion}
                    onSelectCase={(c) => setSelectedCaseForDossier(c)}
                    onOpenNewClient={() => setIsNewClientOpen(true)}
                  />
                )}

                {activeTab === 'documents' && (
                  <DocumentHubView
                    syncVersion={syncVersion}
                    onSelectCase={(c) => setSelectedCaseForDossier(c)}
                    onOpenClientPortalSim={(tok) => setClientUploadToken(tok)}
                  />
                )}

                {activeTab === 'tasks' && (
                  <TasksView syncVersion={syncVersion} />
                )}

                {activeTab === 'pipeline' && (
                  <ApplicationPipelineView
                    syncVersion={syncVersion}
                    onOpenMatcher={() => navigateToTab('matcher')}
                  />
                )}

                {activeTab === 'grants' && (
                  <GrantCatalogueView
                    syncVersion={syncVersion}
                    onAdoptOpportunity={() => navigateToTab('matcher')}
                  />
                )}

                {activeTab === 'matcher' && (
                  <GrantMatcher
                    key={`matcher-${syncVersion}`}
                    onApplicationAdopted={() => navigateToTab('pipeline')}
                  />
                )}

                {activeTab === 'calculator' && (
                  <ReadinessCalculator
                    clients={legacyClients}
                    selectedClient={selectedClientForCalc}
                    onSaveScores={handleSaveScores}
                    onExportReport={handleExportReportForClient}
                  />
                )}

                {activeTab === 'finance' && (
                  <FinanceDeskView syncVersion={syncVersion} />
                )}

                {activeTab === 'automation' && (
                  <AutomationControlView syncVersion={syncVersion} />
                )}

                {activeTab === 'reports' && (
                  selectedClientForCalc ? (
                    <PrintableReport
                      clients={legacyClients}
                      selectedClient={selectedClientForCalc}
                      onBack={() => setSelectedClientForCalc(null)}
                    />
                  ) : (
                    <OperationalReportsView key={`reports-${syncVersion}`} />
                  )
                )}

                {activeTab === 'legacy_recovery' && (
                  <LegacyRecoveryView
                    key={`legacy-${syncVersion}`}
                    onReconciledCase={refreshAllState}
                  />
                )}
              </Suspense>
            </ErrorBoundary>
          </AppShell>

          {/* Lazy-Loaded Modals & Slide-Over Drawers */}
          <Suspense fallback={null}>
            {selectedCaseForDossier && (
              <CaseDossierModal
                initialCase={selectedCaseForDossier}
                onClose={() => setSelectedCaseForDossier(null)}
                onCaseUpdated={refreshAllState}
              />
            )}

            {isNewClientOpen && (
              <NewClientIntakeModal
                isOpen={isNewClientOpen}
                onClose={() => setIsNewClientOpen(false)}
                onClientRegistered={handleClientRegistered}
              />
            )}

            {isTeamModalOpen && (
              <TeamManagementModal
                isOpen={isTeamModalOpen}
                onClose={() => setIsTeamModalOpen(false)}
                currentUser={currentUser}
                onTeamUpdated={() => setSyncVersion(v => v + 1)}
              />
            )}

            {isSearchOpen && (
              <GlobalSearchModal
                isOpen={isSearchOpen}
                onClose={() => setIsSearchOpen(false)}
                onSelectCase={(c) => setSelectedCaseForDossier(c)}
                onNavigateTab={navigateToTab}
              />
            )}
          </Suspense>

          <ChangePasswordModal
            isOpen={isChangePasswordOpen}
            onClose={() => setIsChangePasswordOpen(false)}
            currentUser={currentUser}
          />
        </>
      )}

      {/* Supabase Email Password Recovery Modal */}
      <ChangePasswordModal
        isOpen={isPasswordRecoveryMode}
        isRecoveryMode={true}
        onClose={() => {
          setIsPasswordRecoveryMode(false);
          if (window.location.hash) {
            window.history.replaceState({}, document.title, window.location.pathname);
          }
        }}
        onRecoveryComplete={() => {
          setIsPasswordRecoveryMode(false);
          setCurrentUser(null);
          sessionStorage.removeItem('kia_auth_user_id');
          setAuthScreen('login');
          pushBrowserPath('/login');
          if (window.location.hash) {
            window.history.replaceState({}, document.title, window.location.pathname);
          }
        }}
      />

      {/* Global Toast Notification Stack */}
      <ToastContainer />
    </div>
  );
}
