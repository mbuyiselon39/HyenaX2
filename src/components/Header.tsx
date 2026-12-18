import React, { useState, useMemo, useEffect, useRef } from 'react';
import { useApp } from '../context/AppContext.tsx';
import {
  Search, RefreshCw, Bot, ChevronDown, Clock, Menu, X, Check
} from 'lucide-react';
import hyenaxGoldLogo from '../assets/images/hyenax_gold_logo_1787862013424.jpg';

interface NavItem {
  id: string;
  label: string;
  desc?: string;
  count?: number;
}

export const Header: React.FC = () => {
  const {
    activeView, setActiveView,
    sastClock, utcClock,
    isSyncing, refreshFixtures,
    accumulatorLegs, setAiChatOpen,
    query, setQuery, dataSource
  } = useApp();

  const [navDropdownOpen, setNavDropdownOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setNavDropdownOpen(false);
        setMobileMenuOpen(false);
        setSearchOpen(false);
      }
    };
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setNavDropdownOpen(false);
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  useEffect(() => {
    if (searchOpen && searchInputRef.current) {
      searchInputRef.current.focus();
    }
  }, [searchOpen]);

  const primaryItems: NavItem[] = useMemo(() => [
    { id: 'daily-top15', label: 'Top 20 Bankers' },
    { id: 'fixtures', label: 'Fixtures' },
    { id: 'beastboard', label: 'Beast Board' },
    { id: 'accumulator', label: 'Acca Studio', count: accumulatorLegs.length },
    { id: 'betslip', label: 'Slip X-Ray' },
  ], [accumulatorLegs.length]);

  const secondaryItems: NavItem[] = useMemo(() => [
    { id: 'validation', label: 'Validation Suite', desc: 'Walk-forward, CLV & 27 data sources' },
    { id: 'reality-check', label: 'Reality Check', desc: 'Probability calibration & ruin simulator' },
    { id: 'discovery', label: 'Discovery', desc: 'Lineups, conflicts & steam alerts' },
    { id: 'performance', label: 'Performance', desc: 'Accuracy ledger & competition ROI' },
    { id: 'bankroll', label: 'Bankroll', desc: 'Fractional Kelly & loss safeguards' },
    { id: 'admin', label: 'Admin Centre', desc: '27 research adapters & live cache sync' },
  ], []);

  const allItems = useMemo(() => [...primaryItems, ...secondaryItems], [primaryItems, secondaryItems]);

  const navigateTo = (id: string) => {
    setActiveView(id);
    setNavDropdownOpen(false);
    setMobileMenuOpen(false);
  };

  const isSecondaryActive = secondaryItems.some(i => i.id === activeView);
  const activeSecondaryLabel = secondaryItems.find(i => i.id === activeView)?.label;

  return (
    <header className="sticky top-0 z-30 border-b border-[var(--border)] bg-[#090d16]/90 backdrop-blur-md">
      <div className="header-bar-inner main-safe-x mx-auto max-w-[1280px] h-[54px] lg:h-[60px] flex items-center justify-between gap-2 sm:gap-4">

        {/* Brand Zone */}
        <button
          onClick={() => navigateTo('daily-top15')}
          className="flex items-center gap-2 sm:gap-2.5 shrink-0 cursor-pointer whitespace-nowrap min-h-[44px]"
          title="HyenaX · The Ndlela Millionaires GoldPack"
        >
          <div className="w-8 h-8 rounded-[var(--radius-sm)] overflow-hidden border border-amber-500/40 bg-[#0e1320] flex items-center justify-center shrink-0 shadow-[0_0_14px_rgba(245,158,11,0.18)]">
            <img
              src={hyenaxGoldLogo}
              alt="HyenaX"
              className="w-full h-full object-cover"
              onError={(e) => {
                const img = e.currentTarget;
                if (!img.dataset.fallback) {
                  img.dataset.fallback = '1';
                  img.src = '/icons/icon.svg';
                } else {
                  img.style.display = 'none';
                }
              }}
            />
          </div>
          <span className="font-display font-bold text-lg tracking-tight text-[var(--text)] whitespace-nowrap">
            Hyena<span className="text-[var(--primary)]">X</span>
          </span>
        </button>

        {/* Center Desktop Navigation */}
        <nav aria-label="Primary navigation" className="hidden lg:flex items-center gap-1 shrink-0">
          {primaryItems.map(item => {
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                onClick={() => navigateTo(item.id)}
                className={`px-3 py-1.5 rounded-[var(--radius-sm)] text-[14px] font-semibold transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-amber-500/12 text-[var(--primary)] border border-amber-500/35'
                    : 'text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--surface-alt)]/70 border border-transparent'
                }`}
              >
                <span>{item.label}</span>
                {typeof item.count === 'number' && item.count > 0 && (
                  <span className="px-1.5 py-0.5 rounded-full text-[11px] leading-none bg-[var(--primary)] text-[var(--on-primary)] font-bold font-num">
                    {item.count}
                  </span>
                )}
              </button>
            );
          })}

          {/* Expanding More Dropdown */}
          <div className="relative shrink-0" ref={dropdownRef}>
            <button
              onClick={() => setNavDropdownOpen(prev => !prev)}
              aria-expanded={navDropdownOpen}
              aria-haspopup="menu"
              className={`px-3 py-1.5 rounded-[var(--radius-sm)] text-[14px] font-semibold transition-colors flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer ${
                isSecondaryActive || navDropdownOpen
                  ? 'bg-amber-500/12 text-[var(--primary)] border border-amber-500/35'
                  : 'text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--surface-alt)]/70 border border-transparent'
              }`}
            >
              <span>{isSecondaryActive ? activeSecondaryLabel : 'More'}</span>
              <ChevronDown
                className={`w-3.5 h-3.5 transition-transform duration-150 ${navDropdownOpen ? 'rotate-180 text-[var(--primary)]' : 'text-[var(--text-muted)]'}`}
              />
            </button>

            {navDropdownOpen && (
              <div
                role="menu"
                className="absolute right-0 mt-2 w-72 border border-[var(--border)] bg-[#0e1320]/95 backdrop-blur-md p-2 z-50 rounded-[var(--radius-md)] space-y-1 shadow-[0_14px_38px_rgba(0,0,0,0.65)]"
              >
                <div className="px-2.5 py-1 text-xs font-semibold text-[var(--text-muted)]">
                  Intelligence &amp; Risk Suite
                </div>
                {secondaryItems.map(item => {
                  const active = activeView === item.id;
                  return (
                    <button
                      key={item.id}
                      role="menuitem"
                      onClick={() => navigateTo(item.id)}
                      className={`w-full px-3 py-2 rounded-[var(--radius-sm)] text-left transition-colors flex items-center justify-between gap-2 cursor-pointer ${
                        active
                          ? 'bg-[var(--surface-alt)] text-[var(--primary)] font-semibold'
                          : 'text-[var(--text)] hover:bg-[var(--surface-alt)]/70'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-[13px] font-semibold truncate">{item.label}</div>
                        {item.desc && (
                          <div className="text-xs text-[var(--text-muted)] truncate">{item.desc}</div>
                        )}
                      </div>
                      {active && <Check className="w-4 h-4 text-[var(--primary)] shrink-0" />}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </nav>

        {/* Right Utility Zone */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            onClick={() => setSearchOpen(prev => !prev)}
            aria-expanded={searchOpen}
            aria-label="Toggle quick search"
            title={query ? `Filtering: "${query}"` : 'Search teams & competitions'}
            className={`relative min-w-[42px] min-h-[42px] lg:min-w-0 lg:min-h-0 flex items-center justify-center p-2 rounded-[var(--radius-sm)] border transition-colors cursor-pointer shrink-0 ${
              searchOpen || query
                ? 'border-[var(--primary)] bg-[var(--surface-alt)] text-[var(--primary)]'
                : 'border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--surface-alt)]'
            }`}
          >
            <Search className="w-4 h-4" />
          </button>

          <div
            className="hidden sm:flex items-center gap-1.5 px-2.5 py-1.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)] shrink-0"
            title={`${utcClock} · ${dataSource}`}
          >
            <Clock className="w-3.5 h-3.5 text-[var(--primary)]" />
            <span className="text-xs font-semibold text-[var(--text)] font-num whitespace-nowrap">
              {sastClock}
            </span>
          </div>

          <button
            onClick={() => refreshFixtures(true)}
            disabled={isSyncing}
            className="min-w-[42px] min-h-[42px] lg:min-w-0 lg:min-h-0 flex items-center justify-center p-2 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)] hover:text-[var(--primary)] hover:bg-[var(--surface-alt)] transition-colors cursor-pointer shrink-0 disabled:opacity-50"
            title={`Force sync live fixture feed (${dataSource})`}
            aria-label="Synchronize live fixtures"
          >
            <RefreshCw className={`w-4 h-4 ${isSyncing ? 'animate-spin text-[var(--primary)]' : ''}`} />
          </button>

          <button
            onClick={() => setAiChatOpen(true)}
            aria-label="Open AI Oracle"
            title="Open the Quantitative AI Oracle"
            className="sm:hidden min-w-[42px] min-h-[42px] flex items-center justify-center p-2 rounded-[var(--radius-sm)] bg-gradient-to-br from-amber-500 to-yellow-500 text-[var(--on-primary)] shadow-[0_3px_12px_rgba(245,158,11,0.35)] cursor-pointer shrink-0"
          >
            <Bot className="w-4 h-4" />
          </button>

          <button
            onClick={() => setAiChatOpen(true)}
            className="button hidden sm:inline-flex whitespace-nowrap shrink-0"
            title="Open the Quantitative AI Oracle"
          >
            <Bot className="w-4 h-4 shrink-0" />
            <span>AI Oracle</span>
          </button>

          <button
            onClick={() => setMobileMenuOpen(prev => !prev)}
            className="lg:hidden min-w-[42px] min-h-[42px] flex items-center justify-center p-2 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] text-[var(--text)] hover:bg-[var(--surface-alt)] cursor-pointer shrink-0"
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Expandable Search Drawer Strip */}
      {searchOpen && (
        <div className="border-t border-[var(--border)] bg-[var(--surface-alt)]">
          <div className="mx-auto max-w-[1280px] px-3 sm:px-6 py-2.5 flex items-center gap-2">
            <div className="relative flex-1 min-w-0">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--text-muted)]" />
              <input
                ref={searchInputRef}
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  if (e.target.value.trim() && activeView !== 'fixtures') {
                    setActiveView('fixtures');
                  }
                }}
                placeholder="Search club, league, or country..."
                className="fieldbook-input w-full pl-9 pr-10"
              />
              {query && (
                <button
                  onClick={() => setQuery('')}
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 min-w-[36px] min-h-[36px] flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text)] cursor-pointer"
                  aria-label="Clear search"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
            <button
              onClick={() => setSearchOpen(false)}
              className="btn-secondary shrink-0"
            >
              Done
            </button>
          </div>
        </div>
      )}

      {/* Mobile Expandable Drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden border-t border-[var(--border)] bg-[var(--surface)] max-h-[75dvh] overflow-y-auto overscroll-contain">
          <div className="px-3 sm:px-4 py-3 space-y-3">
            <div className="grid grid-cols-1 min-[520px]:grid-cols-2 gap-1.5">
              {allItems.map(item => {
                const active = activeView === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => navigateTo(item.id)}
                    className={`text-left px-3 py-2.5 min-h-[44px] rounded-[var(--radius-sm)] text-sm font-semibold flex items-center justify-between gap-2 cursor-pointer border ${
                      active
                        ? 'bg-[var(--surface-alt)] text-[var(--primary)] border-[var(--primary)]'
                        : 'text-[var(--text)] bg-[var(--surface)] hover:bg-[var(--surface-alt)] border-[var(--border)]'
                    }`}
                  >
                    <span className="truncate">{item.label}</span>
                    {typeof item.count === 'number' && item.count > 0 && (
                      <span className="px-1.5 py-0.5 rounded-full text-[11px] bg-[var(--primary)] text-[var(--on-primary)] font-bold font-num shrink-0">
                        {item.count}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--border)]">
              <span className="text-xs font-num text-[var(--text-muted)] truncate">
                {sastClock} · {utcClock}
              </span>
              <button
                onClick={() => {
                  setMobileMenuOpen(false);
                  setAiChatOpen(true);
                }}
                className="sm:hidden button shrink-0"
              >
                <Bot className="w-4 h-4" />
                <span>AI Oracle</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </header>
  );
};
