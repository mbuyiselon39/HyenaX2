import React, { useMemo, useState, useEffect } from 'react';
import {
  Target,
  Magnet,
  LifeBuoy,
  ChevronDown,
  ArrowRight,
  Check,
  ShieldCheck,
  BarChart3,
  SlidersHorizontal,
  Menu,
  X
} from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';

const ALERT_STORAGE_KEY = 'hyenax_alert_subscription';

interface SavedAlertSub {
  email: string;
  preference: string;
  subscribedAt: string;
}

interface FaqItem {
  id: string;
  question: string;
  answer: string;
  bullets?: string[];
}

const FAQ_ITEMS: FaqItem[] = [
  {
    id: 'what-is-hyenax',
    question: 'What is HyenaX?',
    answer:
      'HyenaX is a quantitative football prediction platform designed for South African bettors. It tracks upcoming matches across 213 supported global men’s and women’s competitions in SAST (UTC+2), pairing 36 statistical models with 6-pass verification and strict 85.0%+ probability gating.'
  },
  {
    id: 'how-calculated',
    question: 'How are probabilities and picks verified?',
    answer:
      'Every fixture passes through Dixon-Coles bivariate goal modeling, Negative-Binomial overdispersion checks, a 0-0 deadlock guard, and real club-specific expected-goals verification before a pick can pass the 85.0% floor. Picks from teams with only flat league-average stats are flagged clearly and filtered out by default on Top 20, Beast Board, and Bankroll Shield.'
  },
  {
    id: 'odds-and-traps',
    question: 'Why are odds labeled "Est. SA Odds" or blocked below 1.06?',
    answer:
      'Unless a live bookmaker key is connected on the server, displayed Hollywoodbets, Betway, and EasyBet prices are conservative model estimates using a realistic bookmaker margin. Lines below 1.06 are flagged and hidden by default because they pay too little to compensate for rare football upsets. Inside every match drawer and Acca Studio, you can type your real bookmaker odds to check fair value before staking.'
  },
  {
    id: 'dos',
    question: "What are some Do's of using football analytics?",
    answer: 'Consistent discipline protects your bankroll far more than chasing high-odd tickets:',
    bullets: [
      'Be selective and focus only on matches backed by real club-level goal stats.',
      'Wait for confirmed starting lineups and team news before committing stakes.',
      'Check live Hollywoodbets, Betway, or EasyBet odds against model fair odds.',
      'Size stakes conservatively with Quarter-Kelly and respect the 5% single-bet cap.',
      'Track actual settled Won, Lost, and Void results rather than projected probabilities.'
    ]
  },
  {
    id: 'donts',
    question: "What are some Don'ts of using football analytics?",
    answer: 'Avoid the common traps that drain bankrolls even on high-probability picks:',
    bullets: [
      'Do not risk your entire bankroll on a single fixture or long accumulator.',
      'Do not stack two correlated picks from the same match in one slip.',
      'Do not chase losses - allow the 50% drawdown shield to taper stakes after three losses.',
      'Do not take sub-1.06 lines expecting them to be guaranteed payouts.',
      'Do not treat estimated model prices as guaranteed live sportsbook quotes.'
    ]
  },
  {
    id: 'pending-settlement',
    question: 'Why do some finished half-time and corner picks show Pending?',
    answer:
      'HyenaX never guesses outcomes when box-score data is missing. Half-time totals, 2nd-half totals, and corner markets remain marked Pending until actual halftime scores or official corner counts are present in the live feed, keeping the actual track record strictly honest.'
  }
];

function readPickOdds(o: any): number {
  if (typeof o === 'number' && Number.isFinite(o) && o > 1) return o;
  if (typeof o === 'object' && o !== null) {
    const val = Number(o.betway || o.hollywoodbets || o.easybet || 0);
    if (Number.isFinite(val) && val > 1) return val;
  }
  const parsed = parseFloat(String(o ?? ''));
  return Number.isFinite(parsed) && parsed > 1 ? parsed : 0;
}

function isValidEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value.trim());
}

export const LandingPage: React.FC = () => {
  const { fixtures, setActiveView, dailyTop20Picks, lastSyncedAt, setAiChatOpen } = useApp();

  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [openFaqId, setOpenFaqId] = useState<string>('what-is-hyenax');

  // Shared alert subscription state (persisted in localStorage)
  const [savedSub, setSavedSub] = useState<SavedAlertSub | null>(() => {
    try {
      const raw = localStorage.getItem(ALERT_STORAGE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  });

  // Hero form state
  const [heroEmail, setHeroEmail] = useState('');
  const [heroPref, setHeroPref] = useState('Daily Top 20 (1.06+ Odds)');
  const [heroError, setHeroError] = useState('');

  // Mid-page central form state
  const [ctaEmail, setCtaEmail] = useState('');
  const [ctaError, setCtaError] = useState('');

  // Live metrics derived honestly from loaded fixtures
  const stats = useMemo(() => {
    const list = fixtures || [];
    const leagueSet = new Set<string>();
    let finishedCount = 0;
    let won = 0;
    let lost = 0;
    let voided = 0;
    let payableUpcoming = 0;
    let flatUpcoming = 0;

    for (const m of list) {
      if (m.league?.id) leagueSet.add(m.league.id);
      const isFlat = Math.abs(Number(m.home?.xgFor || 0) - Number(m.away?.xgFor || 0)) < 0.001;
      const isFinished = m.matchStatus === 'FINISHED';
      const preds = Array.isArray(m.predictions) && m.predictions.length > 0
        ? m.predictions
        : (m.topPick ? [m.topPick] : []);

      if (isFinished) {
        finishedCount++;
        const seen = new Set<string>();
        for (const p of preds) {
          const key = `${p.market || ''}::${p.selection || ''}`;
          if (seen.has(key)) continue;
          seen.add(key);
          const r = String(p.result || 'PENDING').toUpperCase();
          if (r === 'WON' || r === 'WIN') won++;
          else if (r === 'LOST' || r === 'LOSS') lost++;
          else if (r === 'VOID' || r === 'PUSH') voided++;
        }
      } else {
        const hasPayable = preds.some((p: any) => Number(p?.probability ?? 0) >= 85.0 && readPickOdds(p?.odds) >= 1.06);
        if (hasPayable) {
          if (isFlat) flatUpcoming++;
          else payableUpcoming++;
        }
      }
    }

    const decided = won + lost;
    const winRatePct = decided > 0 ? +((won / decided) * 100).toFixed(1) : null;
    const topActive = dailyTop20Picks.filter(p => !p.isFinished).length;

    return {
      totalFixtures: list.length,
      activeLeagues: leagueSet.size,
      finishedCount,
      won,
      lost,
      voided,
      decided,
      winRatePct,
      payableUpcoming,
      flatUpcoming,
      topActive
    };
  }, [fixtures, dailyTop20Picks]);

  const lastUpdatedLabel = useMemo(() => {
    if (!lastSyncedAt) return null;
    const parsed = new Date(lastSyncedAt);
    if (Number.isNaN(parsed.getTime())) return null;
    return parsed.toLocaleDateString('en-ZA', { day: 'numeric', month: 'short', year: 'numeric' });
  }, [lastSyncedAt]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileNavOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const persistSubscription = (email: string, preference: string) => {
    const sub: SavedAlertSub = {
      email: email.trim().toLowerCase(),
      preference,
      subscribedAt: new Date().toISOString()
    };
    setSavedSub(sub);
    try {
      localStorage.setItem(ALERT_STORAGE_KEY, JSON.stringify(sub));
    } catch {
      // ignore storage errors
    }
  };

  const handleHeroSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValidEmail(heroEmail)) {
      setHeroError('Please enter a valid email address.');
      return;
    }
    setHeroError('');
    persistSubscription(heroEmail, heroPref);
    setHeroEmail('');
  };

  const handleCtaSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValidEmail(ctaEmail)) {
      setCtaError('Please enter a valid email address.');
      return;
    }
    setCtaError('');
    persistSubscription(ctaEmail, heroPref);
    setCtaEmail('');
  };

  const clearSubscription = () => {
    setSavedSub(null);
    try {
      localStorage.removeItem(ALERT_STORAGE_KEY);
    } catch {
      // ignore
    }
  };

  const openView = (viewId: string) => {
    setMobileNavOpen(false);
    setActiveView(viewId);
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const scrollToSection = (sectionId: string) => {
    setMobileNavOpen(false);
    const el = document.getElementById(sectionId);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="min-h-[100dvh] bg-[#F5F7FA] text-[#0F172A] [color-scheme:light] font-sans antialiased">
      {/* ─── TOP BAR (Strict 3-Zone Contract: Wordmark - 4 Links - 1 Primary Action) ─── */}
      <header className="sticky top-0 z-40 h-16 bg-white border-b border-[#E2E8F0]">
        <div className="max-w-[1200px] h-full mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-8">
          {/* Zone 1: Single text element wordmark */}
          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            className="text-xl font-bold tracking-tight text-[#0F172A] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#1D63FF] focus-visible:outline-offset-2"
          >
            Hyena<span className="text-[#1D63FF]">X</span>
          </button>

          {/* Zone 2: 4 concise single-line nav links */}
          <nav aria-label="Landing navigation" className="hidden md:flex items-center gap-7 text-sm font-medium text-[#334155]">
            <button
              type="button"
              onClick={() => scrollToSection('how-it-works')}
              className="hover:text-[#1D63FF] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              How It Works
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('odds-and-bankroll')}
              className="hover:text-[#1D63FF] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Odds Check
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('faq')}
              className="hover:text-[#1D63FF] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              FAQ
            </button>
            <button
              type="button"
              onClick={() => openView('performance')}
              className="hover:text-[#1D63FF] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Track Record
            </button>
          </nav>

          {/* Zone 3: 1 primary bright blue action */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => openView('daily-top15')}
              className="px-4 py-2.5 text-sm font-semibold text-white bg-[#1D63FF] hover:bg-[#154ED6] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[40px]"
            >
              Open Live App
            </button>
            <button
              type="button"
              onClick={() => setMobileNavOpen(prev => !prev)}
              aria-expanded={mobileNavOpen}
              aria-label={mobileNavOpen ? 'Close menu' : 'Open menu'}
              className="md:hidden min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg border border-[#CBD5E1] bg-white text-[#0F172A] cursor-pointer"
            >
              {mobileNavOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile menu dropdown */}
        {mobileNavOpen && (
          <div className="md:hidden bg-white border-b border-[#E2E8F0] px-4 py-3 space-y-1 shadow-sm">
            <button
              type="button"
              onClick={() => scrollToSection('how-it-works')}
              className="w-full text-left px-3 py-2.5 min-h-[44px] text-sm font-medium text-[#0F172A] hover:bg-[#F5F7FA] rounded-lg cursor-pointer"
            >
              How It Works
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('odds-and-bankroll')}
              className="w-full text-left px-3 py-2.5 min-h-[44px] text-sm font-medium text-[#0F172A] hover:bg-[#F5F7FA] rounded-lg cursor-pointer"
            >
              Odds Check &amp; Bankroll
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('faq')}
              className="w-full text-left px-3 py-2.5 min-h-[44px] text-sm font-medium text-[#0F172A] hover:bg-[#F5F7FA] rounded-lg cursor-pointer"
            >
              FAQ
            </button>
            <button
              type="button"
              onClick={() => openView('performance')}
              className="w-full text-left px-3 py-2.5 min-h-[44px] text-sm font-medium text-[#0F172A] hover:bg-[#F5F7FA] rounded-lg cursor-pointer"
            >
              Track Record
            </button>
          </div>
        )}
      </header>

      {/* ─── SECTION 1: HERO (Clean Light-Grey Canvas + Prominent Blue CTA + Right-Side Sign-Up Form) ─── */}
      <section className="bg-[#F5F7FA] py-12 sm:py-16 lg:py-20">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          {/* Left: Bold Headline & Primary CTA */}
          <div className="lg:col-span-7 space-y-6">
            <div className="text-sm font-medium text-[#475569]">
              South African Football Analytics
              <span className="mx-2 text-[#94A3B8]" aria-hidden="true">·</span>
              SAST (UTC+2)
              {lastUpdatedLabel && (
                <>
                  <span className="mx-2 text-[#94A3B8]" aria-hidden="true">·</span>
                  Updated {lastUpdatedLabel}
                </>
              )}
            </div>

            <h1 className="font-bold tracking-tight text-[#0F172A] leading-[1.1] max-w-[640px] text-[clamp(2.25rem,4.5vw,3.65rem)] [text-wrap:balance]">
              Experience South Africa&apos;s Premier Football Analytics Engine
            </h1>

            <p className="text-base sm:text-lg text-[#334155] leading-relaxed max-w-[58ch]">
              Review verified match picks screened by 36 statistical models and 6 sequential checks. Every surfaced selection enforces an 85.0%+ probability gate, real club-level goal stats, and payable 1.06+ odds.
            </p>

            <div className="flex flex-wrap items-center gap-4 pt-1">
              <button
                type="button"
                onClick={() => openView('daily-top15')}
                className="inline-flex items-center justify-center gap-2 px-7 py-3.5 min-h-[48px] text-base font-bold text-white bg-[#1D63FF] hover:bg-[#154ED6] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>Open Daily Top 20</span>
                <ArrowRight className="w-5 h-5" />
              </button>
              <button
                type="button"
                onClick={() => openView('fixtures')}
                className="inline-flex items-center justify-center px-5 py-3.5 min-h-[48px] text-base font-semibold text-[#0F172A] bg-white hover:bg-[#F2EDE4] border border-[#CBD5E1] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Browse All Fixtures
              </button>
            </div>

            <p className="text-xs text-[#64748B] max-w-[56ch] leading-relaxed">
              Independent match intelligence for informed adults (18+). No guaranteed outcomes - compare model fair odds against your live Hollywoodbets, Betway, or EasyBet price before staking.
            </p>
          </div>

          {/* Right: Clearly Labeled Alert Sign-Up Card (Fixes Fan11's "unclear top-right form" critique) */}
          <div className="lg:col-span-5">
            <div className="bg-white border border-[#CBD5E1] rounded-xl p-6 sm:p-7 space-y-5">
              <div className="space-y-1.5">
                <h2 className="text-xl font-bold text-[#0F172A] tracking-tight">
                  Join Daily Match Alerts
                </h2>
                <p className="text-sm text-[#475569] leading-relaxed">
                  Save your email preference on this device for daily Top 20 bankers and odds-value reminders before kickoff.
                </p>
              </div>

              {savedSub ? (
                <div className="bg-[#EEF4FF] border border-[#BFDBFE] rounded-lg p-4 space-y-3">
                  <div className="flex items-start gap-2.5 text-sm text-[#0F172A]">
                    <Check className="w-5 h-5 text-[#1D63FF] shrink-0 mt-0.5" />
                    <div className="space-y-1 min-w-0">
                      <div className="font-bold">Alert preference saved</div>
                      <div className="text-[#334155] break-all">{savedSub.email}</div>
                      <div className="text-xs text-[#475569]">Feed: {savedSub.preference}</div>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    <button
                      type="button"
                      onClick={() => openView('daily-top15')}
                      className="px-4 py-2 text-sm font-semibold text-white bg-[#1D63FF] hover:bg-[#154ED6] rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                    >
                      View Today&apos;s Picks
                    </button>
                    <button
                      type="button"
                      onClick={clearSubscription}
                      className="text-sm font-medium text-[#475569] hover:text-[#0F172A] underline underline-offset-4 cursor-pointer"
                    >
                      Change email
                    </button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleHeroSubmit} className="space-y-4" noValidate>
                  <div className="space-y-1.5">
                    <label htmlFor="hero-alert-email" className="block text-sm font-semibold text-[#0F172A]">
                      Email address
                    </label>
                    <input
                      id="hero-alert-email"
                      type="email"
                      value={heroEmail}
                      onChange={(e) => {
                        setHeroEmail(e.target.value);
                        if (heroError) setHeroError('');
                      }}
                      placeholder="you@example.com"
                      autoComplete="email"
                      className="w-full min-h-[44px] px-3.5 py-2.5 text-base bg-white text-[#0F172A] border border-[#CBD5E1] rounded-lg placeholder:text-[#94A3B8] focus:outline-none focus:border-[#1D63FF] focus:ring-2 focus:ring-[#1D63FF]/20"
                    />
                    {heroError && (
                      <p className="text-xs font-medium text-[#B91C1C]" role="alert">{heroError}</p>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="hero-alert-pref" className="block text-sm font-semibold text-[#0F172A]">
                      Alert focus
                    </label>
                    <select
                      id="hero-alert-pref"
                      value={heroPref}
                      onChange={(e) => setHeroPref(e.target.value)}
                      className="w-full min-h-[44px] px-3.5 py-2.5 text-base bg-white text-[#0F172A] border border-[#CBD5E1] rounded-lg focus:outline-none focus:border-[#1D63FF] focus:ring-2 focus:ring-[#1D63FF]/20"
                    >
                      <option value="Daily Top 20 (1.06+ Odds)" className="bg-white text-[#0F172A]">
                        Daily Top 20 (1.06+ Odds)
                      </option>
                      <option value="Beast Board (+EV Signals)" className="bg-white text-[#0F172A]">
                        Beast Board (+EV Signals)
                      </option>
                      <option value="Weekend Major Leagues" className="bg-white text-[#0F172A]">
                        Weekend Major Leagues
                      </option>
                    </select>
                  </div>

                  <button
                    type="submit"
                    className="w-full min-h-[46px] px-5 py-3 text-base font-bold text-white bg-[#1D63FF] hover:bg-[#154ED6] rounded-lg transition-colors cursor-pointer"
                  >
                    Subscribe to Daily Alerts
                  </button>

                  <p className="text-xs text-[#64748B] leading-relaxed">
                    By clicking Subscribe, I authorize HyenaX to store my match-alert preference in this browser. No spam, no third-party sharing.
                  </p>
                </form>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* ─── SECTION 2: TRUST / LIVE STATS STRIP (Solid Bright Blue Colour-Block) ─── */}
      <section className="bg-[#1D63FF] text-white py-10 sm:py-12">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-white/20 pb-4">
            <div className="text-lg sm:text-xl font-bold tracking-tight">
              Verified Data · Transparent Results · Built-In Risk Discipline
            </div>
            <div className="text-sm text-white/90">
              Minimum 85.0% probability gate on every published pick
            </div>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-6">
            <div className="space-y-1">
              <div className="font-mono tabular-nums text-3xl sm:text-4xl font-bold">
                {stats.totalFixtures > 0 ? stats.totalFixtures.toLocaleString() : '-'}
              </div>
              <div className="text-sm text-white/85">
                Fixtures tracked across {stats.activeLeagues || 105} active leagues
              </div>
            </div>

            <div className="space-y-1">
              <div className="font-mono tabular-nums text-3xl sm:text-4xl font-bold">
                {stats.winRatePct !== null ? `${stats.winRatePct}%` : '-'}
              </div>
              <div className="text-sm text-white/85">
                Actual win rate ({stats.won}W · {stats.lost}L · {stats.voided}V)
              </div>
            </div>

            <div className="space-y-1">
              <div className="font-mono tabular-nums text-3xl sm:text-4xl font-bold">
                {stats.payableUpcoming > 0 ? stats.payableUpcoming.toLocaleString() : stats.topActive}
              </div>
              <div className="text-sm text-white/85">
                Upcoming matches with real club stats &amp; 1.06+ odds
              </div>
            </div>

            <div className="space-y-1">
              <div className="font-mono tabular-nums text-3xl sm:text-4xl font-bold">1.06+</div>
              <div className="text-sm text-white/85">
                Default minimum odds floor to block low-pay traps
              </div>
            </div>
          </div>

          <p className="text-xs text-white/80 leading-relaxed max-w-[78ch]">
            Responsible Analytics Notice: HyenaX provides statistical match research and probability modeling only - it does not accept wagers or guarantee returns. Always confirm live odds with a licensed South African bookmaker and stake only what you can afford to lose (18+).
          </p>
        </div>
      </section>

      {/* ─── SECTION 3: HOW IT WORKS (Warm Beige Colour-Block + 3 Bright Blue Content Boxes) ─── */}
      <section id="how-it-works" className="bg-[#F2EDE4] py-16 sm:py-20">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          <div className="max-w-2xl space-y-2.5">
            <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-[#0F172A]">
              How to Start Making Smarter Picks?
            </h2>
            <p className="text-base sm:text-lg text-[#334155]">
              Get set up in just three easy steps.
            </p>
          </div>

          {/* Three bright blue boxes in a row (signature Fan11 grouped format) */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <button
              type="button"
              onClick={() => openView('fixtures')}
              className="text-left bg-[#1D63FF] hover:bg-[#154ED6] text-white rounded-xl p-7 flex flex-col justify-between gap-6 transition-colors cursor-pointer"
            >
              <div className="space-y-5">
                <div className="w-12 h-12 rounded-lg bg-white/15 flex items-center justify-center">
                  <Target className="w-6 h-6 text-white" aria-hidden="true" />
                </div>
                <div className="space-y-2">
                  <h3 className="text-xl font-bold tracking-tight">01. Select A Match</h3>
                  <p className="text-sm sm:text-[15px] text-white/90 leading-relaxed">
                    Choose from upcoming fixtures across 213 supported leagues, with club-specific stats separated from limited-data tables.
                  </p>
                </div>
              </div>
              <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-white">
                Open Fixtures <ArrowRight className="w-4 h-4" />
              </span>
            </button>

            <button
              type="button"
              onClick={() => openView('daily-top15')}
              className="text-left bg-[#1D63FF] hover:bg-[#154ED6] text-white rounded-xl p-7 flex flex-col justify-between gap-6 transition-colors cursor-pointer"
            >
              <div className="space-y-5">
                <div className="w-12 h-12 rounded-lg bg-white/15 flex items-center justify-center">
                  <Magnet className="w-6 h-6 text-white" aria-hidden="true" />
                </div>
                <div className="space-y-2">
                  <h3 className="text-xl font-bold tracking-tight">02. Review Verified Picks</h3>
                  <p className="text-sm sm:text-[15px] text-white/90 leading-relaxed">
                    Inspect high-probability selections passing 36 models, 6 verification checks, and our minimum 1.06 estimated odds floor.
                  </p>
                </div>
              </div>
              <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-white">
                Open Daily Top 20 <ArrowRight className="w-4 h-4" />
              </span>
            </button>

            <button
              type="button"
              onClick={() => openView('betslip')}
              className="text-left bg-[#1D63FF] hover:bg-[#154ED6] text-white rounded-xl p-7 flex flex-col justify-between gap-6 transition-colors cursor-pointer"
            >
              <div className="space-y-5">
                <div className="w-12 h-12 rounded-lg bg-white/15 flex items-center justify-center">
                  <LifeBuoy className="w-6 h-6 text-white" aria-hidden="true" />
                </div>
                <div className="space-y-2">
                  <h3 className="text-xl font-bold tracking-tight">03. Check Real Odds &amp; Stake</h3>
                  <p className="text-sm sm:text-[15px] text-white/90 leading-relaxed">
                    Compare against your real Hollywoodbets, Betway, or EasyBet slip, remove weak legs, and size safely with Bankroll Shield.
                  </p>
                </div>
              </div>
              <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-white">
                Open Slip X-Ray <ArrowRight className="w-4 h-4" />
              </span>
            </button>
          </div>
        </div>
      </section>

      {/* ─── SECTION 4: EASY ODDS CHECKS & BANKROLL PROTECTION (Crisp White Two-Column Block) ─── */}
      <section id="odds-and-bankroll" className="bg-white py-16 sm:py-20">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
          {/* Left: Clear Explanation + Direct Action */}
          <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
            <div className="text-sm font-semibold text-[#1D63FF]">
              Value Verification · Capital Preservation
            </div>
            <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-[#0F172A] leading-tight">
              Easy Odds Checks &amp; Bankroll Protection
            </h2>
            <p className="text-base text-[#334155] leading-relaxed">
              Check whether your betting app actually pays fairly before you place a ticket. HyenaX compares every calibrated probability against your live Hollywoodbets, Betway, or EasyBet price - flagging low-payout traps instantly and sizing active stakes with Quarter-Kelly discipline.
            </p>

            <div className="space-y-3 pt-1">
              <div className="flex items-start gap-3 text-sm sm:text-[15px] text-[#0F172A]">
                <ShieldCheck className="w-5 h-5 text-[#1D63FF] shrink-0 mt-0.5" aria-hidden="true" />
                <span><strong>Automatic 50% Drawdown Shield</strong> reduces recommended stake size after 3 consecutive losses.</span>
              </div>
              <div className="flex items-start gap-3 text-sm sm:text-[15px] text-[#0F172A]">
                <SlidersHorizontal className="w-5 h-5 text-[#1D63FF] shrink-0 mt-0.5" aria-hidden="true" />
                <span><strong>Live Sportsbook Odds Check</strong> inside Match Drawer and Acca Studio reveals true expected value instantly.</span>
              </div>
              <div className="flex items-start gap-3 text-sm sm:text-[15px] text-[#0F172A]">
                <BarChart3 className="w-5 h-5 text-[#1D63FF] shrink-0 mt-0.5" aria-hidden="true" />
                <span><strong>Zero Simulated ROI</strong> - the track record reflects real finished match settlements only.</span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => openView('bankroll')}
                className="px-6 py-3 min-h-[44px] text-sm font-bold text-white bg-[#1D63FF] hover:bg-[#154ED6] rounded-lg transition-colors cursor-pointer whitespace-nowrap"
              >
                Open Bankroll Shield
              </button>
              <button
                type="button"
                onClick={() => openView('beastboard')}
                className="px-5 py-3 min-h-[44px] text-sm font-semibold text-[#0F172A] bg-[#F5F7FA] hover:bg-[#F2EDE4] border border-[#CBD5E1] rounded-lg transition-colors cursor-pointer whitespace-nowrap"
              >
                View Beast Board
              </button>
            </div>
          </div>

          {/* Right: Solid Warm Beige Live Summary Panel */}
          <div className="lg:col-span-6">
            <div className="h-full bg-[#F2EDE4] border border-[#E2D9C8] rounded-xl p-6 sm:p-8 flex flex-col justify-between gap-6">
              <div className="space-y-1">
                <div className="text-sm font-semibold text-[#475569]">Live Dataset Snapshot</div>
                <h3 className="text-2xl font-bold text-[#0F172A] tracking-tight">
                  Current Slate Quality Check
                </h3>
              </div>

              <div className="divide-y divide-[#D6CCBA]">
                <div className="py-3.5 flex items-center justify-between gap-4">
                  <span className="text-sm sm:text-[15px] text-[#334155]">Active Daily Top 20 Bankers</span>
                  <span className="font-mono tabular-nums font-bold text-lg text-[#0F172A]">
                    {stats.topActive}
                  </span>
                </div>
                <div className="py-3.5 flex items-center justify-between gap-4">
                  <span className="text-sm sm:text-[15px] text-[#334155]">Upcoming club-stats matches (1.06+)</span>
                  <span className="font-mono tabular-nums font-bold text-lg text-[#1D63FF]">
                    {stats.payableUpcoming}
                  </span>
                </div>
                <div className="py-3.5 flex items-center justify-between gap-4">
                  <span className="text-sm sm:text-[15px] text-[#334155]">Limited-stats matches filtered out</span>
                  <span className="font-mono tabular-nums font-bold text-lg text-[#475569]">
                    {stats.flatUpcoming}
                  </span>
                </div>
                <div className="py-3.5 flex items-center justify-between gap-4">
                  <span className="text-sm sm:text-[15px] text-[#334155]">Finished matches tracked</span>
                  <span className="font-mono tabular-nums font-bold text-lg text-[#0F172A]">
                    {stats.finishedCount}
                  </span>
                </div>
                <div className="py-3.5 flex items-center justify-between gap-4">
                  <span className="text-sm sm:text-[15px] text-[#334155]">Decided results (W · L · V)</span>
                  <span className="font-mono tabular-nums font-bold text-lg text-[#0F172A]">
                    {stats.won} · {stats.lost} · {stats.voided}
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <span className="text-xs text-[#475569]">
                  Model odds: SA margin adjusted · Live odds override available
                </span>
                <button
                  type="button"
                  onClick={() => openView('performance')}
                  className="text-sm font-bold text-[#1D63FF] hover:underline underline-offset-4 cursor-pointer whitespace-nowrap"
                >
                  Inspect full ledger &rarr;
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ─── SECTION 5: CENTERED SIGN-UP CALLOUT (Light Blue-Grey Colour-Block, Echoing Fan11's 2nd Form) ─── */}
      <section className="bg-[#EBF2FF] border-y border-[#CFE0FF] py-16 sm:py-20">
        <div className="max-w-[720px] mx-auto px-4 sm:px-6 text-center space-y-6">
          <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-[#0F172A]">
            Stay Ready for Today&apos;s Verified Picks
          </h2>
          <p className="text-base text-[#334155] leading-relaxed max-w-[54ch] mx-auto">
            Register your email locally for daily Top 20 match briefings, or open the Accumulator Studio to test your own slip against real survival probability math.
          </p>

          {savedSub ? (
            <div className="inline-flex flex-wrap items-center justify-center gap-3 bg-white border border-[#BFDBFE] rounded-xl px-5 py-3.5 text-sm text-[#0F172A]">
              <Check className="w-4 h-4 text-[#1D63FF]" />
              <span>Subscribed locally as <strong>{savedSub.email}</strong></span>
              <button
                type="button"
                onClick={() => openView('accumulator')}
                className="ml-1 font-bold text-[#1D63FF] hover:underline underline-offset-4 cursor-pointer"
              >
                Open Acca Studio
              </button>
            </div>
          ) : (
            <form onSubmit={handleCtaSubmit} className="max-w-[520px] mx-auto space-y-2.5" noValidate>
              <div className="flex flex-col sm:flex-row gap-2.5">
                <label htmlFor="cta-alert-email" className="sr-only">Email address</label>
                <input
                  id="cta-alert-email"
                  type="email"
                  value={ctaEmail}
                  onChange={(e) => {
                    setCtaEmail(e.target.value);
                    if (ctaError) setCtaError('');
                  }}
                  placeholder="Enter your email address"
                  autoComplete="email"
                  className="flex-1 min-h-[46px] px-4 py-2.5 text-base bg-white text-[#0F172A] border border-[#BFDBFE] rounded-lg placeholder:text-[#64748B] focus:outline-none focus:border-[#1D63FF] focus:ring-2 focus:ring-[#1D63FF]/20"
                />
                <button
                  type="submit"
                  className="min-h-[46px] px-6 py-2.5 text-base font-bold text-white bg-[#1D63FF] hover:bg-[#154ED6] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Join Alerts
                </button>
              </div>
              {ctaError && (
                <p className="text-xs font-medium text-[#B91C1C]" role="alert">{ctaError}</p>
              )}
            </form>
          )}
        </div>
      </section>

      {/* ─── SECTION 6: FAQ ACCORDION (Crisp White Colour-Block, 6 Questions) ─── */}
      <section id="faq" className="bg-white py-16 sm:py-20">
        <div className="max-w-[860px] mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          <div className="text-center space-y-2.5">
            <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-[#0F172A]">
              Got A Query? We&apos;re Here To Answer!
            </h2>
            <p className="text-base text-[#475569]">
              If you don&apos;t see your question here,{' '}
              <button
                type="button"
                onClick={() => setAiChatOpen(true)}
                className="font-semibold text-[#1D63FF] hover:underline underline-offset-4 cursor-pointer"
              >
                ask the HyenaX AI Oracle
              </button>
              .
            </p>
          </div>

          <div className="border-t border-[#CBD5E1] divide-y divide-[#CBD5E1]">
            {FAQ_ITEMS.map((item) => {
              const isOpen = openFaqId === item.id;
              return (
                <div key={item.id} className={isOpen ? 'bg-[#F2EDE4]/60' : 'bg-white'}>
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaqId(isOpen ? '' : item.id)}
                    className="w-full py-5 px-4 sm:px-5 flex items-center justify-between gap-4 text-left cursor-pointer hover:bg-[#F5F7FA] transition-colors"
                  >
                    <span className="text-base sm:text-lg font-bold text-[#0F172A]">
                      {item.question}
                    </span>
                    <ChevronDown
                      className={`w-5 h-5 text-[#1D63FF] shrink-0 transition-transform duration-150 ${isOpen ? 'rotate-180' : ''}`}
                      aria-hidden="true"
                    />
                  </button>
                  {isOpen && (
                    <div className="px-4 sm:px-5 pb-5 space-y-3 text-base text-[#334155] leading-relaxed">
                      <p>{item.answer}</p>
                      {item.bullets && (
                        <ul className="list-disc pl-5 space-y-1.5 text-[15px]">
                          {item.bullets.map((line) => (
                            <li key={line}>{line}</li>
                          ))}
                        </ul>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ─── SECTION 7: QUIET FOOTER (Deep Charcoal Grounding Block) ─── */}
      <footer className="bg-[#0F172A] text-white py-12">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-start">
            <div className="md:col-span-5 space-y-2">
              <div className="text-xl font-bold tracking-tight">
                Hyena<span className="text-[#60A5FA]">X</span>
              </div>
              <p className="text-sm text-[#CBD5E1] leading-relaxed max-w-sm">
                The Ndlela Millionaires GoldPack - football prediction intelligence across 213 supported global leagues in South African Standard Time (SAST).
              </p>
            </div>

            <div className="md:col-span-4 space-y-2.5">
              <div className="text-sm font-bold text-white">Quick Launch</div>
              <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm text-[#CBD5E1]">
                <button type="button" onClick={() => openView('daily-top15')} className="text-left hover:text-white cursor-pointer">Top 20 Bankers</button>
                <button type="button" onClick={() => openView('fixtures')} className="text-left hover:text-white cursor-pointer">Fixtures</button>
                <button type="button" onClick={() => openView('beastboard')} className="text-left hover:text-white cursor-pointer">Beast Board</button>
                <button type="button" onClick={() => openView('accumulator')} className="text-left hover:text-white cursor-pointer">Acca Studio</button>
                <button type="button" onClick={() => openView('bankroll')} className="text-left hover:text-white cursor-pointer">Bankroll Shield</button>
                <button type="button" onClick={() => openView('performance')} className="text-left hover:text-white cursor-pointer">Track Record</button>
              </div>
            </div>

            <div className="md:col-span-3 space-y-2.5">
              <div className="text-sm font-bold text-white">Support &amp; Tools</div>
              <div className="flex flex-col gap-2 text-sm text-[#CBD5E1]">
                <button type="button" onClick={() => openView('betslip')} className="text-left hover:text-white cursor-pointer">Bet Slip X-Ray</button>
                <button type="button" onClick={() => openView('validation')} className="text-left hover:text-white cursor-pointer">Validation Suite</button>
                <button type="button" onClick={() => setAiChatOpen(true)} className="text-left hover:text-white cursor-pointer">Ask AI Oracle</button>
              </div>
            </div>
          </div>

          <div className="border-t border-white/15 pt-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-[#94A3B8]">
            <span>&copy; {new Date().getFullYear()} HyenaX · Analytical research only, not a sportsbook.</span>
            <span>18+ Responsible Staking · High-probability picks &ge; 85.0%</span>
          </div>
        </div>
      </footer>
    </div>
  );
};
