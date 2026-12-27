import React, { useState, useEffect } from 'react';
import { useApp } from '../context/AppContext.tsx';
import {
  Trophy,
  CalendarDays,
  Zap,
  Layers,
  LayoutGrid,
  Bot,
  X,
  Scan,
  ShieldCheck,
  Sliders,
  Radio,
  BarChart3,
  Wallet,
  Settings,
  ChevronRight,
  Home
} from 'lucide-react';

const SECONDARY_VIEWS = [
  { id: 'daily-10', label: 'Daily 10 Conviction', desc: 'Strictest 10-leg 7-signal shortlist', Icon: ShieldCheck },
  { id: 'landing', label: 'Overview & Guide', desc: 'Landing page, how it works & FAQ', Icon: Home },
  { id: 'betslip', label: 'Bet Slip X-Ray', desc: 'De-vig tickets & flag weak legs', Icon: Scan },
  { id: 'validation', label: 'Validation Suite', desc: 'Walk-forward, CLV & 27 feeds', Icon: ShieldCheck },
  { id: 'reality-check', label: 'Reality Check', desc: 'Accumulator vig & ruin simulator', Icon: Sliders },
  { id: 'discovery', label: 'Discovery & Steam', desc: 'Live odds shifts & conflict logs', Icon: Radio },
  { id: 'performance', label: 'Performance Ledger', desc: 'Audited win rate & league ROI', Icon: BarChart3 },
  { id: 'bankroll', label: 'Bankroll Shield', desc: 'Fractional Kelly & loss safeguard', Icon: Wallet },
  { id: 'admin', label: 'Admin Control Centre', desc: '27 adapters & manual feed sync', Icon: Settings }
];

export const MobileBottomNav: React.FC = () => {
  const {
    activeView,
    setActiveView,
    accumulatorLegs,
    setAiChatOpen,
    sastClock
  } = useApp();

  const [moreOpen, setMoreOpen] = useState(false);

  const isSecondaryActive = SECONDARY_VIEWS.some(v => v.id === activeView);

  useEffect(() => {
    if (!moreOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMoreOpen(false);
    };
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [moreOpen]);

  const primaryTabs = [
    { id: 'daily-top15', label: 'Top 20', Icon: Trophy },
    { id: 'fixtures', label: 'Fixtures', Icon: CalendarDays },
    { id: 'beastboard', label: 'Beast', Icon: Zap },
    { id: 'accumulator', label: 'Acca', Icon: Layers, count: accumulatorLegs.length }
  ];

  const handleNavigate = (id: string) => {
    setActiveView(id);
    setMoreOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <>
      {/* Bottom-Sheet More Menu on Mobile / Tablet (< 1024px) */}
      {moreOpen && (
        <div
          onClick={() => setMoreOpen(false)}
          className="lg:hidden fixed inset-0 z-50 bg-[#0F172A]/40 backdrop-blur-[2px] flex items-end"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-label="HyenaX Intelligence Suite Menu"
            className="w-full max-h-[84dvh] bg-white border-t border-[#E2E8F0] rounded-t-2xl shadow-2xl overflow-y-auto overscroll-contain pb-safe main-safe-x animate-in slide-in-from-bottom-sheet"
          >
            {/* Grab Handle */}
            <div className="flex justify-center pt-2.5 pb-1">
              <div className="w-10 h-1 rounded-full bg-[#CBD5E1]" />
            </div>

            <div className="px-4 py-3 border-b border-[var(--border)] flex items-center justify-between gap-3">
              <div>
                <div className="font-display font-bold text-base text-[var(--text)]">
                  Intelligence &amp; Risk Suite
                </div>
                <div className="text-xs font-num text-[var(--text-muted)]">
                  {sastClock} · High-Prob Gate (&ge; 85.0%)
                </div>
              </div>
              <button
                onClick={() => setMoreOpen(false)}
                aria-label="Close tools menu"
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)] text-[var(--text-muted)] hover:text-[var(--text)] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 space-y-2.5">
              {/* Featured AI Oracle CTA */}
              <button
                onClick={() => {
                  setMoreOpen(false);
                  setAiChatOpen(true);
                }}
                className="w-full p-3.5 rounded-[var(--radius-md)] bg-[#EBF2FF] hover:bg-[#DBEAFE] border border-[#BFDBFE] flex items-center justify-between gap-3 text-left cursor-pointer min-h-[56px] transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-[var(--radius-sm)] bg-[var(--primary)] text-[var(--on-primary)] flex items-center justify-center shrink-0">
                    <Bot className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="font-bold text-sm text-[var(--text)]">HyenaX Quantitative AI Oracle</div>
                    <div className="text-xs text-[var(--text-muted)] truncate">
                      Ask grounded questions with Google Search &amp; Maps
                    </div>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-[var(--primary)] shrink-0" />
              </button>

              {/* Secondary Tools List */}
              <div className="grid grid-cols-1 min-[520px]:grid-cols-2 gap-2 pt-1">
                {SECONDARY_VIEWS.map(({ id, label, desc, Icon }) => {
                  const active = activeView === id;
                  return (
                    <button
                      key={id}
                      onClick={() => handleNavigate(id)}
                      className={`p-3 rounded-[var(--radius-sm)] border flex items-center gap-3 text-left transition-colors cursor-pointer min-h-[54px] ${
                        active
                          ? 'bg-[#EBF2FF] border-[#BFDBFE] text-[#1D63FF]'
                          : 'bg-[#F5F7FA] border-[#E2E8F0] text-[#0F172A] hover:bg-[#F2EDE4] hover:border-[#D6CCBA]'
                      }`}
                    >
                      <div
                        className={`w-9 h-9 rounded-[var(--radius-sm)] flex items-center justify-center shrink-0 border ${
                          active
                            ? 'bg-white border-[#BFDBFE] text-[#1D63FF]'
                            : 'bg-white border-[#E2E8F0] text-[#475569]'
                        }`}
                      >
                        <Icon className="w-4 h-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-bold truncate">{label}</div>
                        <div className="text-xs text-[var(--text-muted)] truncate">{desc}</div>
                      </div>
                      <ChevronRight className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Fixed Thumb-Zone Bottom Navigation Bar (< 1024px) */}
      <nav
        aria-label="Mobile bottom navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 border-t border-[#E2E8F0] bg-white/95 backdrop-blur-md pb-safe shadow-[0_-4px_20px_rgba(15,23,42,0.06)]"
      >
        <div className="bottom-nav-inner main-safe-x grid grid-cols-5 h-[56px] max-w-2xl mx-auto">
          {primaryTabs.map(({ id, label, Icon, count }) => {
            const active = activeView === id && !moreOpen;
            return (
              <button
                key={id}
                onClick={() => handleNavigate(id)}
                className={`relative flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition-colors cursor-pointer min-h-[44px] ${
                  active ? 'text-[var(--primary)]' : 'text-[var(--text-muted)] hover:text-[var(--text)]'
                }`}
              >
                {active && (
                  <span className="absolute top-0 inset-x-4 h-[2px] rounded-b-full bg-[var(--primary)]" />
                )}
                <div className="relative">
                  <Icon className="w-5 h-5" />
                  {typeof count === 'number' && count > 0 && (
                    <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-[16px] px-1 rounded-full bg-[var(--primary)] text-[var(--on-primary)] text-[10px] font-num font-bold flex items-center justify-center leading-none">
                      {count}
                    </span>
                  )}
                </div>
                <span className="leading-none tracking-tight">{label}</span>
              </button>
            );
          })}

          <button
            onClick={() => setMoreOpen(prev => !prev)}
            aria-expanded={moreOpen}
            className={`relative flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition-colors cursor-pointer min-h-[44px] ${
              moreOpen || isSecondaryActive
                ? 'text-[var(--primary)]'
                : 'text-[var(--text-muted)] hover:text-[var(--text)]'
            }`}
          >
            {(moreOpen || isSecondaryActive) && (
              <span className="absolute top-0 inset-x-4 h-[2px] rounded-b-full bg-[var(--primary)]" />
            )}
            <LayoutGrid className="w-5 h-5" />
            <span className="leading-none tracking-tight">Tools</span>
          </button>
        </div>
      </nav>
    </>
  );
};
