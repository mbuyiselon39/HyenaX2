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
  ChevronRight
} from 'lucide-react';

const SECONDARY_VIEWS = [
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
          className="lg:hidden fixed inset-0 z-50 bg-black/60 backdrop-blur-[2px] flex items-end"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-label="HyenaX Intelligence Suite Menu"
            className="w-full max-h-[84dvh] bg-[var(--surface)] border-t border-[var(--border)] rounded-t-2xl shadow-2xl overflow-y-auto overscroll-contain pb-safe main-safe-x animate-in slide-in-from-bottom-sheet"
          >
            {/* Grab Handle */}
            <div className="flex justify-center pt-2.5 pb-1">
              <div className="w-10 h-1 rounded-full bg-white/20" />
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
                className="w-full p-3.5 rounded-[var(--radius-md)] bg-gradient-to-r from-amber-500/20 via-amber-500/10 to-emerald-500/10 border border-amber-500/40 flex items-center justify-between gap-3 text-left cursor-pointer min-h-[56px]"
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
                          ? 'bg-amber-500/12 border-amber-500/45 text-[var(--primary)]'
                          : 'bg-[var(--surface-alt)]/80 border-[var(--border)] text-[var(--text)] hover:border-amber-500/35'
                      }`}
                    >
                      <div
                        className={`w-9 h-9 rounded-[var(--radius-sm)] flex items-center justify-center shrink-0 border ${
                          active
                            ? 'bg-amber-500/15 border-amber-500/40 text-[var(--primary)]'
                            : 'bg-[var(--surface)] border-[var(--border)] text-[var(--text-muted)]'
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
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 border-t border-[var(--border)] bg-[#090d16]/95 backdrop-blur-md pb-safe"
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
