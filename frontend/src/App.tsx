import React, { useState, useEffect } from 'react';
import { Header } from './components/layout/Header';
import { Sidebar, NavTab } from './components/layout/Sidebar';
import { DashboardHome } from './components/dashboard/DashboardHome';
import { ChatInterface } from './components/chat/ChatInterface';
import { VoiceAgentModal } from './components/voice/VoiceAgentModal';
import { SymptomGuidance } from './components/triage/SymptomGuidance';
import { ReportAnalyzer } from './components/reports/ReportAnalyzer';
import { MedicationExplorer } from './components/medications/MedicationExplorer';
import { DemoScenarios } from './components/demo/DemoScenarios';
import { AnalyticsDashboard } from './components/analytics/AnalyticsDashboard';
import { PatientProfile } from './components/patient/PatientProfile';
import { SettingsView } from './components/settings/SettingsView';
import { CareFinderView } from './components/locations/CareFinderView';
import { EmergencyModal } from './components/layout/EmergencyModal';
import { DesignSystemShowcase } from './components/ui/DesignSystemShowcase';
import { LanguageProvider } from './hooks/useLanguage';
import { ThemeProvider } from './hooks/useTheme';
import { AuthProvider, useAuth } from './hooks/useAuth';
import { AuthModal } from './components/auth/AuthModal';
import { AuthPage } from './components/auth/AuthPage';
import { AdminLoginPage } from './components/auth/AdminLoginPage';
import { AdminRegisterPage } from './components/auth/AdminRegisterPage';
import { Footer } from './components/layout/Footer';
import { DoctorHandoffDashboard } from './components/summary/DoctorHandoffDashboard';
import { api, PatientProfileData } from './lib/api';
import { speechEngine } from './lib/speech';

export function AppContent() {
  const { user, isAuthenticated, isLoading } = useAuth();
  const [pathname, setPathname] = useState<string>(() => (typeof window !== 'undefined' ? window.location.pathname : '/'));
  const [activeTab, setActiveTab] = useState<NavTab>(() => {
    if (typeof window !== 'undefined') {
      const p = window.location.pathname.toLowerCase();
      if (p === '/admin/dashboard' || p === '/admin/analytics' || p === '/admin/users') return 'analytics';
    }
    return 'dashboard';
  });
  const [voiceOpen, setVoiceOpen] = useState<boolean>(false);
  const [emergencyOpen, setEmergencyOpen] = useState<boolean>(false);
  const [authOpen, setAuthOpen] = useState<boolean>(false);
  const [pendingPrompt, setPendingPrompt] = useState<string | undefined>(undefined);
  const [patientContext, setPatientContext] = useState<PatientProfileData | null>(null);

  // Unlock the mobile audio element directly inside the user's tap gesture.
  // This is a no-op on desktop, which keeps the existing laptop speech path intact.
  const handleOpenVoice = () => {
    speechEngine.unlockMobileAudio();
    setVoiceOpen(true);
  };

  // Load patient context only for regular USER accounts (admins do not access patient records)
  useEffect(() => {
    if (!isAuthenticated || user?.role === 'admin') {
      setPatientContext(null);
      return;
    }
    api.getPatientProfile()
      .then((res) => setPatientContext(res))
      .catch((e) => console.error("Could not load patient profile:", e));
  }, [isAuthenticated, user?.id, user?.role]);

  useEffect(() => {
    const onPop = () => {
      const p = window.location.pathname;
      setPathname(p);
      if (p === '/admin/dashboard' || p === '/admin/analytics' || p === '/admin/users') {
        setActiveTab('analytics');
      }
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-300 flex items-center justify-center text-sm">
        Loading infiHeal AI...
      </div>
    );
  }

  const normalizedPath = pathname.toLowerCase();
  if (normalizedPath === '/admin/register') {
    return (
      <AdminRegisterPage
        onSuccess={() => {
          window.history.pushState({}, '', '/admin/login');
          setPathname('/admin/login');
        }}
        onGoToLogin={() => {
          window.history.pushState({}, '', '/admin/login');
          setPathname('/admin/login');
        }}
        onBackToApp={() => {
          window.history.pushState({}, '', '/');
          setPathname('/');
          setActiveTab('dashboard');
        }}
      />
    );
  }

  if (normalizedPath === '/admin/login') {
    if (isAuthenticated && user?.role === 'admin') {
      window.history.replaceState({}, '', '/admin/dashboard');
    } else {
      return (
        <AdminLoginPage
          onSuccess={() => {
            window.history.pushState({}, '', '/admin/dashboard');
            setPathname('/admin/dashboard');
            setActiveTab('analytics');
          }}
          onBackToApp={() => {
            window.history.pushState({}, '', '/');
            setPathname('/');
            setActiveTab('dashboard');
          }}
        />
      );
    }
  }

  if (!isAuthenticated) {
    if (normalizedPath === '/admin/dashboard' || normalizedPath === '/admin/analytics' || normalizedPath === '/admin/users') {
      return (
        <AdminLoginPage
          onSuccess={() => {
            window.history.pushState({}, '', '/admin/dashboard');
            setPathname('/admin/dashboard');
            setActiveTab('analytics');
          }}
          onBackToApp={() => {
            window.history.pushState({}, '', '/');
            setPathname('/');
          }}
        />
      );
    }
    return <AuthPage />;
  }

  const handleSelectPrompt = (prompt: string) => {
    setPendingPrompt(prompt);
    setActiveTab('chat');
  };

  const handleRunDemoInChat = (prompt: string) => {
    setPendingPrompt(prompt);
    setActiveTab('chat');
  };

  // Strict Role Separation: ADMIN sessions cannot access normal user dashboard/routes
  if (user?.role === 'admin') {
    const isAdminRoute =
      normalizedPath === '/admin/dashboard' ||
      normalizedPath === '/admin/analytics' ||
      normalizedPath === '/admin/users' ||
      normalizedPath === '/admin/login' ||
      normalizedPath === '/';
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans justify-between">
        <main className="min-w-0 w-full flex-1 overflow-y-auto overflow-x-hidden bg-slate-950/40 p-2 sm:p-4 md:p-6">
          {isAdminRoute ? (
            <AnalyticsDashboard initialSection={normalizedPath === '/admin/users' ? 'users' : 'analytics'} />
          ) : (
            <div className="max-w-xl mx-auto mt-16 p-8 rounded-3xl bg-slate-900/90 border border-cyan-500/30 text-center space-y-4">
              <h2 className="text-lg font-bold text-cyan-400">Administrator Session Active</h2>
              <p className="text-xs text-slate-400">
                Administrator accounts are strictly separated from patient user features and cannot access user-only dashboards.
              </p>
              <button
                onClick={() => {
                  window.history.pushState({}, '', '/admin/dashboard');
                  setPathname('/admin/dashboard');
                }}
                className="px-4 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-bold"
              >
                Return to Admin Dashboard
              </button>
            </div>
          )}
        </main>
        <Footer />
      </div>
    );
  }

  // Strict Role Separation: USER sessions cannot access /admin/* routes
  if (normalizedPath.startsWith('/admin')) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans justify-between">
        <main className="flex-1 flex items-center justify-center p-6">
          <div className="max-w-md w-full p-8 rounded-3xl bg-slate-900/90 border border-rose-500/30 text-center space-y-4">
            <h2 className="text-lg font-bold text-rose-400">Administrator Access Denied</h2>
            <p className="text-xs text-slate-400">
              You are currently signed in with a standard User account. Administrator routes require a separate authorized administrator session.
            </p>
            <button
              onClick={() => {
                window.history.pushState({}, '', '/');
                setPathname('/');
                setActiveTab('dashboard');
              }}
              className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold"
            >
              Return to User Dashboard
            </button>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans">
      
      {/* Top Header */}
      <Header
        onOpenVoice={handleOpenVoice}
        onOpenSOS={() => setEmergencyOpen(true)}
        onOpenAuth={() => setAuthOpen(true)}
        onOpenProfile={() => setActiveTab('patient')}
      />

      {/* Main Body */}
      <div className="flex-1 flex min-w-0 overflow-hidden">
        
        {/* Navigation Sidebar */}
        <Sidebar
          activeTab={activeTab}
          onTabChange={(tab) => {
            setPendingPrompt(undefined);
            setActiveTab(tab);
          }}
          onStartVoice={handleOpenVoice}
        />

        {/* Dynamic Content View Area */}
        <main className="flex-1 overflow-y-auto bg-slate-950/40 p-2 sm:p-4 md:p-6">
          {activeTab === 'dashboard' && (
            <DashboardHome
              onNavigate={(tab) => setActiveTab(tab)}
              onStartVoice={() => setVoiceOpen(true)}
              onSelectPrompt={handleSelectPrompt}
            />
          )}

          {activeTab === 'chat' && (
            <ChatInterface
              onOpenVoice={() => setVoiceOpen(true)}
              patientContext={patientContext}
              initialPrompt={pendingPrompt}
            />
          )}

          {activeTab === 'locations' && (
            <CareFinderView />
          )}

          {activeTab === 'symptom' && (
            <SymptomGuidance
              patientContext={patientContext}
              onNavigateToChat={handleSelectPrompt}
            />
          )}

          {activeTab === 'reports' && (
            <ReportAnalyzer
              onNavigateToChat={handleSelectPrompt}
            />
          )}

          {activeTab === 'medications' && (
            <MedicationExplorer
              onNavigateToChat={handleSelectPrompt}
            />
          )}

          {activeTab === 'summary' && (
            <DoctorHandoffDashboard
              patientContext={patientContext}
            />
          )}

          {activeTab === 'demo' && (
            <DemoScenarios
              onRunDemoInChat={handleRunDemoInChat}
              onOpenVoice={() => setVoiceOpen(true)}
            />
          )}

          {activeTab === 'design' && (
            <DesignSystemShowcase />
          )}

          {activeTab === 'analytics' && (
            user?.role === 'admin' ? (
              <AnalyticsDashboard initialSection={normalizedPath === '/admin/users' ? 'users' : 'analytics'} />
            ) : (
              <div className="max-w-xl mx-auto mt-16 p-8 rounded-3xl bg-slate-900/90 border border-rose-500/30 text-center space-y-3">
                <h2 className="text-lg font-bold text-rose-400">Administrator Access Required</h2>
                <p className="text-xs text-slate-400">
                  This section is restricted to authorized infiHeal AI administrators.
                </p>
              </div>
            )
          )}

          {activeTab === 'patient' && (
            <PatientProfile
              onProfileUpdated={(updated) => setPatientContext(updated)}
              onOpenAuth={() => setAuthOpen(true)}
            />
          )}

          {activeTab === 'settings' && (
            <SettingsView />
          )}

          <Footer />
        </main>
      </div>

      {/* Real-Time Voice Agent Full Screen / Modal */}
      <VoiceAgentModal
        isOpen={voiceOpen}
        onClose={() => setVoiceOpen(false)}
        patientContext={patientContext}
      />


      {/* Emergency SOS Modal */}
      <EmergencyModal
        isOpen={emergencyOpen}
        onClose={() => setEmergencyOpen(false)}
      />

      {/* User Authentication Modal */}
      <AuthModal
        isOpen={authOpen}
        onClose={() => setAuthOpen(false)}
      />

    </div>
  );
}

export function App() {
  return (
    <ThemeProvider>
      <LanguageProvider>
        <AuthProvider>
          <AppContent />
        </AuthProvider>
      </LanguageProvider>
    </ThemeProvider>
  );
}

export default App;
