import React, { Suspense, lazy, useEffect, useState } from 'react';
import { WifiOff, Clock, RefreshCw } from 'lucide-react';
import { useApp } from './context/AppContext.tsx';
import { Header } from './components/Header.tsx';
import { DailyTop20View } from './components/DailyTop20View.tsx';
import { ToastContainer } from './components/ToastContainer.tsx';
import { MobileBottomNav } from './components/MobileBottomNav.tsx';

// Lazy-load secondary views & heavy overlays so initial mobile bundle stays lean
const FixturesView = lazy(() => import('./components/FixturesView.tsx').then(m => ({ default: m.FixturesView })));
const BeastBoardView = lazy(() => import('./components/BeastBoardView.tsx').then(m => ({ default: m.BeastBoardView })));
const AccaStudioView = lazy(() => import('./components/AccaStudioView.tsx').then(m => ({ default: m.AccaStudioView })));
const BetSlipXRayView = lazy(() => import('./components/BetSlipXRayView.tsx').then(m => ({ default: m.BetSlipXRayView })));
const ValidationView = lazy(() => import('./components/ValidationView.tsx').then(m => ({ default: m.ValidationView })));
const RealityCheckView = lazy(() => import('./components/RealityCheckView.tsx').then(m => ({ default: m.RealityCheckView })));
const DiscoveryView = lazy(() => import('./components/DiscoveryView.tsx').then(m => ({ default: m.DiscoveryView })));
const PerformanceView = lazy(() => import('./components/PerformanceView.tsx').then(m => ({ default: m.PerformanceView })));
const BankrollView = lazy(() => import('./components/BankrollView.tsx').then(m => ({ default: m.BankrollView })));
const AdminCentreView = lazy(() => import('./components/AdminCentreView.tsx').then(m => ({ default: m.AdminCentreView })));
const MatchDrawer = lazy(() => import('./components/MatchDrawer.tsx').then(m => ({ default: m.MatchDrawer })));
const GeminiChatModal = lazy(() => import('./components/GeminiChatModal.tsx').then(m => ({ default: m.GeminiChatModal })));

const ViewFallback: React.FC = () => (
  <div className="card p-8 text-center text-sm text-[var(--text-muted)]">
    Loading view...
  </div>
);

const STALE_FIXTURES_MS = 6 * 60 * 60 * 1000;

function formatAgeLabel(iso: string | null, nowMs: number): string | null {
  if (!iso) return null;
  const parsed = Date.parse(iso);
  if (Number.isNaN(parsed)) return null;
  const diffMs = Math.max(0, nowMs - parsed);
  const hours = Math.floor(diffMs / (60 * 60 * 1000));
  if (hours >= 48) return `${Math.floor(hours / 24)}d ago`;
  if (hours >= 1) return `${hours}h ago`;
  const mins = Math.max(1, Math.floor(diffMs / (60 * 1000)));
  return `${mins}m ago`;
}

export const AppContent: React.FC = () => {
  const { activeView, drawerOpen, aiChatOpen, lastSyncedAt, isSyncing, refreshFixtures, dataSource } = useApp();
  const [isOnline, setIsOnline] = useState<boolean>(() => (typeof navigator !== 'undefined' ? navigator.onLine : true));
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    const tick = setInterval(() => setNowMs(Date.now()), 60 * 1000);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      clearInterval(tick);
    };
  }, []);

  const syncedMs = lastSyncedAt ? Date.parse(lastSyncedAt) : NaN;
  const isStale = Number.isFinite(syncedMs) && (nowMs - syncedMs) >= STALE_FIXTURES_MS;
  const isOfflineSource = /offline/i.test(dataSource || '');
  const ageLabel = formatAgeLabel(lastSyncedAt, nowMs);
  const showConnectivityBanner = !isOnline || isStale || isOfflineSource;

  return (
    <div className="min-h-[100dvh] flex flex-col text-[var(--text)] antialiased">
      {/* Header */}
      <Header />

      {/* Compact Offline / Stale-Data Banner */}
      {showConnectivityBanner && (
        <div
          role="status"
          aria-live="polite"
          className={`w-full border-b px-[max(0.75rem,env(safe-area-inset-left))] sm:px-6 py-2 main-safe-x ${
            !isOnline || isOfflineSource
              ? 'bg-red-950/70 border-red-500/40 text-red-100'
              : 'bg-amber-950/60 border-amber-500/40 text-amber-100'
          }`}
        >
          <div className="max-w-[1280px] mx-auto flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 min-w-0">
              {!isOnline || isOfflineSource ? (
                <WifiOff className="w-3.5 h-3.5 shrink-0 text-red-300" />
              ) : (
                <Clock className="w-3.5 h-3.5 shrink-0 text-amber-300" />
              )}
              <span className="font-semibold">
                {!isOnline || isOfflineSource
                  ? `You're offline — showing cached fixtures${ageLabel ? ` (updated ${ageLabel})` : ''}.`
                  : `Fixtures data may be older (updated ${ageLabel || 'over 6h ago'}).`}
              </span>
            </div>
            {isOnline && (
              <button
                onClick={() => refreshFixtures(true)}
                disabled={isSyncing}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[var(--radius-sm)] bg-white/10 hover:bg-white/20 text-white font-semibold cursor-pointer disabled:opacity-60 shrink-0"
              >
                <RefreshCw className={`w-3 h-3 ${isSyncing ? 'animate-spin' : ''}`} />
                <span>{isSyncing ? 'Syncing...' : 'Sync Now'}</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 w-full max-w-[1280px] mx-auto px-[max(0.75rem,env(safe-area-inset-left))] sm:px-6 py-4 sm:py-6 pb-8 sm:pb-12 main-safe-x">
        <Suspense fallback={<ViewFallback />}>
          {activeView === 'daily-top15' && <DailyTop20View />}
          {activeView === 'fixtures' && <FixturesView />}
          {activeView === 'beastboard' && <BeastBoardView />}
          {activeView === 'accumulator' && <AccaStudioView />}
          {activeView === 'betslip' && <BetSlipXRayView />}
          {activeView === 'validation' && <ValidationView />}
          {activeView === 'reality-check' && <RealityCheckView />}
          {activeView === 'discovery' && <DiscoveryView />}
          {activeView === 'performance' && <PerformanceView />}
          {activeView === 'bankroll' && <BankrollView />}
          {activeView === 'admin' && <AdminCentreView />}
        </Suspense>
      </main>

      {/* HyenaX Footer */}
      <footer className="border-t border-[var(--border)] bg-[#090d16]/90 backdrop-blur-md py-6 pb-24 lg:pb-6 footer-landscape-safe text-xs text-[var(--text-muted)]">
        <div className="max-w-[1280px] mx-auto px-[max(0.75rem,env(safe-area-inset-left))] sm:px-6 main-safe-x flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="space-y-1 text-center sm:text-left">
            <div className="font-display font-bold text-[var(--text)]">
              Hyena<span className="text-[var(--primary)]">X</span> · The Ndlela Millionaires GoldPack
            </div>
            <div className="font-num">
              36-Model Human+Systems+AI Consensus · 6-Pass Verified · 27 Feeds (incl. 5DollarFootballAPI &amp; OpenLigaDB) · SAST (UTC+2)
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2.5 sm:gap-3 text-xs">
            <span className="badge badge-primary font-semibold">
              18+ Responsible Staking
            </span>
            <span className="font-num text-[var(--text-muted)]">High-Probability Only (&ge; 85.0%)</span>
          </div>
        </div>
      </footer>

      {/* Mobile Thumb-Zone Bottom Navigation (< 1024px) */}
      <MobileBottomNav />

      {/* Modals & Overlays (mounted on demand for faster mobile startup) */}
      <Suspense fallback={null}>
        {drawerOpen && <MatchDrawer />}
        {aiChatOpen && <GeminiChatModal />}
      </Suspense>
      <ToastContainer />
    </div>
  );
};

export default function App() {
  return <AppContent />;
}
