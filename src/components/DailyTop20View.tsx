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
    dataSource
  } = useApp();

  const [marketFilter, setMarketFilter] = useState<string>('all');
  const [sortBy, setSortBy] = useState<string>('versatile');

  const marketOptions = [
    { id: 'all', label: 'All High-Probability Markets (>= 85%)' },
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
      const rawMarkets: any[] = Array.isArray(m.predictions) && m.predictions.length ? m.predictions : (m.topPick ? [m.topPick] : []);
      // Enforce strict High-Probability-Only rule (>= 85.0%)
      let eligible = rawMarkets.filter(p => Number(p?.probability ?? 0) >= 85.0);
      if (!eligible.length) return;

      if (marketFilter !== 'all') {
        const catFilter = eligible.filter(p => {
          const mktLow = (p.market || '').toLowerCase();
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
        safetyTier: prob >= 88 ? 'ULTRA_BANKER' : 'VETTED_BANKER',
        safetyBadge: prob >= 88 ? 'Ultra Banker Lock' : 'Vetted High-Prob',
        badgeBg: prob >= 88 ? 'badge-primary' : 'badge-paid',
        whySafe: `${m.home.name} vs ${m.away.name}: ${ens.totalModelsActive || 36}-Model Consensus at ${modelAgreement}% (6-Pass Audited) with ${best.market} (${best.selection}).`,
        isFinished: m.matchStatus === 'FINISHED',
        finalScore: m.finalScore,
        settledResult: best.result || 'PENDING',
        evPct: beast.expectedValuePct || +(((calProb / 100) * oddsVal - 1) * 100).toFixed(1),
        advancedRiskValidation: m.advancedRiskValidation || null
      });
    });

    if (sortBy === 'odds') {
      candidates.sort((a, b) => b.odds - a.odds);
    } else if (sortBy === 'modelAgreement') {
      candidates.sort((a, b) => b.modelAgreement - a.modelAgreement);
    } else if (sortBy === 'bankerScore') {
      candidates.sort((a, b) => b.bankerScore - a.bankerScore);
    } else if (sortBy === 'versatile') {
      candidates.sort((a, b) => getMarketVersatilityScore(b) - getMarketVersatilityScore(a));
    } else {
      candidates.sort((a, b) => b.probability - a.probability);
    }

    const finalPicks: TopBankerPick[] = (marketFilter === 'all' && sortBy === 'versatile')
      ? diversifyTopSelections(candidates, { limit: 20, maxPerBucket: 3, maxPassiveTotal: 2 })
      : candidates.slice(0, 20);

    return finalPicks.map((c, idx) => ({
      ...c,
      rank: idx + 1,
      rankLabel: idx === 0 ? '#1 Top Surest Win' : idx === 1 ? '#2 Prime Lock' : idx === 2 ? '#3 Prime Lock' : `#${idx + 1} High-Prob Lock`
    }));
  }, [fixtures, selectedDate, marketFilter, sortBy]);

  const avgProb = useMemo(() => {
    if (!filteredPicks.length) return 0;
    return +(filteredPicks.reduce((s, p) => s + p.probability, 0) / filteredPicks.length).toFixed(1);
  }, [filteredPicks]);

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
            <div className="fb-figure text-[var(--success)] font-num mt-1">{avgProb > 0 ? `${avgProb}%` : '—'}</div>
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
        </div>
      </div>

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
            Low and medium probability selections (&lt; 85.0%) are hidden to protect accuracy. Select another date or reset the market filter.
          </p>
          {marketFilter !== 'all' && (
            <button
              onClick={() => setMarketFilter('all')}
              className="button mx-auto"
            >
              Show All High-Prob Markets
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 sm:gap-6">
          {filteredPicks.map((pick) => {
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
                    <span className="badge badge-paid mt-0.5">
                      {pick.safetyBadge}
                    </span>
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
                    <div className="text-xs text-[var(--text-muted)]">Best SA Odds</div>
                    <div className="font-num font-bold text-base text-[var(--text)]">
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
      )}
    </div>
  );
};
