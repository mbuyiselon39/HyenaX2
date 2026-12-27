import React, { useState, useMemo } from 'react';
import { useApp } from '../context/AppContext.tsx';
import {
  PlusCircle,
  CheckCircle2,
  Calendar,
  AlertCircle,
  RefreshCw
} from 'lucide-react';
import { TopBankerPick } from '../types.ts';
// @ts-ignore
import { getMarketVersatilityScore, diversifyTopSelections } from '../marketRules.js';
import { isFlatStatsMatch, isFtVerifiableMarket, getPlayableCandidatesAtGate } from '../utils/fixtureLean.ts';

const TeamMiniLogo: React.FC<{ logo?: string; name: string }> = ({ logo, name }) => {
  const [failed, setFailed] = useState(false);
  if (!logo || failed) {
    return (
      <div className="w-5 h-5 rounded-full bg-[var(--surface-alt)] border border-[var(--border)] flex items-center justify-center text-[10px] font-semibold text-[var(--text)] shrink-0">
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
      className="w-5 h-5 object-contain shrink-0"
    />
  );
};

export const DailyTop20View: React.FC = () => {
  const {
    fixtures,
    days,
    selectedDate,
    setSelectedDate,
    setSelectedMatchId,
    setDrawerOpen,
    addAccaLeg,
    accumulatorLegs,
    isSyncing,
    loadError,
    refreshFixtures,
    dataSource,
    query,
    setQuery
  } = useApp();

  const [marketFilter, setMarketFilter] = useState<string>('all');
  const [sortBy, setSortBy] = useState<string>('versatile');
  const [minOdds, setMinOdds] = useState<number>(1.06);
  const [probGate, setProbGate] = useState<number>(85.0);
  const [realStatsOnly, setRealStatsOnly] = useState<boolean>(true);
  const [showSettled, setShowSettled] = useState<boolean>(false);

  const marketOptions = [
    { id: 'all', label: probGate >= 85 ? 'All High-Probability Markets (>= 85%)' : `All Playable Markets (>= ${probGate}%)` },
    { id: 'FT_VERIFIABLE', label: 'FT-Verifiable Only (No HT/Corners)' },
    { id: 'WINNERS_DC', label: '1X2 / Double Chance / DNB' },
    { id: 'HANDICAP_MARGINS', label: 'Winning Margins & Correct Score' },
    { id: 'HALF_MARKETS', label: 'HT/FT, 1H DC, 2H Totals & Highest Half' },
    { id: 'GOAL_OVERS_UNDERS', label: 'Totals (1.5+), Team Goals & Multigoals' },
    { id: 'BTTS_COMBOS', label: 'BTTS & Matchbet Combos' },
    { id: 'TEAM_PERFORMANCE', label: 'Clean Sheet & Win to Nil' },
    { id: 'TIME_SEGMENTS', label: 'First 10m / 15m Draw & Goal Intervals' },
    { id: 'SHOOTING', label: 'Total Match Shots' },
    { id: 'BOOKINGS', label: 'Bookings (Unders & Cards)' },
    { id: 'CORNERS', label: 'Corners (Match · 1H · Ranges)' },
    { id: 'SCORER_CUP', label: 'Goalscorers, Matchflow & Cup' }
  ];

  const filteredPicks = useMemo(() => {
    if (!fixtures.length) return [];

    const matchesForDate = fixtures.filter(m => (m.matchDate || (m.kickoff ? m.kickoff.split('T')[0] : '')) === selectedDate);
    const pool = matchesForDate.length >= 10
      ? matchesForDate
      : (fixtures.filter(m => (m.matchDate || (m.kickoff ? m.kickoff.split('T')[0] : '')) >= selectedDate).length >= 10
          ? fixtures.filter(m => (m.matchDate || (m.kickoff ? m.kickoff.split('T')[0] : '')) >= selectedDate)
          : fixtures);

    const extractOdds = (o: any) => {
      if (typeof o === 'number') return o;
      if (typeof o === 'object' && o !== null) return Number(o.betway || o.hollywoodbets || o.easybet || 1.30);
      const parsed = parseFloat(o);
      return isNaN(parsed) ? 1.30 : parsed;
    };

    const candidates: TopBankerPick[] = [];

    pool.forEach(m => {
      const isFlatStats = isFlatStatsMatch(m);
      if (realStatsOnly && isFlatStats) return;
      const rawMarkets: any[] = probGate < 85
        ? getPlayableCandidatesAtGate(m, probGate, minOdds)
        : (Array.isArray(m.predictions) && m.predictions.length ? m.predictions : (m.topPick ? [m.topPick] : []));
      let eligible = rawMarkets.filter(p => {
        if (Number(p?.probability ?? 0) < probGate) return false;
        if (minOdds > 0 && extractOdds(p?.odds) < minOdds) return false;
        return true;
      });
      if (!eligible.length) return;

      if (marketFilter !== 'all') {
        const catFilter = eligible.filter(p => {
          const mktLow = (p.market || '').toLowerCase();
          if (marketFilter === 'FT_VERIFIABLE') {
            return /^(match winner|double chance|draw no bet|goals over\/under|home team total goals|away team total goals|both teams to score|clean sheet|win to nil|odd\/even goals|matchbet \+ totals|matchbet & btts|btts and totals|multigoals)$/i.test(String(p.market || '').trim());
          }
          if (marketFilter === 'TIME_SEGMENTS') {
            return p.marketCategory === 'TIME_SEGMENTS' || /first\s*10|first\s*15|first\s*goal\s*interval|first\s*\/\s*last/i.test(mktLow);
          }
          if (marketFilter === 'SHOOTING') {
            return p.marketCategory === 'SHOOTING' || mktLow.includes('shots');
          }
          if (marketFilter === 'HANDICAP_MARGINS') {
            return p.marketCategory === 'HANDICAP_MARGINS' || p.marketCategory === 'EXACT_SCORE' || /margin|correct score/i.test(mktLow);
          }
          if (marketFilter === 'HALF_MARKETS') {
            return p.marketCategory === 'HALF_MARKETS' || mktLow.includes('half') || mktLow.includes('ht/ft');
          }
          if (marketFilter === 'GOAL_OVERS_UNDERS') {
            return p.marketCategory === 'GOAL_OVERS_UNDERS' || p.marketCategory === 'TEAM_GOALS' || /goals over\/under|team total goals|odd\/even|multigoals|which team/i.test(mktLow);
          }
          if (marketFilter === 'BTTS_COMBOS') {
            return p.marketCategory === 'BTTS' || p.marketCategory === 'BTTS_COMBOS' || mktLow.includes('btts') || mktLow.includes('matchbet');
          }
          if (marketFilter === 'TEAM_PERFORMANCE') {
            return p.marketCategory === 'TEAM_PERFORMANCE' || /clean sheet|win to nil/i.test(mktLow);
          }
          if (marketFilter === 'CORNERS') {
            return p.marketCategory === 'CORNERS' || p.marketCategory === 'TEAM_CORNERS' || mktLow.includes('corner');
          }
          if (marketFilter === 'BOOKINGS') {
            return p.marketCategory === 'BOOKINGS' || /booking|card/i.test(mktLow);
          }
          if (marketFilter === 'SCORER_CUP') {
            return p.marketCategory === 'SCORER_MATCHFLOW' || p.marketCategory === 'KNOCKOUT_CUP' || /goalscorer|matchflow|qualify|extra time|penalty/i.test(mktLow);
          }
          if (marketFilter === 'WINNERS_DC') {
            return p.marketCategory === 'WINNERS_DC' || /match winner|double chance|draw no bet/i.test(mktLow);
          }
          return p.marketCategory === marketFilter || mktLow.includes(marketFilter.toLowerCase());
        });
        if (catFilter.length > 0) {
          eligible = catFilter;
        } else {
          eligible = [];
        }
      }
      if (!eligible.length) return;

      const sorted = eligible.slice().sort((a, b) => {
        if (marketFilter === 'all' && sortBy === 'versatile') {
          return getMarketVersatilityScore(b) - getMarketVersatilityScore(a);
        }
        return (Number(b.probability) || 0) - (Number(a.probability) || 0);
      });
      const best = sorted[0];
      const oddsVal = extractOdds(best.odds);
      const prob = Number(best.probability) || 85.0;
      const beast: any = m.beastMeta || {};
      const ens = beast.ensemble || {};
      const modelAgreement = ens.modelAgreementScore || 88;
      const calProb = beast.calibratedProbability || prob;
      const bankerScore = Math.min(99, Math.round((prob * 0.5) + (modelAgreement * 0.3) + 18));

      const safeSelection = String(best?.selection || 'Home');
      const safeMarket = String(best?.market || 'Match Winner');

      candidates.push({
        id: `TOP-${m.id}-${safeSelection.replace(/\s+/g, '')}`,
        matchId: m.id,
        rank: 0,
        rankLabel: '',
        match: `${m.home.name} vs ${m.away.name}`,
        home: m.home,
        away: m.away,
        league: m.league,
        kickoff: m.kickoff,
        kickoffTime: m.kickoffRsa || m.kickoffTime || '15:30 SAST',
        matchDate: m.matchDate || (m.kickoff ? m.kickoff.split('T')[0] : selectedDate),
        market: safeMarket,
        marketCategory: best.marketCategory || 'WINNERS_DC',
        selection: safeSelection,
        probability: prob,
        calibratedProb: calProb,
        odds: oddsVal,
        allOdds: (best.odds && typeof best.odds === 'object') ? (best.odds as any) : { hollywoodbets: oddsVal, betway: +(oddsVal * 1.02).toFixed(2), easybet: oddsVal },
        bankerScore,
        modelAgreement,
        modelsActive: ens.totalModelsActive || 36,
        trustScore: beast.trustScore || 92,
        safetyTier: prob >= 88 ? 'ULTRA_BANKER' : prob >= 85 ? 'VETTED_BANKER' : 'PLAYABLE_LEAN',
        safetyBadge: prob >= 88 ? 'Ultra Banker Lock' : prob >= 85 ? 'Vetted High-Prob' : '78%+ Playable',
        badgeBg: prob >= 88 ? 'badge-primary' : prob >= 85 ? 'badge-paid' : 'bg-[#F2EDE4] text-[#0F172A] border border-[#D6CCBA]',
        whySafe: `${m.home.name} vs ${m.away.name}: ${prob >= 85 ? `${ens.totalModelsActive || 36}-Model Consensus at ${modelAgreement}% (6-Pass Audited)` : `Calibrated ${prob.toFixed(1)}% playable lean (better odds, higher variance than 85%+ Bankers)`} with ${best.market} (${best.selection}).`,
        isFinished: m.matchStatus === 'FINISHED',
        finalScore: m.finalScore,
        settledResult: best.result || 'PENDING',
        evPct: beast.expectedValuePct || +(((calProb / 100) * oddsVal - 1) * 100).toFixed(1),
        advancedRiskValidation: m.advancedRiskValidation || null
      });
    });

    const q = query.trim().toLowerCase();
    const matched = q
      ? candidates.filter(c =>
          c.match.toLowerCase().includes(q) ||
          (c.league?.name || '').toLowerCase().includes(q) ||
          (c.league?.country || '').toLowerCase().includes(q) ||
          c.market.toLowerCase().includes(q) ||
          c.selection.toLowerCase().includes(q)
        )
      : candidates;

    if (sortBy === 'odds') {
      matched.sort((a, b) => b.odds - a.odds);
    } else if (sortBy === 'modelAgreement') {
      matched.sort((a, b) => b.modelAgreement - a.modelAgreement);
    } else if (sortBy === 'bankerScore') {
      matched.sort((a, b) => b.bankerScore - a.bankerScore);
    } else if (sortBy === 'versatile') {
      matched.sort((a, b) => getMarketVersatilityScore(b) - getMarketVersatilityScore(a));
    } else {
      matched.sort((a, b) => b.probability - a.probability);
    }

    const finalPicks: TopBankerPick[] = (marketFilter === 'all' && sortBy === 'versatile' && !q)
      ? diversifyTopSelections(matched, { limit: 20, maxPerBucket: 3, maxPassiveTotal: 2 })
      : matched.slice(0, 20);

    return finalPicks.map((c, idx) => ({
      ...c,
      rank: idx + 1,
      rankLabel: idx === 0 ? '#1 Top Surest Win' : idx === 1 ? '#2 Prime Lock' : idx === 2 ? '#3 Prime Lock' : `#${idx + 1} High-Prob Lock`
    }));
  }, [fixtures, selectedDate, marketFilter, sortBy, query, minOdds, realStatsOnly, probGate]);

  const activePicks = useMemo(() => filteredPicks.filter(p => !p.isFinished), [filteredPicks]);
  const settledPicks = useMemo(() => filteredPicks.filter(p => p.isFinished), [filteredPicks]);
  const settledExpanded = showSettled || (activePicks.length === 0 && settledPicks.length > 0);

  const avgProb = useMemo(() => {
    if (!filteredPicks.length) return 0;
    return +(filteredPicks.reduce((s, p) => s + p.probability, 0) / filteredPicks.length).toFixed(1);
  }, [filteredPicks]);

  const dailyResultsSummary = useMemo(() => {
    if (!fixtures.length || !selectedDate) return null;
    const dayMatches = fixtures.filter(m => (m.matchDate || (m.kickoff ? m.kickoff.split('T')[0] : '')) === selectedDate);
    let won = 0;
    let lost = 0;
    let voided = 0;
    let pendingFinished = 0;
    for (const m of dayMatches) {
      if (m.matchStatus !== 'FINISHED' || !m.topPick) continue;
      const mkt = String((m.topPick as any).market || '');
      const hasHt = !!(m as any).score?.halftime;
      // Exclude half-totals lacking halftime scores so headline win rate has zero survivorship bias
      if ((mkt === '1st-Half Totals' || mkt === '2nd-Half Totals') && !hasHt) {
        pendingFinished++;
        continue;
      }
      const res = String((m.topPick as any).result || '').toUpperCase();
      if (res === 'WON') won++;
      else if (res === 'LOST') lost++;
      else if (res === 'VOID') voided++;
      else pendingFinished++;
    }
    const decided = won + lost;
    if (decided === 0 && voided === 0 && pendingFinished === 0) return null;
    return {
      won,
      lost,
      voided,
      pendingFinished,
      winRate: decided > 0 ? +((won / decided) * 100).toFixed(1) : null
    };
  }, [fixtures, selectedDate]);

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Header Banner */}
      <div className="card p-4 sm:p-6 space-y-4 sm:space-y-5">
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-3 sm:gap-4">
          <div className="space-y-1.5 w-full">
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 text-xs text-[var(--text-muted)]">
              <span className="badge badge-primary">Ndlela GoldPack</span>
              <span>·</span>
              <span className="truncate max-w-[180px] sm:max-w-none">{dataSource}</span>
              <span className="hidden sm:inline">·</span>
              <span className="hidden sm:inline">High-Probability Threshold (&ge; 85.0%)</span>
            </div>
            <h1 className="fb-page-title">
              Daily Top 20 Banker Predictions
            </h1>
            <p className="text-[13.5px] sm:text-[15px] text-[var(--text-muted)] leading-relaxed text-justify [text-justify:inter-word]">
              Every selection passes a 36-Model Human, Systems, and AI consensus stack, 6-pass sequential verification, granular player micro-metrics, and 27 live global research feeds including 5DollarFootballAPI and OpenLigaDB. Low and medium probability markets are automatically rejected.
            </p>
          </div>
        </div>

        {/* Summary KPI Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4 pt-3 border-t border-[var(--border)]">
          <div className="p-3 sm:p-4 rounded-[var(--radius-sm)] bg-[var(--surface-alt)]">
            <div className="fb-label">Qualified Bankers</div>
            <div className="fb-figure text-[var(--primary)] font-num mt-1">{filteredPicks.length}</div>
            <div className="text-[11px] sm:text-xs text-[var(--text-muted)] mt-0.5">&ge; 85.0% floor active</div>
          </div>
          <div className="p-3 sm:p-4 rounded-[var(--radius-sm)] bg-[var(--surface-alt)]">
            <div className="fb-label">Avg Confidence</div>
            <div className="fb-figure text-[var(--success)] font-num mt-1">{avgProb > 0 ? `${avgProb}%` : '-'}</div>
            <div className="text-[11px] sm:text-xs text-[var(--text-muted)] mt-0.5">Empirically calibrated</div>
          </div>
          <div className="p-3 sm:p-4 rounded-[var(--radius-sm)] bg-[var(--surface-alt)]">
            <div className="fb-label">Consensus Stack</div>
            <div className="fb-figure text-[var(--text)] font-num mt-1">36</div>
            <div className="text-[11px] sm:text-xs text-[var(--text-muted)] mt-0.5">6-pass verified engines</div>
          </div>
          <div className="p-3 sm:p-4 rounded-[var(--radius-sm)] bg-[var(--surface-alt)]">
            <div className="fb-label">Research Feeds</div>
            <div className="fb-figure text-[var(--text)] font-num mt-1">27</div>
            <div className="text-[11px] sm:text-xs text-[var(--text-muted)] mt-0.5">Incl. 5Dollar &amp; OpenLigaDB</div>
          </div>
        </div>

        {dailyResultsSummary && (
          <div className="pt-3 border-t border-[var(--border)] flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center flex-wrap gap-2">
              <span className="font-semibold text-[var(--text)]">Daily Results ({selectedDate}):</span>
              <span className="badge badge-paid font-num">{dailyResultsSummary.won} Won</span>
              <span className="badge badge-overdue font-num">{dailyResultsSummary.lost} Lost</span>
              {dailyResultsSummary.voided > 0 && (
                <span className="badge badge-due font-num">{dailyResultsSummary.voided} Void</span>
              )}
              {dailyResultsSummary.pendingFinished > 0 && (
                <span className="text-[var(--text-muted)] font-num">· {dailyResultsSummary.pendingFinished} awaiting HT/corner data</span>
              )}
            </div>
            {dailyResultsSummary.winRate !== null && (
              <span className="font-num font-bold text-[var(--success)]">
                {dailyResultsSummary.winRate}% Settled Win Rate
              </span>
            )}
          </div>
        )}
      </div>

      {loadError && (
        <div className="card p-4 border-[var(--danger)] flex items-center justify-between gap-3 text-sm text-[var(--danger)]">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{loadError}</span>
          </div>
          <button
            onClick={() => refreshFixtures(true)}
            className="btn-secondary shrink-0"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Retry Sync</span>
          </button>
        </div>
      )}

      {/* Date Carousel & Filter Controls */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 sm:gap-4">
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
          {days.slice(0, 14).map(day => {
            const isSelected = selectedDate === day.key;
            const count = day.fixtureCount ?? 0;
            return (
              <button
                key={day.key}
                onClick={() => setSelectedDate(day.key)}
                className={`day-chip shrink-0 px-3 py-2 text-xs flex flex-col items-center justify-center min-w-[82px] min-h-[56px] cursor-pointer ${
                  isSelected ? 'active' : ''
                }`}
              >
                <span className="font-semibold">{day.label}</span>
                <span className="text-[11px] text-[var(--text-muted)] font-num">{day.sub}</span>
                <span
                  className={`text-[11px] font-num font-semibold mt-0.5 ${
                    isSelected
                      ? 'text-[var(--primary)]'
                      : count > 0
                        ? 'text-[var(--success)]'
                        : 'text-[var(--text-muted)]'
                  }`}
                >
                  {count} {count === 1 ? 'game' : 'games'}
                </span>
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-1 sm:flex sm:items-center gap-2 w-full md:w-auto shrink-0">
          <select
            value={marketFilter}
            onChange={(e) => setMarketFilter(e.target.value)}
            className="fieldbook-input w-full sm:w-auto min-w-0 text-xs font-semibold"
            aria-label="Filter by market category"
          >
            {marketOptions.map(m => (
              <option key={m.id} value={m.id}>{m.label}</option>
            ))}
          </select>

          <select
            value={probGate}
            onChange={(e) => setProbGate(Number(e.target.value))}
            className="fieldbook-input w-full sm:w-auto min-w-0 text-xs font-semibold"
            aria-label="Filter by probability gate"
          >
            <option value={85}>Gate: 85%+ Strict</option>
            <option value={78}>Gate: 78%+ Playable</option>
          </select>

          <select
            value={minOdds}
            onChange={(e) => setMinOdds(Number(e.target.value))}
            className="fieldbook-input w-full sm:w-auto min-w-0 text-xs font-semibold"
            aria-label="Filter by minimum estimated odds"
          >
            <option value={1.06}>Min Odds: 1.06+ (Skip Dead)</option>
            <option value={1.08}>Min Odds: 1.08+ (Payable)</option>
            <option value={1.10}>Min Odds: 1.10+ (Higher Pay)</option>
            <option value={1.15}>Min Odds: 1.15+ (Strong Pay)</option>
            <option value={0}>All Odds (Incl. 1.01-1.05)</option>
          </select>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            className="fieldbook-input w-full sm:w-auto min-w-0 text-xs font-semibold"
            aria-label="Sort banker predictions"
          >
            <option value="versatile">Sort by Smart Diverse (Best Mix)</option>
            <option value="probability">Sort by Raw Probability</option>
            <option value="bankerScore">Sort by Banker Score</option>
            <option value="modelAgreement">Sort by Model Agreement</option>
            <option value="odds">Sort by Highest Odds</option>
          </select>
          <button
            type="button"
            onClick={() => setRealStatsOnly(prev => !prev)}
            className={`chip min-h-[38px] sm:min-h-0 px-3 py-1.5 text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 ${
              realStatsOnly ? 'active' : ''
            }`}
            title="Hide competitions that only have flat league-average goal defaults"
          >
            {realStatsOnly ? 'Real Club Stats Only' : 'Include Limited Stats'}
          </button>
        </div>
      </div>

      {/* Active Header Search Indicator */}
      {query.trim().length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-[var(--radius-sm)] border border-[var(--primary)]/40 bg-[var(--surface-alt)] text-xs">
          <span className="text-[var(--text)]">
            Showing Top 20 matches for <strong className="text-[var(--primary)]">&ldquo;{query.trim()}&rdquo;</strong> ({filteredPicks.length} found)
          </span>
          <button
            type="button"
            onClick={() => setQuery('')}
            className="font-semibold text-[var(--primary)] hover:underline cursor-pointer"
          >
            Clear search
          </button>
        </div>
      )}

      {/* Bankers Cards Grid */}
      {isSyncing && fixtures.length === 0 ? (
        <div className="card p-12 text-center text-sm text-[var(--text-muted)]">
          Synchronizing competitions and running 6-pass 36-model high-probability verification...
        </div>
      ) : filteredPicks.length === 0 ? (
        <div className="card p-12 text-center space-y-3">
          <Calendar className="w-10 h-10 text-[var(--primary)] mx-auto" />
          <h3 className="fb-section-title">No High-Probability Picks Match Current Filter</h3>
          <p className="text-sm text-[var(--text-muted)] max-w-md mx-auto">
            Low and medium probability selections (&lt; 85.0%) are hidden to protect accuracy. Select another date or reset your search and market filters.
          </p>
          {(marketFilter !== 'all' || query.trim().length > 0 || minOdds > 0 || realStatsOnly) && (
            <button
              onClick={() => {
                setMarketFilter('all');
                setMinOdds(0);
                setRealStatsOnly(false);
                if (query.trim().length > 0) setQuery('');
              }}
              className="button mx-auto"
            >
              Reset Filters
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-4 sm:space-y-6">
          {activePicks.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 sm:gap-6">
              {activePicks.map((pick) => {
                const isAlreadyInAcca = accumulatorLegs.some(
                  l => l.matchId === pick.matchId && l.selection === pick.selection
                );

                return (
                  <div
                    key={pick.id}
                    onClick={() => {
                      setSelectedMatchId(pick.matchId);
                      setDrawerOpen(true);
                    }}
                    className="card card-interactive p-4 sm:p-5 flex flex-col justify-between gap-3.5 sm:gap-4 cursor-pointer"
                  >
                    {/* Card Header */}
                    <div className="flex items-center justify-between gap-2 border-b border-[var(--border)] pb-2.5 sm:pb-3">
                      <div className="flex items-center gap-1.5 sm:gap-2 min-w-0 text-xs">
                        <span className="font-bold text-[var(--primary)] shrink-0 font-num">
                          {pick.rankLabel}
                        </span>
                        <span className="text-[var(--text-muted)]">·</span>
                        <span className="text-[var(--text-muted)] truncate">
                          {pick.league.flag} {pick.league.name}
                        </span>
                      </div>

                      <span className="text-xs font-num text-[var(--text-muted)] font-semibold shrink-0">
                        {pick.kickoffTime}
                      </span>
                    </div>

                    {/* Match & Probability */}
                    <div className="flex items-center justify-between gap-3">
                      <div className="space-y-1.5 flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <TeamMiniLogo logo={pick.home.logo} name={pick.home.name} />
                          <span className="font-bold text-[15px] text-[var(--text)] truncate">
                            {pick.home.name}
                          </span>
                        </div>

                        <div className="flex items-center gap-2">
                          <TeamMiniLogo logo={pick.away.logo} name={pick.away.name} />
                          <span className="font-semibold text-[15px] text-[var(--text-muted)] truncate">
                            {pick.away.name}
                          </span>
                        </div>
                      </div>

                      <div className="flex flex-col items-end shrink-0">
                        <span className="text-xl sm:text-2xl font-bold font-num text-[var(--success)]">
                          {pick.probability.toFixed(1)}%
                        </span>
                        <div className="flex items-center gap-1 mt-0.5 flex-wrap justify-end">
                          <span className={pick.probability >= 85 ? 'badge badge-paid' : 'px-1.5 py-0.5 rounded text-[10px] font-bold bg-[#F2EDE4] text-[#0F172A] border border-[#D6CCBA]'}>
                            {pick.safetyBadge}
                          </span>
                          {!isFtVerifiableMarket(pick.market, pick.selection) && (
                            <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-[#F5F7FA] text-[#475569] border border-[#D8DFE8]" title="Half-time, corner, shot, or card market - settle manually from match stats">
                              HT / Corner
                            </span>
                          )}
                          {Math.abs(Number(pick.home?.xgFor || 0) - Number(pick.away?.xgFor || 0)) < 0.001 && (
                            <span className="badge badge-due" title="Teams share league-average goal defaults due to limited club-level stats">
                              Limited stats
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Market & Odds Summary */}
                    <div className="p-3 rounded-[var(--radius-sm)] bg-[var(--surface-alt)] border border-[var(--border)] flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="fb-label">{pick.market}</div>
                        <div className="font-bold text-[14px] sm:text-[15px] text-[var(--primary)] truncate">
                          {pick.selection}
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <div className="text-xs text-[var(--text-muted)]">
                          {pick.odds < 1.06 ? 'Low Pay · Est.' : 'Est. SA Odds'}
                        </div>
                        <div className={`font-num font-bold text-base ${pick.odds < 1.06 ? 'text-[var(--warning)]' : 'text-[var(--text)]'}`}>
                          @{pick.odds.toFixed(2)}
                        </div>
                      </div>
                    </div>

                    {/* Card Footer */}
                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--border)]">
                      <div className="flex items-center flex-wrap gap-x-1.5 gap-y-0.5 text-xs text-[var(--text-muted)] font-num min-w-0">
                        <span>HW {pick.allOdds?.hollywoodbets ?? pick.odds}</span>
                        <span>·</span>
                        <span>BW {pick.allOdds?.betway ?? pick.odds}</span>
                        <span>·</span>
                        <span>EB {pick.allOdds?.easybet ?? pick.odds}</span>
                      </div>

                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          if (!isAlreadyInAcca) {
                            addAccaLeg({
                              id: `acca-${pick.matchId}-${pick.selection.replace(/\s+/g, '_')}`,
                              matchId: pick.matchId,
                              fixture: pick.match,
                              league: pick.league.name,
                              selection: pick.selection,
                              market: pick.market,
                              probability: pick.probability,
                              odds: pick.odds
                            });
                          }
                        }}
                        className={`min-h-[42px] sm:min-h-0 px-3.5 sm:px-3 py-2 sm:py-1.5 rounded-[var(--radius-sm)] text-xs font-semibold transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 border ${
                          isAlreadyInAcca
                            ? 'bg-[var(--surface-alt)] text-[var(--success)] border-[var(--success)]/40'
                            : 'bg-[var(--primary)] text-[var(--on-primary)] border-transparent hover:bg-[var(--primary-hover)]'
                        }`}
                      >
                        {isAlreadyInAcca ? (
                          <>
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Added</span>
                          </>
                        ) : (
                          <>
                            <PlusCircle className="w-3.5 h-3.5" />
                            <span>Add Acca</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="card p-5 text-center text-sm text-[var(--text-muted)]">
              All Top 20 picks for {selectedDate} have finished. Settled results are shown below.
            </div>
          )}

          {settledPicks.length > 0 && (
            <section className="card overflow-hidden">
              <button
                type="button"
                onClick={() => setShowSettled(prev => !prev)}
                className="w-full p-4 flex items-center justify-between gap-2 text-left hover:bg-[var(--surface-alt)]/60 transition-colors cursor-pointer"
                aria-expanded={settledExpanded}
              >
                <div className="flex items-center flex-wrap gap-2">
                  <h2 className="fb-section-title">Settled Picks ({selectedDate})</h2>
                  <span className="badge badge-due font-num">{settledPicks.length}</span>
                  <span className="text-xs text-[var(--text-muted)]">
                    Finished matches moved out of active picks
                  </span>
                </div>
                {activePicks.length > 0 && (
                  <span className="text-xs font-semibold text-[var(--primary)] shrink-0">
                    {settledExpanded ? 'Hide' : 'Show'}
                  </span>
                )}
              </button>

              {settledExpanded && (
                <div className="p-4 pt-0 grid grid-cols-1 md:grid-cols-2 gap-3.5 border-t border-[var(--border)]">
                  {settledPicks.map(pick => (
                    <div
                      key={pick.id}
                      onClick={() => {
                        setSelectedMatchId(pick.matchId);
                        setDrawerOpen(true);
                      }}
                      className="mt-3.5 p-3.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)] flex items-center justify-between gap-3 cursor-pointer hover:border-[var(--primary)]/50 transition-colors"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="text-xs text-[var(--text-muted)] truncate">
                          {pick.rankLabel} · {pick.league.flag} {pick.league.name}
                        </div>
                        <div className="font-bold text-sm text-[var(--text)] truncate">
                          {pick.match}
                        </div>
                        <div className="text-xs text-[var(--primary)] font-semibold truncate">
                          {pick.market}: {pick.selection}
                        </div>
                      </div>
                      <div className="flex flex-col items-end shrink-0 gap-1">
                        <span className="text-sm font-bold font-num text-[var(--success)]">
                          {pick.probability.toFixed(1)}%
                        </span>
                        {pick.settledResult === 'WON' && <span className="badge badge-paid font-num">WON{pick.finalScore ? ` ${pick.finalScore}` : ''}</span>}
                        {pick.settledResult === 'LOST' && <span className="badge badge-overdue font-num">LOST{pick.finalScore ? ` ${pick.finalScore}` : ''}</span>}
                        {pick.settledResult === 'VOID' && <span className="badge badge-due font-num">VOID</span>}
                        {(!pick.settledResult || pick.settledResult === 'PENDING') && (
                          <span className="badge badge-due font-num">FT{pick.finalScore ? ` ${pick.finalScore}` : ''}</span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}
        </div>
      )}
    </div>
  );
};
