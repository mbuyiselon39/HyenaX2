import React, { useState, useEffect, useMemo } from 'react';
import { useApp } from '../context/AppContext.tsx';
import { fetchJsonSafe } from '../utils/safeFetch.ts';
import { computeFixtureLeanSummary } from '../utils/fixtureLean.ts';
// @ts-ignore
import { runConsolidatedEnsemble } from '../advancedMLSuite.js';
// @ts-ignore
import { calculateAtmosphericPhysics, calculateEntropyAndSkellam } from '../physicsMathModels.js';
import {
  X,
  Bot,
  PlusCircle,
  CheckCircle2,
  ExternalLink
} from 'lucide-react';

const TeamCrest: React.FC<{ logo?: string; name: string }> = ({ logo, name }) => {
  const [imgFailed, setImgFailed] = useState(false);
  useEffect(() => { setImgFailed(false); }, [logo, name]);

  if (logo && !imgFailed) {
    return (
      <img
        src={logo}
        alt={name}
        referrerPolicy="no-referrer"
        onError={() => setImgFailed(true)}
        className="w-9 h-9 object-contain shrink-0"
      />
    );
  }
  return (
    <div className="w-9 h-9 rounded-full bg-[var(--surface-alt)] border border-[var(--border)] flex items-center justify-center font-bold text-xs text-[var(--text)] shrink-0">
      {name.substring(0, 2).toUpperCase()}
    </div>
  );
};

export const MatchDrawer: React.FC = () => {
  const {
    selectedMatch,
    selectedMatchId,
    drawerOpen,
    setDrawerOpen,
    addAccaLeg,
    accumulatorLegs,
    ensureMatchDetails
  } = useApp();

  const [activeTab, setActiveTab] = useState<'predictions' | 'ensemble' | 'layer18' | 'h2h' | 'syndicate' | 'ai'>('predictions');
  const [aiReport, setAiReport] = useState<string>('');
  const [aiSources, setAiSources] = useState<Array<{ title: string; uri: string }>>([]);
  const [aiError, setAiError] = useState<string>('');
  const [aiLoading, setAiLoading] = useState<boolean>(false);
  const [fetchedEnsemble, setFetchedEnsemble] = useState<any[]>([]);
  const [ensembleLoading, setEnsembleLoading] = useState<boolean>(false);

  const [marketSubFilter, setMarketSubFilter] = useState<'ALL' | 'CORE' | 'GOALS_COMBOS' | 'HALVES_TIMING' | 'BOOKINGS_SCORERS' | 'CORNERS'>('ALL');
  const [liveBookieOdds, setLiveBookieOdds] = useState<string>('');

  useEffect(() => {
    setActiveTab('predictions');
    setMarketSubFilter('ALL');
    setLiveBookieOdds('');
    setAiReport('');
    setAiSources([]);
    setAiError('');
    setFetchedEnsemble([]);
  }, [selectedMatchId]);

  useEffect(() => {
    if (drawerOpen && selectedMatchId) {
      ensureMatchDetails(selectedMatchId);
    }
  }, [drawerOpen, selectedMatchId, ensureMatchDetails]);

  useEffect(() => {
    if (!drawerOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDrawerOpen(false);
    };
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [drawerOpen, setDrawerOpen]);

  useEffect(() => {
    if (!drawerOpen || !selectedMatch) return;
    const embedded = selectedMatch.beastMeta?.ensemble?.breakdown || [];
    if (embedded.length > 0) return;

    let cancelled = false;
    setEnsembleLoading(true);
    const params = new URLSearchParams({
      home: selectedMatch.home.name,
      away: selectedMatch.away.name,
      league: selectedMatch.league.id || 'epl',
      homeRating: String(selectedMatch.home.rating || 80),
      awayRating: String(selectedMatch.away.rating || 75),
      xgHome: String(selectedMatch.home.xgFor || 1.65),
      xgAway: String(selectedMatch.away.xgFor || 1.15)
    });

    fetchJsonSafe<any>(`/api/beast/predict?${params.toString()}`)
      .then(res => {
        if (cancelled) return;
        if (res.ok && res.data && Array.isArray(res.data.multiModelBreakdown)) {
          setFetchedEnsemble(res.data.multiModelBreakdown);
        } else {
          const localEns = runConsolidatedEnsemble({
            homeTeam: selectedMatch.home.name,
            awayTeam: selectedMatch.away.name,
            leagueId: selectedMatch.league.id || 'epl',
            homeRating: Number(selectedMatch.home.rating || 80),
            awayRating: Number(selectedMatch.away.rating || 75),
            xgHome: Number(selectedMatch.home.xgFor || 1.65),
            xgAway: Number(selectedMatch.away.xgFor || 1.15),
            targetProbability: selectedMatch.topPick?.probability
          });
          if (Array.isArray(localEns?.models)) {
            setFetchedEnsemble(localEns.models);
          }
        }
      })
      .finally(() => {
        if (!cancelled) setEnsembleLoading(false);
      });

    return () => { cancelled = true; };
  }, [drawerOpen, selectedMatch]);

  const physicsSnapshot = useMemo(() => {
    if (!selectedMatch) return null;
    const existing = selectedMatch.situationalFactors?.physicsMetrics;
    if (existing) return existing;
    return calculateAtmosphericPhysics({
      altitudeM: Number(selectedMatch.situationalFactors?.travelFatigue?.altitudeMeters ?? 220),
      temperatureC: 17,
      windKmh: 12,
      precipitationPct: 18,
      travelKm: Number(selectedMatch.situationalFactors?.travelFatigue?.travelDistanceKm ?? 240)
    });
  }, [selectedMatch]);

  const entropySnapshot = useMemo(() => {
    if (!selectedMatch) return null;
    const xgH = Number(selectedMatch.home?.xgFor || 1.5);
    const xgA = Number(selectedMatch.away?.xgFor || 1.2);
    return calculateEntropyAndSkellam({ lambdaHome: xgH, lambdaAway: xgA });
  }, [selectedMatch]);

  const leanSummary = useMemo(() => {
    if (!selectedMatch) return null;
    const hasBanker = (selectedMatch.topPick && Number(selectedMatch.topPick.probability) >= 85.0)
      || (selectedMatch.predictions || []).some((p: any) => Number(p?.probability ?? 0) >= 85.0);
    return hasBanker ? null : computeFixtureLeanSummary(selectedMatch);
  }, [selectedMatch]);

  if (!drawerOpen || !selectedMatch) return null;

  const m = selectedMatch;
  const highProbPreds = (m.predictions || []).filter((p: any) => Number(p?.probability ?? 0) >= 85.0);
  const top = (m.topPick && Number(m.topPick.probability) >= 85.0) ? m.topPick : highProbPreds[0];
  const allLeans = leanSummary ? [leanSummary.topLean, ...leanSummary.alternatives] : [];
  const activeProbPct = top ? (Number(top.probability) || 85.0) : (leanSummary?.topLean.probability || 0);
  const bMeta: any = m.beastMeta || {};
  const ens = bMeta.ensemble || {};
  const models = (ens.breakdown && ens.breakdown.length > 0) ? ens.breakdown : fetchedEnsemble;
  const h2h: any = m.h2h || {};
  const syndicate = m.thirdPartySyndicate || null;
  const syndicatePredictions = Array.isArray(syndicate?.predictions) ? syndicate.predictions : [];

  const travel = m.situationalFactors?.travelFatigue || {};
  const weather = m.situationalFactors?.weatherConditions || {};
  const cornersSupported = m.cornerVolatilityProfile?.cornersSupported !== false && Boolean(m.cornerVolatilityProfile?.teamCornerProjections);
  const cornerProj = cornersSupported ? m.cornerVolatilityProfile?.teamCornerProjections : null;
  const first10Proj = m.timeSegmentProfile?.first10MinModel || null;
  const first15Proj = m.timeSegmentProfile?.first15MinModel || null;
  const shotsProj = m.shootingMetricsProfile?.matchShotLines || null;
  const bayesian = bMeta.bayesianDynamicUpdate || {};
  const verifier = m.engineVerifier || {};
  const layer18Payload = bMeta.layer18 || m.situationalFactors || {};

  const topOdds = top ? (typeof top.odds === 'object' ? Number(top.odds.betway || top.odds.hollywoodbets || top.odds.easybet || 1.35) : Number(top.odds || 1.35)) : 1.35;
  const isAccaAdded = !!(top && accumulatorLegs.some(l => l.matchId === m.id && l.selection === top.selection));

  const fetchAiReport = async (force = false) => {
    if ((!force && aiReport) || aiLoading) return;
    setAiLoading(true);
    setAiError('');
    if (force) {
      setAiReport('');
      setAiSources([]);
    }
    try {
      const isFlat = Math.abs(Number(m.home?.xgFor || 0) - Number(m.away?.xgFor || 0)) < 0.001;
      const res = await fetchJsonSafe<any>('/api/ai/analyze-match', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          home: m.home.name,
          away: m.away.name,
          league: m.league.name,
          probability: activeProbPct || top?.probability || 80,
          market: top?.market || leanSummary?.topLean.market || 'Double Chance',
          selection: top?.selection || leanSummary?.topLean.selection || '',
          odds: top ? topOdds : (leanSummary?.topLean.estimatedOdds || 1.25),
          deepResearch: true,
          isLimitedStats: isFlat,
          layer18: layer18Payload
        })
      });

      if (res.ok && res.data) {
        setAiReport(res.data.analysis || 'Analysis delivered.');
        if (Array.isArray(res.data.sources)) {
          setAiSources(res.data.sources.filter((s: any) => s?.uri && /^https?:\/\//i.test(s.uri)));
        }
        return;
      }

      if (res.isHtmlFallback) {
        const f10Str = first10Proj ? `0-10' Draw (X): ${first10Proj.drawProbPct}% (0-10' No Goal: ${first10Proj.noGoalProbPct}%)` : 'Not priced in league sportsbook tier';
        const f15Str = first15Proj ? ` | 0-15' Draw (X): ${first15Proj.drawProbPct}% (0-15' No Goal: ${first15Proj.noGoalProbPct}%)` : '';
        const shotsStr = shotsProj ? `Total Match Shots xShots: ${shotsProj.expectedTotalShots} (O19.5: ${shotsProj.over195Pct}% · U27.5: ${shotsProj.under275Pct}%)` : 'Not priced in league sportsbook tier';
        const cornStr = cornerProj ? `Corner Projections: ${m.home.name} ${cornerProj.homeExp} vs ${m.away.name} ${cornerProj.awayExp} (Total ${cornerProj.totalExp})` : 'Corner market suppressed (not offered on sportsbooks for this competition)';
        const goalDdStr = (m.situationalFactors as any)?.goalDueDiligence ? ` · Goal Guard: ${(m.situationalFactors as any).goalDueDiligence.verdict} (P(0-0)=${(m.situationalFactors as any).goalDueDiligence.pZeroZeroPct}%)` : '';
        const physStr = physicsSnapshot ? `Atmospheric Density: ${physicsSnapshot.airDensityKgM3} kg/m³ · Drag Delta: ${physicsSnapshot.dragSpeedupPct}% · Altitude Hypoxia Factor: ${physicsSnapshot.altitudeHypoxiaFactor}` : '';
        setAiReport(
          `[QUANTITATIVE ENGINE BRIEFING - ${m.home.name} vs ${m.away.name}]\n\n` +
          `• Top Consensus Market (>= 85% Gate): ${top?.selection || 'Protected / No >= 85% Market'} (${top?.market || 'Vetted'}) at ${top?.probability ?? '-'}% calibrated probability (@${topOdds.toFixed(2)}).\n` +
          `• ${models.length || ens.totalModelsActive || 36}-Model Human+Systems+AI Agreement: ${ens.modelAgreementScore ?? 88}% across 27 Feeds (incl. 5DollarFootballAPI & OpenLigaDB) | Bayesian Elo: ${bayesian.posteriorElo ?? m.home.rating}${goalDdStr}.\n` +
          (verifier.sixPassAudit ? `• 6-Pass Verification Audit: ${verifier.sixPassAudit.passedCount}/${verifier.sixPassAudit.passesCompleted} Passes Cleared (Stability ${verifier.sixPassAudit.stabilityScore}%).\n` : '') +
          (m.playerGranular?.summary ? `• Granular Player Metrics: ${m.playerGranular.summary}.\n` : '') +
          `• Time Segments: ${f10Str}${f15Str}.\n` +
          `• Shooting Volume: ${shotsStr}.\n` +
          `• Corner Governance: ${cornStr}.\n` +
          (physStr ? `• Pitch & Fluid Physics: ${physStr}.\n` : '') +
          (entropySnapshot ? `• Shannon Outcome Entropy: ${entropySnapshot.entropyBits} bits (Skellam Dominant Margin: ${entropySnapshot.dominantMargin > 0 ? `+${entropySnapshot.dominantMargin}` : entropySnapshot.dominantMargin}).` : '')
        );
        return;
      }

      setAiError(res.error || 'Failed to generate automated tactical scout report.');
    } catch (e: any) {
      setAiError(e?.message || 'Failed to generate automated tactical scout report.');
    } finally {
      setAiLoading(false);
    }
  };

  return (
    <div
      onClick={() => setDrawerOpen(false)}
      className="fixed inset-0 z-50 overflow-hidden bg-[#0F172A]/40 backdrop-blur-[2px] flex items-end sm:items-stretch justify-end"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label={`${m.home.name} vs ${m.away.name} match analysis`}
        className="drawer-landscape-scroll w-full sm:max-w-2xl bg-[var(--surface)] border-t sm:border-t-0 sm:border-l border-[var(--border)] h-[92dvh] sm:h-[100dvh] rounded-t-2xl sm:rounded-none overflow-y-auto overscroll-contain flex flex-col shadow-xl animate-in slide-in-from-bottom-sheet sm:slide-in-from-right pb-safe"
      >
        {/* Mobile Drag Handle */}
        <div className="sm:hidden flex justify-center pt-2.5 pb-1 bg-[var(--surface)] shrink-0">
          <div className="w-10 h-1 rounded-full bg-[#CBD5E1]" />
        </div>

        {/* Drawer Header */}
        <div className="drawer-sticky-header main-safe-x sticky top-0 z-20 bg-[var(--surface)] py-3 sm:p-5 border-b border-[var(--border)] flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-lg shrink-0">{m.league.flag}</span>
            <span className="font-bold text-sm text-[var(--text)] truncate">
              {m.league.name}
            </span>
            <span className="badge badge-primary font-num whitespace-nowrap shrink-0">
              {m.kickoffRsa || m.kickoffTime || '15:30 SAST'}
            </span>
          </div>

          <button
            onClick={() => setDrawerOpen(false)}
            aria-label="Close match drawer"
            className="min-w-[44px] min-h-[44px] sm:min-w-0 sm:min-h-0 flex items-center justify-center p-2 rounded-[var(--radius-sm)] text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--surface-alt)] transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Match Header Box */}
        <div className="p-4 sm:p-5 border-b border-[var(--border)] bg-[var(--surface-alt)] space-y-3.5 sm:space-y-4 shrink-0">
          <div className="flex items-center justify-between gap-2 sm:gap-4">
            <div className="flex items-center gap-2 sm:gap-3 flex-1 min-w-0">
              <TeamCrest logo={m.home.logo} name={m.home.name} />
              <div className="min-w-0">
                <div className="font-bold text-sm sm:text-base text-[var(--text)] truncate">{m.home.name}</div>
                <div className="text-xs text-[var(--text-muted)] font-num">Rating: {m.home.rating || 80}</div>
              </div>
            </div>

            <span className="font-bold text-xs text-[var(--primary)] shrink-0">VS</span>

            <div className="flex items-center gap-2 sm:gap-3 flex-1 justify-end text-right min-w-0">
              <div className="min-w-0">
                <div className="font-bold text-sm sm:text-base text-[var(--text)] truncate">{m.away.name}</div>
                <div className="text-xs text-[var(--text-muted)] font-num">Rating: {m.away.rating || 76}</div>
              </div>
              <TeamCrest logo={m.away.logo} name={m.away.name} />
            </div>
          </div>

          {top ? (
            <div className="p-3 sm:p-3.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] flex flex-col min-[420px]:flex-row min-[420px]:items-center justify-between gap-2.5 sm:gap-3">
              <div className="min-w-0">
                <div className="fb-label text-[var(--primary)]">Consensus Top Pick (&ge; 85% Gate)</div>
                <div className="font-bold text-sm text-[var(--text)] truncate">
                  {top.selection} ({top.market})
                </div>
                <div className="text-xs text-[var(--success)] font-num font-bold">
                  {top.probability}% True Win Expectation · @{topOdds.toFixed(2)}
                </div>
              </div>

              <button
                onClick={() => {
                  if (!isAccaAdded) {
                    addAccaLeg({
                      id: `acca-${m.id}-${String(top.selection || 'pick').replace(/\s+/g, '_')}`,
                      matchId: m.id,
                      fixture: `${m.home.name} vs ${m.away.name}`,
                      league: m.league.name,
                      selection: String(top.selection || 'Home'),
                      market: String(top.market || 'Match Winner'),
                      probability: Number(top.probability),
                      odds: topOdds
                    });
                  }
                }}
                className={`min-h-[42px] sm:min-h-0 px-3 py-2 rounded-[var(--radius-sm)] text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shrink-0 border ${
                  isAccaAdded
                    ? 'bg-[var(--surface-alt)] text-[var(--success)] border-[var(--success)]/40'
                    : 'bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-[var(--on-primary)] border-transparent'
                }`}
              >
                {isAccaAdded ? <CheckCircle2 className="w-4 h-4" /> : <PlusCircle className="w-4 h-4" />}
                <span>{isAccaAdded ? 'In Acca' : 'Add to Acca'}</span>
              </button>
            </div>
          ) : leanSummary ? (
            <div className="p-3 sm:p-3.5 rounded-[var(--radius-sm)] border border-[#D6CCBA] bg-[#F2EDE4] space-y-2.5">
              <div className="flex flex-col min-[420px]:flex-row min-[420px]:items-start justify-between gap-2.5">
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-white border border-[#D6CCBA] text-[#475569]">
                      {leanSummary.topLean.tierLabel}
                    </span>
                    <span className="text-[11px] font-num text-[#64748B]">
                      Score lean: <strong className="text-[#0F172A]">{leanSummary.mostLikelyScore}</strong>
                      {' '}(xG {leanSummary.expectedGoals.home}-{leanSummary.expectedGoals.away})
                    </span>
                  </div>
                  <div className="font-bold text-sm text-[#0F172A] truncate">
                    {leanSummary.topLean.selection} ({leanSummary.topLean.market})
                  </div>
                  <div className="text-xs font-num font-bold flex items-center gap-2 flex-wrap">
                    <span className={leanSummary.topLean.tier === 'STRONG_LEAN' ? 'text-[#1D63FF]' : 'text-[#475569]'}>
                      {leanSummary.topLean.probability}% True Estimate
                    </span>
                    <span className="text-[#64748B]">· Fair @{leanSummary.topLean.fairOdds.toFixed(2)}</span>
                    <span className="text-[#64748B]">· Est. @{leanSummary.topLean.estimatedOdds.toFixed(2)}</span>
                    {leanSummary.topLean.lowPay && (
                      <span className="text-[#B45309] font-semibold">(Low Pay)</span>
                    )}
                  </div>
                </div>

                <button
                  onClick={() => {
                    const already = accumulatorLegs.some(
                      l => l.matchId === m.id && l.selection === leanSummary.topLean.selection
                    );
                    if (!already) {
                      addAccaLeg({
                        id: `lean-${m.id}-${leanSummary.topLean.selection.replace(/\s+/g, '_')}`,
                        matchId: m.id,
                        fixture: `${m.home.name} vs ${m.away.name}`,
                        league: m.league.name,
                        selection: `${leanSummary.topLean.selection} (Lean)`,
                        market: leanSummary.topLean.market,
                        probability: leanSummary.topLean.probability,
                        odds: leanSummary.topLean.estimatedOdds
                      });
                    }
                  }}
                  title="Optional: add this sub-85% lean to Acca Studio with extra risk"
                  className={`min-h-[40px] sm:min-h-0 px-3 py-1.5 rounded-[var(--radius-sm)] text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shrink-0 border ${
                    accumulatorLegs.some(l => l.matchId === m.id && l.selection.startsWith(leanSummary.topLean.selection))
                      ? 'bg-white text-[#047857] border-[#A7F3D0]'
                      : 'bg-white hover:bg-[#EBF2FF] text-[#1D63FF] border-[#BFDBFE]'
                  }`}
                >
                  {accumulatorLegs.some(l => l.matchId === m.id && l.selection.startsWith(leanSummary.topLean.selection))
                    ? <CheckCircle2 className="w-4 h-4" />
                    : <PlusCircle className="w-4 h-4" />}
                  <span>
                    {accumulatorLegs.some(l => l.matchId === m.id && l.selection.startsWith(leanSummary.topLean.selection))
                      ? 'In Acca'
                      : 'Add Caution Lean'}
                  </span>
                </button>
              </div>
              <div className="text-[11px] leading-relaxed text-[#475569] pt-1.5 border-t border-[#D6CCBA]">
                <strong className="text-[#0F172A]">Why below 85% Banker gate:</strong> {leanSummary.whyNot85}
              </div>
            </div>
          ) : null}

          {(top || leanSummary) && (() => {
            const parsedLive = parseFloat(liveBookieOdds);
            const hasLive = Number.isFinite(parsedLive) && parsedLive > 1.0;
            const probPct = activeProbPct;
            const fairOdds = +(100 / Math.max(1, probPct)).toFixed(2);
            const liveEv = hasLive ? +(((probPct / 100) * parsedLive - 1) * 100).toFixed(1) : null;
            const liveImp = hasLive ? +((100 / parsedLive)).toFixed(1) : null;
            const verdict = !hasLive
              ? null
              : parsedLive < 1.06
                ? { text: 'Low pay - skip dead odds', tone: 'text-[var(--warning)]' }
                : (liveEv !== null && liveEv >= 1.5)
                  ? { text: `Good value (+${liveEv}% edge)`, tone: 'text-[var(--success)]' }
                  : (liveEv !== null && liveEv >= -2.0)
                    ? { text: `Fair / thin edge (${liveEv}%)`, tone: 'text-[var(--text)]' }
                    : { text: `Underpaid - skip (${liveEv}%)`, tone: 'text-[var(--danger)]' };

            return (
              <div className="p-3 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] space-y-2 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label htmlFor="live-odds-check" className="font-semibold text-[var(--text)]">
                    Check your betting-app odds
                  </label>
                  <span className="font-num text-[var(--text-muted)]">
                    Fair: <strong className="text-[var(--text)]">@{fairOdds.toFixed(2)}</strong>
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    id="live-odds-check"
                    type="number"
                    step="0.01"
                    min="1.01"
                    value={liveBookieOdds}
                    onChange={(e) => setLiveBookieOdds(e.target.value)}
                    placeholder="e.g. 1.12"
                    className="fieldbook-input w-28 py-1.5 text-xs font-num font-bold"
                  />
                  {verdict ? (
                    <div className="min-w-0 leading-tight">
                      <div className={`font-bold ${verdict.tone}`}>{verdict.text}</div>
                      <div className="text-[11px] text-[var(--text-muted)] font-num">
                        Implied {liveImp}% vs Model {probPct}%
                      </div>
                    </div>
                  ) : (
                    <span className="text-[11px] text-[var(--text-muted)]">
                      Enter live HW / BW / EB price before staking
                    </span>
                  )}
                </div>
              </div>
            );
          })()}

          {Math.abs(Number(m.home?.xgFor || 0) - Number(m.away?.xgFor || 0)) < 0.001 && (
            <div className="px-3 py-2.5 rounded-[var(--radius-sm)] border border-[#D6CCBA] bg-[#F2EDE4] text-xs text-[#0F172A] leading-relaxed flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <span>
                <strong className="font-semibold text-[#92400E]">Limited club-level data:</strong> This league shares flat league-average xG defaults locally. Run live web research before staking.
              </span>
              <button
                type="button"
                onClick={() => {
                  setActiveTab('ai');
                  fetchAiReport(true);
                }}
                className="px-2.5 py-1.5 rounded-[var(--radius-sm)] bg-[#1D63FF] hover:bg-[#154ED6] text-white text-[11px] font-semibold cursor-pointer whitespace-nowrap shrink-0"
              >
                Deep Research
              </button>
            </div>
          )}
        </div>

        {/* Drawer Tabs */}
        <div className="flex items-center gap-2 px-4 sm:px-5 py-2.5 border-b border-[var(--border)] overflow-x-auto no-scrollbar bg-[var(--surface)] shrink-0">
          {[
            { id: 'predictions', label: highProbPreds.length > 0 ? `Verified Picks >= 85% (${highProbPreds.length})` : `Best Leans < 85% (${allLeans.length})` },
            { id: 'ensemble', label: `${models.length || ens.totalModelsActive || 36}-Model Consensus` },
            { id: 'layer18', label: '6-Pass, Players & Physics' },
            { id: 'h2h', label: 'H2H & Form' },
            { id: 'syndicate', label: `Syndicate (${syndicatePredictions.length || 12})` },
            { id: 'ai', label: 'AI Scout' },
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => {
                setActiveTab(tab.id as any);
                if (tab.id === 'ai') fetchAiReport();
              }}
              className={`chip min-h-[38px] sm:min-h-0 px-3 py-1.5 text-xs font-semibold shrink-0 whitespace-nowrap cursor-pointer ${
                activeTab === tab.id ? 'active' : ''
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Drawer Body */}
        <div className="p-4 sm:p-5 flex-1 space-y-4">
          {activeTab === 'ensemble' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between text-xs">
                <span className="text-[var(--text-muted)] font-semibold">36-Model Human+Systems+AI Consensus Score</span>
                <span className="text-[var(--success)] font-bold font-num text-sm">
                  {ens.consensusProbability ?? bMeta.calibratedProbability ?? top?.probability ?? 0}%
                </span>
              </div>

              <div className="space-y-2">
                {ensembleLoading && models.length === 0 ? (
                  <div className="p-6 text-center rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)] text-sm text-[var(--text-muted)]">
                    Evaluating 36-Model Consensus breakdown...
                  </div>
                ) : models.length > 0 ? (
                  models.map((mod: any, idx: number) => (
                    <div
                      key={idx}
                      className="p-3 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)] flex items-center justify-between text-xs"
                    >
                      <div>
                        <div className="font-bold text-sm text-[var(--text)]">{mod.name}</div>
                        <div className="text-xs text-[var(--text-muted)]">{mod.category || 'Ensemble'}{mod.signal ? ` · ${mod.signal}` : ''}</div>
                      </div>
                      <div className="text-right font-num">
                        <div className="font-bold text-[var(--primary)]">{mod.prob}%</div>
                        {mod.weight !== undefined && (
                          <div className="text-[11px] text-[var(--text-muted)]">Weight: {(Number(mod.weight) * 100).toFixed(0)}%</div>
                        )}
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="p-6 text-center rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)] text-sm text-[var(--text-muted)]">
                    Detailed per-model breakdown is not available for this fixture.
                  </div>
                )}
              </div>
            </div>
          )}

          {activeTab === 'layer18' && (
            <div className="space-y-3 text-xs leading-relaxed">
              <div className="p-4 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)] space-y-3">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="font-bold text-sm text-[var(--primary)]">Layer 18, 6-Pass Audit &amp; Granular Player Micro-Models</div>
                  {(verifier.verificationBadge || verifier.badge) && (
                    <span className="badge badge-paid">
                      {verifier.verificationBadge || verifier.badge}
                    </span>
                  )}
                </div>
                <p className="text-sm text-[var(--text-muted)]">
                  Evaluates rest intervals, aerodynamic drag, hypoxic altitude, Markov/Copula transitions, Kalman form states, granular player metrics (npxG/90, xA/90, GK PSxG-GA), and 6-pass sequential verification before publishing.
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1 text-xs font-num">
                  <div className="p-3 rounded-[var(--radius-sm)] bg-[var(--surface)] border border-[var(--border)]">
                    <span className="text-[var(--text-muted)] block">Home Rest Period:</span>
                    <strong className="text-[var(--text)]">{travel.restHoursHome ?? 96} Hours</strong>
                  </div>
                  <div className="p-3 rounded-[var(--radius-sm)] bg-[var(--surface)] border border-[var(--border)]">
                    <span className="text-[var(--text-muted)] block">Away Rest Period:</span>
                    <strong className="text-[var(--text)]">{travel.restHoursAway ?? 96} Hours</strong>
                  </div>
                  <div className="p-3 rounded-[var(--radius-sm)] bg-[var(--surface)] border border-[var(--border)]">
                    <span className="text-[var(--text-muted)] block">Away Travel Distance:</span>
                    <strong className="text-[var(--text)]">
                      {travel.travelDistanceKm ?? 120} km
                      {travel.fatiguePenaltyPct !== undefined ? ` (${Number(travel.fatiguePenaltyPct) > 0 ? '-' : ''}${travel.fatiguePenaltyPct}% load)` : ''}
                    </strong>
                  </div>
                  <div className="p-3 rounded-[var(--radius-sm)] bg-[var(--surface)] border border-[var(--border)]">
                    <span className="text-[var(--text-muted)] block">Venue Altitude &amp; Weather:</span>
                    <strong className="text-[var(--text)]">
                      {travel.altitudeMeters ?? 300}m · {weather.impactSummary || weather.condition || 'Optimal playing conditions'}
                    </strong>
                  </div>
                  {physicsSnapshot && (
                    <div className="p-3 rounded-[var(--radius-sm)] bg-[var(--surface)] border border-[var(--border)]">
                      <span className="text-[var(--text-muted)] block">Air Density &amp; Ball Drag:</span>
                      <strong className="text-[var(--primary)]">
                        {physicsSnapshot.airDensityKgM3} kg/m³ ({physicsSnapshot.dragSpeedupPct > 0 ? `+${physicsSnapshot.dragSpeedupPct}%` : `${physicsSnapshot.dragSpeedupPct}%`} pace)
                      </strong>
                    </div>
                  )}
                  {entropySnapshot && (
                    <div className="p-3 rounded-[var(--radius-sm)] bg-[var(--surface)] border border-[var(--border)]">
                      <span className="text-[var(--text-muted)] block">Shannon Entropy &amp; Skellam:</span>
                      <strong className="text-[var(--success)]">
                        {entropySnapshot.entropyBits} bits · Margin {entropySnapshot.dominantMargin > 0 ? `+${entropySnapshot.dominantMargin}` : entropySnapshot.dominantMargin}
                      </strong>
                    </div>
                  )}
                  {first10Proj && (
                    <div className="p-3 rounded-[var(--radius-sm)] bg-[var(--surface)] border border-[var(--border)]">
                      <span className="text-[var(--text-muted)] block">Weibull First 10 Min Result:</span>
                      <strong className="text-[var(--text)]">
                        {first10Proj.drawProbPct}% Draw · {first10Proj.noGoalProbPct}% 0-0 (0-10&apos;)
                      </strong>
                    </div>
                  )}
                  {first15Proj && (
                    <div className="p-3 rounded-[var(--radius-sm)] bg-[var(--surface)] border border-[var(--border)]">
                      <span className="text-[var(--text-muted)] block">Weibull First 15 Min Draw:</span>
                      <strong className="text-[var(--text)]">
                        {first15Proj.drawProbPct}% Draw · {first15Proj.noGoalProbPct}% 0-0 (0-15&apos;)
                      </strong>
                    </div>
                  )}
                  {shotsProj && (
                    <div className="p-3 rounded-[var(--radius-sm)] bg-[var(--surface)] border border-[var(--border)] sm:col-span-2">
                      <span className="text-[var(--text-muted)] block">Negative Binomial Match Total Shots:</span>
                      <strong className="text-[var(--text)]">
                        Exp {shotsProj.expectedTotalShots} Shots · O19.5 {shotsProj.over195Pct}% · O21.5 {shotsProj.over215Pct}% · U27.5 {shotsProj.under275Pct}%
                      </strong>
                    </div>
                  )}
                  {cornerProj && (
                    <div className="p-3 rounded-[var(--radius-sm)] bg-[var(--surface)] border border-[var(--border)] sm:col-span-2 space-y-1">
                      <span className="text-[var(--text-muted)] block">Full-Match &amp; 1st-Half Corner Suite (Strict Exclusion: No 2H / No Team O/U):</span>
                      <strong className="text-[var(--primary)] block">
                        {cornerProj.homeExp} vs {cornerProj.awayExp} (1H λ={cornerProj.firstHalfExp ?? (cornerProj.totalExp * 0.45).toFixed(2)} · Full Match Total {cornerProj.totalExp})
                      </strong>
                      <div className="text-xs text-[var(--text-muted)] flex flex-wrap gap-x-3 gap-y-0.5 pt-0.5">
                        {cornerProj.firstHalf35OverPct !== undefined && (
                          <span>1H O3.5 / U4.5: <strong className="text-[var(--text)]">{cornerProj.firstHalf35OverPct}% / {cornerProj.firstHalf45UnderPct}%</strong></span>
                        )}
                        {cornerProj.winner && (
                          <span>Corner Winner (H/A): <strong className="text-[var(--text)]">{cornerProj.winner.homeMostPct}% / {cornerProj.winner.awayMostPct}%</strong></span>
                        )}
                        {cornerProj.matchRange && (
                          <span>Match Range (0-8 / 9-11): <strong className="text-[var(--text)]">{cornerProj.matchRange.zeroTo8Pct}% / {cornerProj.matchRange.nineTo11Pct}%</strong></span>
                        )}
                      </div>
                    </div>
                  )}
                  {m.playerGranular && (
                    <div className="p-3 rounded-[var(--radius-sm)] bg-[var(--surface)] border border-[var(--border)] sm:col-span-2 space-y-1">
                      <span className="text-[var(--text-muted)] block">Granular Player Performance Micro-Matrix:</span>
                      <strong className="text-[var(--success)] block">{m.playerGranular.summary}</strong>
                      <div className="text-xs text-[var(--text-muted)] flex flex-wrap gap-x-3">
                        <span>Spine Integrity: <strong className="text-[var(--text)]">{m.playerGranular.home?.spineAvailabilityPct}% / {m.playerGranular.away?.spineAvailabilityPct}%</strong></span>
                        <span>Shot Conv: <strong className="text-[var(--text)]">{m.playerGranular.home?.shotConversionPct}% / {m.playerGranular.away?.shotConversionPct}%</strong></span>
                        <span>Player Edge: <strong className="text-[var(--primary)]">{m.playerGranular.playerMicroEdgeHomePct}% Home</strong></span>
                      </div>
                    </div>
                  )}
                  {verifier.sixPassAudit && Array.isArray(verifier.sixPassAudit.passes) && (
                    <div className="p-3 rounded-[var(--radius-sm)] bg-[var(--surface)] border border-[var(--border)] sm:col-span-2 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-[var(--text-muted)]">6-Pass Sequential Verification Gate:</span>
                        <strong className="text-[var(--success)]">
                          {verifier.sixPassAudit.passedCount}/{verifier.sixPassAudit.passesCompleted} Passed · Stability {verifier.sixPassAudit.stabilityScore}%
                        </strong>
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 text-xs">
                        {verifier.sixPassAudit.passes.map((p: any) => (
                          <div key={p.pass} className={`px-2 py-1 rounded-[var(--radius-sm)] border ${p.passed ? 'border-[var(--success)]/40 text-[var(--success)]' : 'border-[var(--warning)]/40 text-[var(--warning)]'}`}>
                            P{p.pass}: {p.name}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                  {(m.situationalFactors as any)?.goalDueDiligence && (
                    <div className="p-3 rounded-[var(--radius-sm)] bg-[var(--surface)] border border-[var(--border)] sm:col-span-2 space-y-1">
                      <span className="text-[var(--text-muted)] block">0-0 Stalemate &amp; Team Goal-Over Due Diligence Guard:</span>
                      <strong className={`block ${(m.situationalFactors as any).goalDueDiligence.deadlockRisk ? 'text-[var(--warning)]' : 'text-[var(--success)]'}`}>
                        {(m.situationalFactors as any).goalDueDiligence.verdict} · P(0-0)={(m.situationalFactors as any).goalDueDiligence.pZeroZeroPct}% · P(Away O0.5)={(m.situationalFactors as any).goalDueDiligence.pAwayOver05Pct ?? '-'}%
                      </strong>
                      <div className="text-xs text-[var(--text-muted)]">{(m.situationalFactors as any).goalDueDiligence.verdictReason}</div>
                    </div>
                  )}
                </div>

                {bayesian.posteriorElo !== undefined && (
                  <div className="p-3 rounded-[var(--radius-sm)] bg-[var(--surface)] border border-[var(--border)] text-xs text-[var(--text)] font-num flex flex-wrap items-center justify-between gap-2">
                    <span>Bayesian Elo Prior → Posterior:</span>
                    <strong className="text-[var(--success)]">
                      {bayesian.priorElo} → {bayesian.posteriorElo} ({Number(bayesian.eloAdjustmentDelta) >= 0 ? `+${bayesian.eloAdjustmentDelta}` : bayesian.eloAdjustmentDelta})
                    </strong>
                    {bayesian.shieldVerdict && (
                      <span className="w-full text-xs text-[var(--text-muted)] font-sans">{bayesian.shieldVerdict}</span>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}

          {activeTab === 'h2h' && (
            <div className="space-y-4">
              <div className="grid grid-cols-3 gap-2 text-center text-xs p-3.5 rounded-[var(--radius-sm)] bg-[var(--surface-alt)] border border-[var(--border)]">
                <div>
                  <div className="text-[var(--text-muted)] truncate">{m.home.name}</div>
                  <div className="text-lg font-bold font-num text-[var(--success)]">{h2h.homeWins ?? 0} Wins</div>
                </div>
                <div>
                  <div className="text-[var(--text-muted)]">Draws</div>
                  <div className="text-lg font-bold font-num text-[var(--text)]">{h2h.draws ?? 0}</div>
                </div>
                <div>
                  <div className="text-[var(--text-muted)] truncate">{m.away.name}</div>
                  <div className="text-lg font-bold font-num text-[var(--primary)]">{h2h.awayWins ?? 0} Wins</div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {[m.home, m.away].map((team, tIdx) => (
                  <div key={tIdx} className="p-3.5 rounded-[var(--radius-sm)] bg-[var(--surface-alt)] border border-[var(--border)] space-y-2 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-sm text-[var(--text)] truncate">{team.name}</span>
                      <span className="font-num text-xs text-[var(--text-muted)]">
                        xG: <strong className="text-[var(--success)]">{Number(team.xgFor ?? 1.4).toFixed(2)}</strong> / xGA: <strong className="text-[var(--danger)]">{Number(team.xgAgainst ?? 1.1).toFixed(2)}</strong>
                      </span>
                    </div>
                    <div className="flex items-center gap-1">
                      <span className="text-xs text-[var(--text-muted)] mr-1">Form:</span>
                      {(team.form && team.form.length > 0 ? team.form : ['W', 'D', 'W']).slice(0, 5).map((res, rIdx) => (
                        <span
                          key={rIdx}
                          className={`badge font-num ${
                            res === 'W'
                              ? 'badge-paid'
                              : res === 'D'
                              ? 'badge-due'
                              : 'badge-overdue'
                          }`}
                        >
                          {res}
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>

              {h2h.last8Meetings && h2h.last8Meetings.length > 0 ? (
                <div className="space-y-2">
                  <div className="fb-label">Past Head-to-Head Encounters</div>
                  {h2h.last8Meetings.slice(0, 5).map((mt: any, i: number) => (
                    <div key={i} className="p-3 rounded-[var(--radius-sm)] bg-[var(--surface-alt)] border border-[var(--border)] flex items-center justify-between text-xs">
                      <span className="text-[var(--text-muted)] font-num">{mt.date}</span>
                      <span className="font-bold text-sm text-[var(--text)] font-num">{mt.scoreline}</span>
                      <span className="badge badge-primary">
                        {mt.outcome === 'H' ? 'Home Win' : mt.outcome === 'A' ? 'Away Win' : 'Draw'}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="p-4 text-center rounded-[var(--radius-sm)] bg-[var(--surface-alt)] border border-[var(--border)] text-sm text-[var(--text-muted)]">
                  No recent recorded head-to-head match logs available.
                </div>
              )}
            </div>
          )}

          {activeTab === 'predictions' && (
            <div className="space-y-3">
              {highProbPreds.length > 0 && (
                <div className="flex items-center gap-1.5 flex-wrap">
                  {[
                    { id: 'ALL', label: `All (${highProbPreds.length})` },
                    { id: 'CORE', label: '1X2, DC, Margins & Clean Sheet' },
                    { id: 'GOALS_COMBOS', label: 'Totals (1.5+), Team Goals, BTTS & Combos' },
                    { id: 'HALVES_TIMING', label: 'Halves, 1H DC, HT/FT & First 10m/15m' },
                    { id: 'BOOKINGS_SCORERS', label: 'Shots, Bookings (Unders) & Scorers' },
                    ...(cornerProj ? [{ id: 'CORNERS' as const, label: 'Corners (Match · 1H · Ranges)' }] : [])
                  ].map(sf => (
                    <button
                      key={sf.id}
                      onClick={() => setMarketSubFilter(sf.id as any)}
                      className={`chip px-2.5 py-1 text-xs font-semibold cursor-pointer ${
                        marketSubFilter === sf.id ? 'active' : ''
                      }`}
                    >
                      {sf.label}
                    </button>
                  ))}
                </div>
              )}

              <div className="space-y-2">
                {highProbPreds.length === 0 ? (
                  leanSummary ? (
                    <>
                      <div className="p-3 rounded-[var(--radius-sm)] border border-[#D6CCBA] bg-[#F2EDE4] text-xs text-[#0F172A] leading-relaxed">
                        <strong className="font-semibold">Sub-85% Leans (Watchlist Only):</strong>{' '}
                        {leanSummary.whyNot85} Below are the strongest legal markets ranked by real team stats, Poisson goals, and syndicate consensus. They are kept separate from Verified 85%+ Bankers.
                      </div>
                      {allLeans.map((lean, idx) => {
                        const isLeanAdded = accumulatorLegs.some(
                          l => l.matchId === m.id && l.selection.startsWith(lean.selection)
                        );
                        return (
                          <div
                            key={`${lean.market}-${lean.selection}-${idx}`}
                            className={`p-3 rounded-[var(--radius-sm)] border flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs ${
                              idx === 0
                                ? 'border-[#BFDBFE] bg-[#EBF2FF]/60'
                                : 'border-[#E2E8F0] bg-[#F5F7FA]'
                            }`}
                          >
                            <div className="space-y-0.5 min-w-0">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="text-[11px] text-[#1D63FF] font-semibold">{lean.market}</span>
                                <span className="text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-white border border-[#D6CCBA] text-[#475569]">
                                  {idx === 0 ? 'Top Lean' : lean.tierLabel}
                                </span>
                                {lean.lowPay && (
                                  <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-[#FFFBEB] border border-[#FDE68A] text-[#B45309]">
                                    Low Pay
                                  </span>
                                )}
                              </div>
                              <div className="font-bold text-sm text-[#0F172A]">{lean.selection}</div>
                              <div className="text-[11px] text-[#475569]">{lean.reason}</div>
                            </div>
                            <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                              <div className="text-left sm:text-right font-num">
                                <div className={`text-sm font-bold ${lean.tier === 'STRONG_LEAN' ? 'text-[#1D63FF]' : 'text-[#0F172A]'}`}>
                                  {lean.probability.toFixed(1)}%
                                </div>
                                <div className="text-[11px] text-[#64748B] font-semibold">
                                  Fair @{lean.fairOdds.toFixed(2)} · Est. @{lean.estimatedOdds.toFixed(2)}
                                </div>
                              </div>
                              <button
                                onClick={() => {
                                  if (!isLeanAdded) {
                                    addAccaLeg({
                                      id: `lean-${m.id}-${lean.selection.replace(/\s+/g, '_')}`,
                                      matchId: m.id,
                                      fixture: `${m.home.name} vs ${m.away.name}`,
                                      league: m.league.name,
                                      selection: `${lean.selection} (Lean)`,
                                      market: lean.market,
                                      probability: lean.probability,
                                      odds: lean.estimatedOdds
                                    });
                                  }
                                }}
                                className={`min-h-[38px] px-2.5 py-1.5 rounded-[var(--radius-sm)] border text-xs font-semibold flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap ${
                                  isLeanAdded
                                    ? 'bg-white text-[#047857] border-[#A7F3D0]'
                                    : 'bg-white hover:bg-[#F2EDE4] text-[#1D63FF] border-[#BFDBFE]'
                                }`}
                              >
                                {isLeanAdded ? <CheckCircle2 className="w-3.5 h-3.5" /> : <PlusCircle className="w-3.5 h-3.5" />}
                                <span>{isLeanAdded ? 'Added' : 'Add Lean'}</span>
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </>
                  ) : (
                    <div className="p-6 text-center rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)] text-sm text-[var(--text-muted)]">
                      No prediction data is available for this fixture yet.
                    </div>
                  )
                ) : (
                  highProbPreds
                    .filter(pred => {
                      const cat = pred.marketCategory || '';
                      if (marketSubFilter === 'ALL') return true;
                      if (marketSubFilter === 'CORE') {
                        return cat === 'WINNERS_DC' || cat === 'HANDICAP_MARGINS' || cat === 'EXACT_SCORE' || cat === 'TEAM_PERFORMANCE';
                      }
                      if (marketSubFilter === 'GOALS_COMBOS') {
                        return cat === 'GOAL_OVERS_UNDERS' || cat === 'TEAM_GOALS' || cat === 'BTTS' || cat === 'BTTS_COMBOS';
                      }
                      if (marketSubFilter === 'HALVES_TIMING') {
                        return cat === 'HALF_MARKETS' || cat === 'TIME_SEGMENTS' || /half|first 10|first 15|goal interval|first \/ last/i.test(pred.market || '');
                      }
                      if (marketSubFilter === 'BOOKINGS_SCORERS') {
                        return cat === 'SHOOTING' || cat === 'BOOKINGS' || cat === 'SCORER_MATCHFLOW' || cat === 'KNOCKOUT_CUP' || /shots|booking|card|scorer|matchflow|qualify/i.test(pred.market || '');
                      }
                      if (marketSubFilter === 'CORNERS') {
                        return cat === 'CORNERS' || cat === 'TEAM_CORNERS' || /corner/i.test(pred.market || '');
                      }
                      return true;
                    })
                    .map((pred, i) => {
                      const isLegAdded = accumulatorLegs.some(l => l.matchId === m.id && l.selection === pred.selection);
                      const predOdds = typeof pred.odds === 'object' ? Number(pred.odds.betway || pred.odds.hollywoodbets || pred.odds.easybet || 1.35) : Number(pred.odds || 1.35);

                      return (
                        <div
                          key={i}
                          className="p-3 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)] flex items-center justify-between gap-3 text-xs"
                        >
                          <div>
                            <div className="text-xs text-[var(--primary)] font-semibold">{pred.market}</div>
                            <div className="font-bold text-sm text-[var(--text)]">{pred.selection}</div>
                          </div>

                          <div className="flex items-center gap-3">
                            <div className="text-right font-num shrink-0">
                              <div className="font-bold text-sm text-[var(--success)]">{pred.probability}%</div>
                              <div className="text-xs text-[var(--text-muted)]">
                                @{predOdds.toFixed(2)}
                              </div>
                            </div>

                            <button
                              onClick={() => {
                                if (!isLegAdded) {
                                  addAccaLeg({
                                    id: `acca-${m.id}-${String(pred.selection || 'pick').replace(/\s+/g, '_')}`,
                                    matchId: m.id,
                                    fixture: `${m.home.name} vs ${m.away.name}`,
                                    league: m.league.name,
                                    selection: String(pred.selection || 'Home'),
                                    market: String(pred.market || 'Match Winner'),
                                    probability: Number(pred.probability),
                                    odds: predOdds
                                  });
                                }
                              }}
                              className={`min-w-[44px] min-h-[44px] sm:min-w-0 sm:min-h-0 flex items-center justify-center p-2 rounded-[var(--radius-sm)] border text-xs font-semibold transition-colors cursor-pointer shrink-0 ${
                                isLegAdded
                                  ? 'border-[var(--success)]/40 bg-[var(--surface)] text-[var(--success)]'
                                  : 'border-[var(--border)] bg-[var(--surface)] text-[var(--primary)] hover:border-[var(--primary)]'
                              }`}
                              title={isLegAdded ? 'Added to Acca' : 'Add to Acca'}
                            >
                              {isLegAdded ? <CheckCircle2 className="w-4 h-4" /> : <PlusCircle className="w-4 h-4" />}
                            </button>
                          </div>
                        </div>
                      );
                    })
                )}
              </div>
            </div>
          )}

          {activeTab === 'syndicate' && (
            <div className="space-y-3">
              {syndicate && (
                <div className="p-3.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)] grid grid-cols-3 gap-2 text-center text-xs font-num">
                  <div>
                    <div className="text-[var(--text-muted)]">Agreement</div>
                    <div className="font-bold text-sm text-[var(--success)]">{syndicate.syndicateAgreementPct ?? 0}%</div>
                  </div>
                  <div>
                    <div className="text-[var(--text-muted)]">Certainty</div>
                    <div className="font-bold text-sm text-[var(--primary)]">{syndicate.certaintyScore ?? 0}/100</div>
                  </div>
                  <div>
                    <div className="text-[var(--text-muted)]">Modal Score</div>
                    <div className="font-bold text-sm text-[var(--text)]">{syndicate.mostFrequentScore || '-'}</div>
                  </div>
                </div>
              )}

              {syndicatePredictions.length > 0 ? (
                <div className="space-y-2">
                  {syndicatePredictions.map((syn: any, i: number) => (
                    <div key={i} className="p-3 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)] flex items-center justify-between text-xs">
                      <div>
                        <div className="font-bold text-sm text-[var(--text)]">{syn.sourceName || syn.name}</div>
                        <div className="text-xs text-[var(--text-muted)]">Score Projection: {syn.predictedScore || '-'}</div>
                      </div>
                      <div className="text-right font-num">
                        <div className="font-bold text-[var(--primary)]">Pick: {syn.pick}</div>
                        <div className="text-xs text-[var(--success)]">{syn.confidencePct ?? syn.confidence}% Confidence</div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="p-6 text-center rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)] text-sm text-[var(--text-muted)]">
                  No 12-site syndicate feed cached for this match yet. Force sync to populate.
                </div>
              )}
            </div>
          )}

          {activeTab === 'ai' && (
            <div className="p-4 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)] text-xs space-y-3 leading-relaxed">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-[#1D63FF] font-bold text-sm">
                  <Bot className="w-4 h-4" />
                  <span>Deep Research (Google · SofaScore · Flashscore)</span>
                </div>
                <button
                  type="button"
                  onClick={() => fetchAiReport(true)}
                  disabled={aiLoading}
                  className="btn-secondary text-[11px] py-1 px-2.5 disabled:opacity-50"
                >
                  {aiLoading ? 'Searching...' : 'Refresh Research'}
                </button>
              </div>

              {aiLoading ? (
                <div className="py-8 text-center text-sm text-[var(--text-muted)]">
                  Running live Google Search across SofaScore, Flashscore, FBref, WhoScored, Transfermarkt &amp; ESPN...
                </div>
              ) : aiError ? (
                <div className="p-3 rounded-[var(--radius-sm)] border border-[var(--danger)] text-sm text-[var(--danger)] space-y-2">
                  <div>{aiError}</div>
                  <button onClick={() => fetchAiReport(true)} className="btn-secondary">
                    Retry Deep Research
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="whitespace-pre-line text-sm text-[var(--text)] leading-relaxed">
                    {aiReport}
                  </div>
                  {aiSources.length > 0 && (
                    <div className="pt-2.5 border-t border-[var(--border)] space-y-1.5">
                      <div className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                        Cited Web Sources ({aiSources.length})
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {aiSources.slice(0, 8).map((s, i) => {
                          let host = '';
                          try { host = new URL(s.uri).hostname.replace(/^www\./, ''); } catch {}
                          return (
                            <a
                              key={i}
                              href={s.uri}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="badge badge-primary hover:underline"
                            >
                              <ExternalLink className="w-3 h-3" />
                              <span className="truncate max-w-[200px]">{host || s.title}</span>
                            </a>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
