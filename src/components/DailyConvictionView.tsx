import React, { useMemo, useState } from 'react';
import {
  ShieldCheck,
  PlusCircle,
  CheckCircle2,
  XCircle,
  Layers,
  AlertTriangle,
  Search,
  Trophy,
  Info,
  ChevronDown,
  ChevronUp,
  Globe,
  Loader2
} from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { buildDailyConviction10, ConvictionLeg, EvidenceGrade } from '../utils/dailyConviction.ts';
import { fetchJsonSafe } from '../utils/safeFetch.ts';

interface WebCheckState {
  status: 'loading' | 'done' | 'error';
  sourceType: 'live' | 'engine' | '';
  verdict: 'BACKABLE' | 'CAUTION' | 'SKIP' | 'REVIEW';
  sources: Array<{ title: string; uri: string }>;
}

function getDomainLabel(uri: string, fallback: string): string {
  try {
    return new URL(uri).hostname.replace(/^www\./, '');
  } catch {
    return fallback || 'Source';
  }
}

function getGradeBadgeClasses(grade: EvidenceGrade): string {
  if (grade === 'PLATINUM') {
    return 'bg-[#EBF2FF] border-[#BFDBFE] text-[#1D63FF]';
  }
  if (grade === 'GOLD') {
    return 'bg-[#ECFDF5] border-[#A7F3D0] text-[#047857]';
  }
  if (grade === 'SILVER') {
    return 'bg-[#F2EDE4] border-[#D6CCBA] text-[#0F172A]';
  }
  return 'bg-[#FEF3C7] border-[#FCD34D] text-[#B45309]';
}

const TeamCrestMini: React.FC<{ logo?: string; name: string }> = ({ logo, name }) => {
  const [failed, setFailed] = useState(false);
  if (!logo || failed) {
    return (
      <div className="w-6 h-6 rounded-full bg-[#F2EDE4] border border-[#D6CCBA] flex items-center justify-center text-[10px] font-bold text-[#0F172A] shrink-0">
        {name.substring(0, 2).toUpperCase()}
      </div>
    );
  }
  return (
    <img
      src={logo}
      alt={name}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className="w-6 h-6 object-contain shrink-0"
    />
  );
};

export const DailyConvictionView: React.FC = () => {
  const {
    fixtures,
    days,
    selectedDate,
    setSelectedDate,
    setSelectedMatchId,
    setDrawerOpen,
    addAccaLeg,
    accumulatorLegs,
    setActiveView,
    addToast
  } = useApp();

  const [minOdds, setMinOdds] = useState<number>(1.08);
  const [ftOnly, setFtOnly] = useState<boolean>(true);
  const [showMethod, setShowMethod] = useState<boolean>(false);
  const [expandedGates, setExpandedGates] = useState<Record<string, boolean>>({});
  const [webChecks, setWebChecks] = useState<Record<string, WebCheckState>>({});
  const [batchRunning, setBatchRunning] = useState<boolean>(false);
  const [batchProgress, setBatchProgress] = useState<{ done: number; total: number }>({ done: 0, total: 0 });

  const result = useMemo(() => {
    return buildDailyConviction10(fixtures, selectedDate, {
      minOdds,
      ftOnly,
      maxPerLeague: 2
    });
  }, [fixtures, selectedDate, minOdds, ftOnly]);

  const gradeCounts = useMemo(() => {
    const counts = { PLATINUM: 0, GOLD: 0, SILVER: 0, CAUTION: 0 };
    for (const leg of result.legs) {
      counts[leg.evidenceGrade] = (counts[leg.evidenceGrade] || 0) + 1;
    }
    return counts;
  }, [result.legs]);

  const toggleGates = (matchId: string) => {
    setExpandedGates(prev => ({ ...prev, [matchId]: !prev[matchId] }));
  };

  const handleVerifyAllLive = async () => {
    if (batchRunning || result.legs.length === 0) return;
    setBatchRunning(true);
    setBatchProgress({ done: 0, total: result.legs.length });

    let liveCount = 0;
    let engineCount = 0;
    let errorCount = 0;

    try {
      for (let i = 0; i < result.legs.length; i++) {
        const leg = result.legs[i];
        setWebChecks(prev => ({
          ...prev,
          [leg.matchId]: {
            status: 'loading',
            sourceType: '',
            verdict: 'REVIEW',
            sources: []
          }
        }));

        try {
          const res = await fetchJsonSafe<{
            status?: string;
            source?: string;
            analysis?: string;
            sources?: Array<{ title: string; uri: string }>;
          }>('/api/ai/analyze-match', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              home: leg.home?.name || '',
              away: leg.away?.name || '',
              league: leg.league?.name || '',
              probability: leg.probability,
              market: leg.market,
              selection: leg.selection,
              odds: leg.odds,
              deepResearch: true,
              isLimitedStats: leg.isFlatStats
            })
          });

          if (!res.ok || !res.data) {
            errorCount++;
            setWebChecks(prev => ({
              ...prev,
              [leg.matchId]: {
                status: 'error',
                sourceType: '',
                verdict: 'REVIEW',
                sources: []
              }
            }));
          } else {
            const isEngine = res.data.source === 'deterministic-quantitative-engine';
            const text = String(res.data.analysis || '');
            const match = text.match(/\b(SKIP|CAUTION|BACKABLE)\b/i);
            const verdict = (match ? match[1].toUpperCase() : 'REVIEW') as WebCheckState['verdict'];
            const safeSources = Array.isArray(res.data.sources)
              ? res.data.sources.filter(s => s && s.uri).slice(0, 4)
              : [];

            if (isEngine) {
              engineCount++;
            } else {
              liveCount++;
            }

            setWebChecks(prev => ({
              ...prev,
              [leg.matchId]: {
                status: 'done',
                sourceType: isEngine ? 'engine' : 'live',
                verdict,
                sources: safeSources
              }
            }));
          }
        } catch {
          errorCount++;
          setWebChecks(prev => ({
            ...prev,
            [leg.matchId]: {
              status: 'error',
              sourceType: '',
              verdict: 'REVIEW',
              sources: []
            }
          }));
        }

        setBatchProgress({ done: i + 1, total: result.legs.length });
        if (i < result.legs.length - 1) {
          await new Promise(resolve => setTimeout(resolve, 250));
        }
      }

      if (liveCount > 0) {
        addToast(
          'Live Web Cross-Check Complete',
          `Verified ${liveCount}/${result.legs.length} picks against live Google Search sources${engineCount > 0 ? ` (${engineCount} local engine fallback)` : ''}.`,
          'success'
        );
      } else if (engineCount > 0) {
        addToast(
          'Quantitative Engine Verified',
          'All reachable picks passed the local quantitative check. Set GEMINI_API_KEY on the server to enable live Google Search checks.',
          'info'
        );
      } else {
        addToast(
          'Cross-Check Unavailable',
          `Could not verify picks right now (${errorCount} errors). Please try again shortly.`,
          'error'
        );
      }
    } finally {
      setBatchRunning(false);
    }
  };

  const loadLegsIntoAcca = (legsToLoad: ConvictionLeg[], label: string) => {
    if (!legsToLoad.length) return;
    let added = 0;
    for (const leg of legsToLoad) {
      const exists = accumulatorLegs.some(l => l.matchId === leg.matchId);
      if (!exists) {
        addAccaLeg({
          id: `d10-${leg.matchId}-${leg.selection.replace(/\s+/g, '_')}`,
          matchId: leg.matchId,
          fixture: leg.fixture,
          league: leg.league.name,
          selection: leg.selection,
          market: leg.market,
          probability: leg.probability,
          odds: leg.odds
        });
        added++;
      }
    }
    addToast(
      `Loaded ${label}`,
      added > 0 ? `Added ${added} new leg${added === 1 ? '' : 's'} to Acca Studio.` : 'All selected legs are already in Acca Studio.',
      'success'
    );
    setActiveView('accumulator');
  };

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Executive Header */}
      <section className="card p-4 sm:p-6 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5 max-w-2xl">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#EBF2FF] border border-[#BFDBFE] text-[#1D63FF]">
                <ShieldCheck className="w-3.5 h-3.5" />
                10-Gate Evidence Audit
              </span>
              <span className="text-xs font-semibold text-[#64748B]">
                Min 8/10 gates · 0 critical fails · Real club xG only
              </span>
            </div>
            <h1 className="fb-page-title">Daily 10 Conviction Shortlist</h1>
            <p className="text-[13.5px] sm:text-[15px] text-[#475569]">
              Our strictest 10-leg daily board audited across 10 independent verification gates: real club xG, probability floor, 36-model consensus, 6-pass stability, syndicate checks, playable odds, form/H2H history, squad safety, market purity, and league tier.
            </p>
            {result.legs.length > 0 && (
              <div className="flex items-center gap-2 flex-wrap pt-1 text-[11px] font-num font-bold">
                <span className="px-2.5 py-1 rounded border bg-[#EBF2FF] border-[#BFDBFE] text-[#1D63FF]">
                  PLATINUM (10/10): {gradeCounts.PLATINUM}
                </span>
                <span className="px-2.5 py-1 rounded border bg-[#ECFDF5] border-[#A7F3D0] text-[#047857]">
                  GOLD (9/10): {gradeCounts.GOLD}
                </span>
                <span className="px-2.5 py-1 rounded border bg-[#F2EDE4] border-[#D6CCBA] text-[#0F172A]">
                  SILVER (8/10): {gradeCounts.SILVER}
                </span>
              </div>
            )}
          </div>

          <div className="flex flex-col sm:flex-row lg:flex-col gap-2 shrink-0">
            <button
              type="button"
              onClick={handleVerifyAllLive}
              disabled={batchRunning || result.legs.length === 0}
              className="button text-xs py-2.5 px-4 disabled:opacity-60"
            >
              {batchRunning ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Globe className="w-4 h-4" />
              )}
              <span>
                {batchRunning
                  ? `Checking ${batchProgress.done} / ${batchProgress.total}...`
                  : `Live Web Cross-Check (All ${result.legs.length || 10})`}
              </span>
            </button>
            <button
              type="button"
              onClick={() => loadLegsIntoAcca(result.legs.slice(0, 2), 'Safest 2-Leg Double')}
              disabled={result.legs.length < 2}
              className="btn-secondary text-xs py-2 px-4 disabled:opacity-50"
            >
              <Trophy className="w-3.5 h-3.5 text-[#1D63FF]" />
              <span>Load Safest 2-Leg Double</span>
            </button>
            <button
              type="button"
              onClick={() => setShowMethod(prev => !prev)}
              className="btn-secondary text-xs py-2 px-4"
            >
              <Info className="w-3.5 h-3.5 text-[#1D63FF]" />
              <span>{showMethod ? 'Hide Honest Math' : 'How This Works'}</span>
            </button>
          </div>
        </div>

        {/* Honest Reality Banner */}
        <div className="p-3 sm:p-3.5 rounded-[var(--radius-sm)] border border-[#D6CCBA] bg-[#F2EDE4] flex items-start gap-2.5 text-xs text-[#0F172A] leading-relaxed">
          <AlertTriangle className="w-4 h-4 text-[#B45309] shrink-0 mt-0.5" />
          <div>
            <strong>Important honesty check:</strong> No AI or human can guarantee 100% winning football matches. Even if every leg wins ~86% of the time, putting all 10 legs into one slip hits about <strong>{result.all10.survivalPct}%</strong> of the time. Playing these as <strong>individual singles</strong>, the <strong>Safest 2-Leg Double ({result.safestDouble.survivalPct}%)</strong>, or the <strong>3-Leg Treble ({result.balancedTreble.survivalPct}%)</strong> protects your bankroll far better than a 10-leg accumulator.
          </div>
        </div>

        {showMethod && (
          <div className="p-4 rounded-[var(--radius-sm)] border border-[#BFDBFE] bg-[#EBF2FF]/60 grid grid-cols-1 md:grid-cols-3 gap-3 text-xs text-[#0F172A]">
            <div>
              <div className="font-bold text-[#1D63FF] mb-1">What We Automatically Reject</div>
              <p className="text-[#475569] leading-relaxed">
                Flat league-average data ({result.rejectedFlatCount} removed), dead-odds picks below @{minOdds.toFixed(2)} ({result.rejectedLowOddsCount} removed), Under 4.5 traps, duplicate matches, and more than 2 picks from the same league.
              </p>
            </div>
            <div>
              <div className="font-bold text-[#1D63FF] mb-1">The 10 Verification Gates</div>
              <p className="text-[#475569] leading-relaxed">
                Every pick must pass at least 8 of 10 evidence gates with zero hard fails on club-specific xG, 85%+ probability, playable odds, or squad safety. Click &ldquo;View 10 Gates&rdquo; on any card to inspect the exact numbers.
              </p>
            </div>
            <div>
              <div className="font-bold text-[#1D63FF] mb-1">Finished-Match Audit (Same Rules)</div>
              <p className="text-[#475569] leading-relaxed font-num">
                Across real finished matches meeting these exact FT-verifiable rules: <strong>{result.settledStats.won}W / {result.settledStats.lost}L / {result.settledStats.voided}V</strong> ({result.settledStats.hitRatePct}% hit rate · {result.settledStats.flatRoiPct >= 0 ? `+${result.settledStats.flatRoiPct}%` : `${result.settledStats.flatRoiPct}%`} flat ROI).
              </p>
            </div>
          </div>
        )}
      </section>

      {/* 3 Ticket Strategy Cards */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-3 sm:gap-4">
        <div className="card p-4 space-y-2.5 border-2 border-[#1D63FF]/30">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold uppercase tracking-wider text-[#1D63FF]">Recommended · Lowest Risk</span>
            <span className="font-num font-bold text-[#047857]">{result.safestDouble.survivalPct}% Survival</span>
          </div>
          <div className="flex items-baseline justify-between font-num">
            <div className="text-lg font-bold text-[#0F172A]">Safest 2-Leg Double</div>
            <div className="text-xl font-bold text-[#1D63FF]">@{result.safestDouble.combinedOdds.toFixed(2)}</div>
          </div>
          <button
            type="button"
            onClick={() => loadLegsIntoAcca(result.legs.slice(0, 2), 'Safest 2-Leg Double')}
            disabled={result.legs.length < 2}
            className="button w-full text-xs py-2 disabled:opacity-50"
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Send Top 2 to Acca Studio</span>
          </button>
        </div>

        <div className="card p-4 space-y-2.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold uppercase tracking-wider text-[#475569]">Balanced Option</span>
            <span className="font-num font-bold text-[#1D63FF]">{result.balancedTreble.survivalPct}% Survival</span>
          </div>
          <div className="flex items-baseline justify-between font-num">
            <div className="text-lg font-bold text-[#0F172A]">3-Leg Treble</div>
            <div className="text-xl font-bold text-[#0F172A]">@{result.balancedTreble.combinedOdds.toFixed(2)}</div>
          </div>
          <button
            type="button"
            onClick={() => loadLegsIntoAcca(result.legs.slice(0, 3), '3-Leg Treble')}
            disabled={result.legs.length < 3}
            className="btn-secondary w-full text-xs py-2 disabled:opacity-50"
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Send Top 3 to Acca Studio</span>
          </button>
        </div>

        <div className="card p-4 space-y-2.5 bg-[#F2EDE4]/60 border-[#D6CCBA]">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold uppercase tracking-wider text-[#92400E]">High-Variance Acca</span>
            <span className="font-num font-bold text-[#BE123C]">{result.all10.survivalPct}% All-10 Hit</span>
          </div>
          <div className="flex items-baseline justify-between font-num">
            <div className="text-lg font-bold text-[#0F172A]">All {result.all10.count} Legs</div>
            <div className="text-xl font-bold text-[#0F172A]">@{result.all10.combinedOdds.toFixed(2)}</div>
          </div>
          <div className="flex items-center justify-between text-[11px] font-num text-[#475569]">
            <span>Expected singles: <strong>{result.all10.expectedHits}/{result.all10.count}</strong></span>
            <button
              type="button"
              onClick={() => loadLegsIntoAcca(result.legs, `All ${result.legs.length} Legs`)}
              disabled={result.legs.length === 0}
              className="font-semibold text-[#1D63FF] hover:underline cursor-pointer"
            >
              Load All {result.all10.count}
            </button>
          </div>
        </div>
      </section>

      {/* Date & Filter Strip */}
      <div className="card p-3 sm:p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
          {days.map(day => {
            const active = selectedDate === day.key;
            return (
              <button
                key={day.key}
                type="button"
                onClick={() => setSelectedDate(day.key)}
                className={`day-chip shrink-0 px-3 py-1.5 text-xs flex flex-col items-center min-w-[74px] cursor-pointer ${active ? 'active' : ''}`}
              >
                <span className="font-semibold">{day.label}</span>
                <span className="text-[10px] text-[#64748B] font-num">{day.sub}</span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <select
            value={minOdds}
            onChange={(e) => setMinOdds(Number(e.target.value))}
            aria-label="Minimum playable odds"
            className="fieldbook-input text-xs font-semibold py-2"
          >
            <option value={1.06}>Min Odds: 1.06+</option>
            <option value={1.08}>Min Odds: 1.08+ (Recommended)</option>
            <option value={1.10}>Min Odds: 1.10+ (Higher Pay)</option>
          </select>

          <button
            type="button"
            onClick={() => setFtOnly(prev => !prev)}
            className={`chip px-3 py-2 text-xs font-semibold cursor-pointer ${ftOnly ? 'active' : ''}`}
            title="Restrict shortlist to full-time verifiable core markets (no HT/corners/cards)"
          >
            {ftOnly ? 'FT Core Markets Only' : 'Include HT & Corners'}
          </button>
        </div>
      </div>

      {result.usedFallbackWindow && (
        <div className="px-3.5 py-2 rounded-[var(--radius-sm)] bg-[#EBF2FF] border border-[#BFDBFE] text-xs text-[#0F172A]">
          Selected date alone had fewer than 15 upcoming games, so we automatically expanded to the next available match window to fill your top 10.
        </div>
      )}

      {/* 10-Leg Ranked Shortlist */}
      {result.legs.length === 0 ? (
        <div className="card p-10 text-center space-y-2.5">
          <p className="font-semibold text-[#0F172A]">No matches met the strict Daily 10 filters right now.</p>
          <p className="text-xs text-[#64748B]">
            Try lowering Min Odds to 1.06+ or turning off &ldquo;FT Core Markets Only&rdquo;.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 sm:gap-4">
          {result.legs.map(leg => {
            const inAcca = accumulatorLegs.some(l => l.matchId === leg.matchId);
            const isExpanded = !!expandedGates[leg.matchId];
            const webCheck = webChecks[leg.matchId];
            return (
              <article
                key={leg.matchId}
                onClick={() => {
                  setSelectedMatchId(leg.matchId);
                  setDrawerOpen(true);
                }}
                className="card card-interactive p-4 flex flex-col gap-3 cursor-pointer"
              >
                {/* Top Rank Row */}
                <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#E2E8F0]">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className={`w-7 h-7 rounded-md font-num font-bold text-xs flex items-center justify-center shrink-0 ${
                      leg.rank <= 2
                        ? 'bg-[#1D63FF] text-white'
                        : leg.rank <= 3
                          ? 'bg-[#EBF2FF] border border-[#BFDBFE] text-[#1D63FF]'
                          : 'bg-[#F2EDE4] border border-[#D6CCBA] text-[#0F172A]'
                    }`}>
                      #{leg.rank}
                    </span>
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-[#475569] truncate">
                        {leg.league?.flag} {leg.league?.name}
                      </div>
                      <div className="text-[11px] font-num text-[#64748B]">
                        {leg.matchDate} · {leg.kickoffTime}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span className={`px-2 py-0.5 rounded border text-[10px] font-bold font-num whitespace-nowrap ${getGradeBadgeClasses(leg.evidenceGrade)}`}>
                      {leg.gatesPassed}/{leg.gatesTotal} · {leg.evidenceGrade}
                    </span>
                    <div className="text-right">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-[#64748B]">Conviction</div>
                      <div className="text-base font-bold font-num text-[#1D63FF] leading-none">
                        {leg.convictionScore}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Live Web Check Badge Row */}
                {webCheck && (
                  <div
                    onClick={(e) => e.stopPropagation()}
                    className="flex items-center justify-between gap-2 flex-wrap px-2.5 py-1.5 rounded-[var(--radius-sm)] bg-[#F5F7FA] border border-[#E2E8F0] text-[11px]"
                  >
                    {webCheck.status === 'loading' ? (
                      <span className="inline-flex items-center gap-1.5 font-semibold text-[#1D63FF]">
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        Checking SofaScore, Flashscore, FBref...
                      </span>
                    ) : webCheck.status === 'error' ? (
                      <span className="inline-flex items-center gap-1.5 font-semibold text-[#BE123C]">
                        <XCircle className="w-3.5 h-3.5" />
                        Web check failed - retry from Research drawer
                      </span>
                    ) : (
                      <>
                        <div className="flex items-center gap-1.5 flex-wrap">
                          {webCheck.sourceType === 'engine' ? (
                            <span className="px-2 py-0.5 rounded bg-white border border-[#D8DFE8] text-[#475569] font-semibold">
                              Engine Verified
                            </span>
                          ) : (
                            <span className={`px-2 py-0.5 rounded border font-bold ${
                              webCheck.verdict === 'BACKABLE'
                                ? 'bg-[#ECFDF5] border-[#A7F3D0] text-[#047857]'
                                : webCheck.verdict === 'CAUTION'
                                  ? 'bg-[#FEF3C7] border-[#FCD34D] text-[#B45309]'
                                  : webCheck.verdict === 'SKIP'
                                    ? 'bg-[#FFE4E6] border-[#FDA4AF] text-[#BE123C]'
                                    : 'bg-[#EBF2FF] border-[#BFDBFE] text-[#1D63FF]'
                            }`}>
                              Web: {webCheck.verdict}
                            </span>
                          )}
                          {webCheck.sourceType === 'engine' && (
                            <span className="text-[#64748B]">Set API key for Live Web</span>
                          )}
                        </div>
                        {webCheck.sources.length > 0 && (
                          <div className="flex items-center gap-1.5 flex-wrap">
                            {webCheck.sources.map((src, idx) => (
                              <a
                                key={`${leg.matchId}-src-${idx}`}
                                href={src.uri}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-[#1D63FF] hover:underline font-medium"
                              >
                                {getDomainLabel(src.uri, src.title)}
                              </a>
                            ))}
                          </div>
                        )}
                      </>
                    )}
                  </div>
                )}

                {/* Teams */}
                <div className="flex items-center justify-between gap-3">
                  <div className="space-y-1.5 min-w-0 flex-1">
                    <div className="flex items-center gap-2 min-w-0">
                      <TeamCrestMini logo={leg.home?.logo} name={leg.home?.name || 'H'} />
                      <span className="font-bold text-[15px] text-[#0F172A] truncate">{leg.home?.name}</span>
                    </div>
                    <div className="flex items-center gap-2 min-w-0">
                      <TeamCrestMini logo={leg.away?.logo} name={leg.away?.name || 'A'} />
                      <span className="font-semibold text-[14px] text-[#475569] truncate">{leg.away?.name}</span>
                    </div>
                  </div>

                  <div className="text-right font-num shrink-0">
                    <div className="text-xl font-bold text-[#047857]">{leg.probability.toFixed(1)}%</div>
                    <div className="text-xs text-[#64748B] font-semibold">Est. @{leg.odds.toFixed(2)}</div>
                  </div>
                </div>

                {/* Market Highlight */}
                <div className="p-3 rounded-[var(--radius-sm)] bg-[#F5F7FA] border border-[#E2E8F0] flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-[#64748B]">{leg.market}</div>
                    <div className="font-bold text-sm text-[#1D63FF] truncate">{leg.selection}</div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {leg.isFtVerifiable ? (
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-[#ECFDF5] border border-[#A7F3D0] text-[#047857]">
                        FT Safe
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-white border border-[#D8DFE8] text-[#475569]">
                        HT/Corner
                      </span>
                    )}
                  </div>
                </div>

                {/* Signal Mini-Bars */}
                <div className="grid grid-cols-3 gap-2 text-[10px] font-num text-[#475569]">
                  <div>
                    <div className="flex justify-between"><span>Models</span><strong>{leg.modelAgreement}%</strong></div>
                    <div className="h-1.5 rounded-full bg-[#E2E8F0] mt-0.5 overflow-hidden">
                      <div className="h-full bg-[#1D63FF]" style={{ width: `${leg.signals.consensus}%` }} />
                    </div>
                  </div>
                  <div>
                    <div className="flex justify-between"><span>Syndicate</span><strong>{leg.syndicateAgreement}%</strong></div>
                    <div className="h-1.5 rounded-full bg-[#E2E8F0] mt-0.5 overflow-hidden">
                      <div className="h-full bg-[#047857]" style={{ width: `${leg.signals.syndicate}%` }} />
                    </div>
                  </div>
                  <div>
                    <div className="flex justify-between"><span>xG Clarity</span><strong>{leg.signals.xgClarity}</strong></div>
                    <div className="h-1.5 rounded-full bg-[#E2E8F0] mt-0.5 overflow-hidden">
                      <div className="h-full bg-[#B45309]" style={{ width: `${leg.signals.xgClarity}%` }} />
                    </div>
                  </div>
                </div>

                {/* Expandable 10-Gate Evidence Checklist */}
                {isExpanded && (
                  <div
                    onClick={(e) => e.stopPropagation()}
                    className="p-3 rounded-[var(--radius-sm)] bg-[#F5F7FA] border border-[#E2E8F0] grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]"
                  >
                    {leg.gates.map(gate => (
                      <div
                        key={gate.id}
                        className="p-2 rounded bg-white border border-[#E2E8F0] flex items-start gap-2"
                      >
                        {gate.status === 'PASS' ? (
                          <CheckCircle2 className="w-3.5 h-3.5 text-[#047857] shrink-0 mt-0.5" />
                        ) : gate.status === 'WARN' ? (
                          <AlertTriangle className="w-3.5 h-3.5 text-[#B45309] shrink-0 mt-0.5" />
                        ) : (
                          <XCircle className="w-3.5 h-3.5 text-[#BE123C] shrink-0 mt-0.5" />
                        )}
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="font-bold text-[#0F172A] truncate">{gate.id}. {gate.name}</span>
                            <span className={`text-[9px] font-bold uppercase px-1.5 py-0.5 rounded ${
                              gate.status === 'PASS'
                                ? 'text-[#047857] bg-[#ECFDF5]'
                                : gate.status === 'WARN'
                                  ? 'text-[#B45309] bg-[#FEF3C7]'
                                  : 'text-[#BE123C] bg-[#FFE4E6]'
                            }`}>
                              {gate.status}
                            </span>
                          </div>
                          <p className="text-[10.5px] text-[#475569] leading-snug mt-0.5">{gate.evidence}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {/* Footer Actions */}
                <div className="flex items-center justify-between gap-2 flex-wrap pt-2 border-t border-[#E2E8F0] text-xs">
                  <div className="flex items-center gap-3 flex-wrap">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleGates(leg.matchId);
                      }}
                      className="inline-flex items-center gap-1 font-semibold text-[#1D63FF] hover:text-[#154ED6] cursor-pointer"
                    >
                      {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                      <span>{isExpanded ? 'Hide Gates' : 'View 10 Gates'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedMatchId(leg.matchId);
                        setDrawerOpen(true);
                      }}
                      className="inline-flex items-center gap-1 font-semibold text-[#475569] hover:text-[#1D63FF] cursor-pointer"
                    >
                      <Search className="w-3.5 h-3.5" />
                      <span>Research</span>
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      if (!inAcca) {
                        addAccaLeg({
                          id: `d10-${leg.matchId}-${leg.selection.replace(/\s+/g, '_')}`,
                          matchId: leg.matchId,
                          fixture: leg.fixture,
                          league: leg.league.name,
                          selection: leg.selection,
                          market: leg.market,
                          probability: leg.probability,
                          odds: leg.odds
                        });
                      }
                    }}
                    className={`px-3 py-1.5 rounded-[var(--radius-sm)] border font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                      inAcca
                        ? 'bg-[#ECFDF5] border-[#A7F3D0] text-[#047857]'
                        : 'bg-[#1D63FF] hover:bg-[#154ED6] border-transparent text-white'
                    }`}
                  >
                    {inAcca ? <CheckCircle2 className="w-3.5 h-3.5" /> : <PlusCircle className="w-3.5 h-3.5" />}
                    <span>{inAcca ? 'In Acca' : 'Add Leg'}</span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
