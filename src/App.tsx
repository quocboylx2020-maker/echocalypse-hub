import { useEffect, useState } from 'react';
import { AppShell } from './components/AppShell';
import { ErrorBoundary } from './components/ErrorBoundary';
import { NAV_ITEMS, type TabKey } from './components/navItems';
import { HubDataProvider } from './hooks/HubDataProvider';
import { useHubData } from './hooks/useHubData';
import { DashboardPage } from './pages/DashboardPage';
import {
  RosterAuditPage,
  type RosterSubView,
} from './pages/RosterAuditPage';
import { TeamBuilderPage } from './pages/TeamBuilderPage';
import { TopUpOptimizerPage } from './pages/TopUpOptimizerPage';
import { NewsCodesPage } from './pages/NewsCodesPage';
import { SyncAntigravityPage } from './pages/SyncAntigravityPage';

function parseHashToTab(): TabKey {
  const cleaned = window.location.hash.replace(/^#\/?/, '').trim();
  const found = NAV_ITEMS.find((x) => x.key === cleaned);
  return found ? found.key : 'dashboard';
}

function HubWorkspace() {
  const { loading, error } = useHubData();
  const [activeTab, setActiveTab] = useState<TabKey>(() => parseHashToTab());
  const [rosterSubView, setRosterSubView] = useState<RosterSubView>('cases');

  useEffect(() => {
    const onHashChange = () => {
      setActiveTab(parseHashToTab());
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const handleSelectTab = (tab: TabKey) => {
    window.location.hash = `#/${tab}`;
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenVideoAudit = () => {
    setRosterSubView('video');
    handleSelectTab('roster');
  };

  const handleOpenLeisureCenter = () => {
    setRosterSubView('leisure');
    handleSelectTab('roster');
  };

  return (
    <AppShell activeTab={activeTab} onSelectTab={handleSelectTab}>
      {loading && (
        <div
          className="surface-card"
          style={{ textAlign: 'center', padding: '42px' }}
        >
          Đang tải dữ liệu Echocalypse Global...
        </div>
      )}

      {error && (
        <div
          className="surface-card"
          style={{ borderColor: 'var(--accent-crimson)' }}
          role="alert"
        >
          <strong>Lỗi tải dữ liệu:</strong> {error}
        </div>
      )}

      {!loading && !error && (
        <>
          {activeTab === 'dashboard' && (
            <DashboardPage
              onNavigate={handleSelectTab}
              onOpenVideoAudit={handleOpenVideoAudit}
              onOpenLeisureCenter={handleOpenLeisureCenter}
            />
          )}
          {activeTab === 'roster' && (
            <RosterAuditPage
              activeSubView={rosterSubView}
              onChangeSubView={setRosterSubView}
            />
          )}
          {activeTab === 'teams' && <TeamBuilderPage />}
          {activeTab === 'topup' && <TopUpOptimizerPage />}
          {activeTab === 'news' && <NewsCodesPage />}
          {activeTab === 'sync' && <SyncAntigravityPage />}
        </>
      )}
    </AppShell>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <HubDataProvider>
        <HubWorkspace />
      </HubDataProvider>
    </ErrorBoundary>
  );
}
