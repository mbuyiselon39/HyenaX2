import React from 'react';
import { useApp } from './context/AppContext.tsx';
import { Header } from './components/Header.tsx';
import { DailyTop20View } from './components/DailyTop20View.tsx';
import { FixturesView } from './components/FixturesView.tsx';
import { BeastBoardView } from './components/BeastBoardView.tsx';
import { AccaStudioView } from './components/AccaStudioView.tsx';
import { BetSlipXRayView } from './components/BetSlipXRayView.tsx';
import { ValidationView } from './components/ValidationView.tsx';
import { RealityCheckView } from './components/RealityCheckView.tsx';
import { DiscoveryView } from './components/DiscoveryView.tsx';
import { PerformanceView } from './components/PerformanceView.tsx';
import { BankrollView } from './components/BankrollView.tsx';
import { AdminCentreView } from './components/AdminCentreView.tsx';
import { MatchDrawer } from './components/MatchDrawer.tsx';
import { GeminiChatModal } from './components/GeminiChatModal.tsx';
import { ToastContainer } from './components/ToastContainer.tsx';
import { MobileBottomNav } from './components/MobileBottomNav.tsx';

export const AppContent: React.FC = () => {
  const { activeView } = useApp();

  return (
    <div className="min-h-screen flex flex-col text-[var(--text)] antialiased">
      {/* Header */}
      <Header />

      {/* Main Content */}
      <main className="flex-1 w-full max-w-[1280px] mx-auto px-3 sm:px-6 py-4 sm:py-6 pb-8 sm:pb-12">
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
      </main>

      {/* HyenaX Footer */}
      <footer className="border-t border-[var(--border)] bg-[#090d16]/90 backdrop-blur-md py-6 pb-24 lg:pb-6 text-xs text-[var(--text-muted)]">
        <div className="max-w-[1280px] mx-auto px-3 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-4">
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
            <span className="font-num text-[var(--text-muted)]">High-Probability Only (&ge; 78.0%)</span>
          </div>
        </div>
      </footer>

      {/* Mobile Thumb-Zone Bottom Navigation (< 1024px) */}
      <MobileBottomNav />

      {/* Modals & Overlays */}
      <MatchDrawer />
      <GeminiChatModal />
      <ToastContainer />
    </div>
  );
};

export default function App() {
  return <AppContent />;
}
