import React, { useState, useMemo } from 'react';
import { useApp } from '../context/AppContext.tsx';
import {
  PlusCircle,
  CheckCircle2,
  Zap
} from 'lucide-react';
import { isFlatStatsMatch, isFtVerifiableMarket, getPlayableCandidatesAtGate } from '../utils/fixtureLean.ts';

const TeamMiniLogo: React.FC<{ logo?: string; name: string }> = ({ logo, name }) => {
  const [failed, setFailed] = useState(false);
  if (!logo || failed) {
    return (
      <div className="w-5 h-5 rounded-full bg-[var(--surface-alt)] border border-[var(--border)] text-[10px] flex items-center justify-center font-semibold text-[var(--text)] shrink-0">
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

export const BeastBoardView: React.FC = () => {
  const {
    fixtures,
    setSelectedMatchId,
    setDrawerOpen,
    addAccaLeg,
    accumulatorLegs,
    query,
    setQuery
  } = useApp();

  const [filterType, setFilterType] = useState<string>('all');
  const [sortBy, setSortBy] = useState<string>('beastScore');
  const [minOdds, setMinOdds] = useState<number>(1.06);
  const [probGate, setProbGate] = useState<number>(85.0);
  const [realStatsOnly, setRealStatsOnly] = useState<boolean>(true);
  const [showSettled, setShowSettled] = useState<boolean>(false);

  const candidates = useMemo(() => {
    const readOdds = (o: any) => (o ? (typeof o === 'object' ? Number(o.betway || o.hollywoodbets || o.easybet || 1.01) : Number(o)) : 1.01);
    return fixtures.map(f => {
      const flatStats = isFlatStatsMatch(f);
      if (realStatsOnly && flatStats) return null;
      const top = probGate < 85
        ? getPlayableCandidatesAtGate(f, probGate, minOdds)[0]
        : (() => {
            const highProbList = (f.predictions || []).filter((p: any) => Number(p?.probability ?? 0) >= 85.0);
            const oddsPool = minOdds > 0 ? highProbList.filter((p: any) => readOdds(p.odds) >= minOdds) : highProbList;
            return (f.topPick && Number(f.topPick.probability) >= 85.0 && (minOdds <= 0 || readOdds(f.topPick.odds) >= minOdds))
              ? f.topPick
              : oddsPool[0];
          })();
      if (!top) return null;

      const pRaw = Number(top.probability) || probGate;
      if (pRaw < probGate) return null;
      const bMeta: any = f.beastMeta || {};
      const isMatchTopPick = Boolean(
        f.topPick &&
        f.topPick.market === top.market &&
        String(f.topPick.selection) === String(top.selection)
      );
      const odds = readOdds(top.odds);
      const calProb = isMatchTopPick
        ? Math.max(probGate, Number(bMeta.calibratedProbability || pRaw))
        : Math.max(probGate, pRaw);
      const fairOdds = +(100 / calProb).toFixed(2);
      const evPct = +(((calProb / 100) * odds - 1) * 100).toFixed(1);
      const trustScore = (isMatchTopPick && bMeta.trustScore)
        ? bMeta.trustScore
        : Math.min(99, Math.round(85 + (calProb - 70) * 0.4));
      const beastScore = +((calProb * 0.42) + (Math.max(0, evPct) * 2.3) + (f.isBig ? 12 : 8)).toFixed(1);
      const volatility = f.isBig ? 'LOW' : 'MEDIUM';

      return {
        matchId: f.id,
        fixture: `${f.home.name} vs ${f.away.name}`,
        home: f.home,
        away: f.away,
        league: f.league,
        matchDate: f.matchDate || (f.kickoff ? f.kickoff.split('T')[0] : ''),
        kickoff: f.kickoffRsa || f.kickoffTime || '15:30 SAST',
        market: top.market,
        selection: top.selection,
        rawProb: pRaw,
        calibratedProb: calProb,
        fairOdds,
        marketOdds: odds,
        minAcceptableOdds: +(fairOdds * 1.02).toFixed(2),
        expectedValuePct: evPct,
        trustScore,
        volatility,
        beastScore,
        isFinished: f.matchStatus === 'FINISHED',
        finalScore: f.finalScore,
        isFlatStats: flatStats,
        isFtVerifiable: isFtVerifiableMarket(top.market, top.selection),
        settledResult: String((top as any).result || 'PENDING').toUpperCase(),
        rationale: f.rationale || `Dixon-Coles bivariate goal distribution projects a ${calProb}% true win probability.`,
        mindChanger: `A key striker scratch, heavy lineup rotation, or drift beyond ${(fairOdds * 1.02).toFixed(2)} triggers model recalibration.`
      };
    }).filter(Boolean) as any[];
  }, [fixtures, minOdds, realStatsOnly, probGate]);

  const { activePicks, settledPicks } = useMemo(() => {
    let list = [...candidates];
    const q = query.trim().toLowerCase();
    if (q) {
      list = list.filter(p =>
        p.fixture.toLowerCase().includes(q) ||
        (p.league?.name || '').toLowerCase().includes(q) ||
        (p.league?.country || '').toLowerCase().includes(q) ||
        (p.market || '').toLowerCase().includes(q) ||
        (p.selection || '').toLowerCase().includes(q)
      );
    }
    if (minOdds > 0) list = list.filter(p => p.marketOdds >= minOdds);
    if (filterType === 'elite') list = list.filter(p => p.beastScore >= 70 || p.expectedValuePct >= 6.0);
    else if (filterType === 'value') list = list.filter(p => p.expectedValuePct >= 2.0);
    else if (filterType === 'high_trust') list = list.filter(p => p.trustScore >= 88);
    else if (filterType === 'low_vol') list = list.filter(p => p.volatility === 'LOW');

    if (sortBy === 'beastScore') list.sort((a, b) => b.beastScore - a.beastScore);
    else if (sortBy === 'ev') list.sort((a, b) => b.expectedValuePct - a.expectedValuePct);
    else if (sortBy === 'prob') list.sort((a, b) => b.calibratedProb - a.calibratedProb);
    else if (sortBy === 'trust') list.sort((a, b) => b.trustScore - a.trustScore);
    else if (sortBy === 'odds') list.sort((a, b) => b.marketOdds - a.marketOdds);

    const active = list.filter(p => !p.isFinished).slice(0, 30);
    const settled = list.filter(p => p.isFinished).slice(0, 30);
    return { activePicks: active, settledPicks: settled };
  }, [candidates, filterType, sortBy, query, minOdds]);

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Header Card */}
      <div className="card p-4 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-3.5 sm:gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-muted)]">
            <span className="badge badge-primary">Beast Engine</span>
            <span>·</span>
            <span>Algorithmic +EV &amp; High-Prob (&ge; 85.0%)</span>
          </div>
          <h1 className="fb-page-title">The Beast Board</h1>
          <p className="text-[13.5px] sm:text-[15px] text-[var(--text-muted)] max-w-xl">
            Ranked mathematical opportunities evaluating Bivariate Poisson dependency, Shin fair odds, and sharp closing market consensus.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:flex items-center gap-2 w-full md:w-auto shrink-0">
          <select
            value={filterType}
            onChange={(e) => setFilterType(e.target.value)}
            className="fieldbook-input w-full sm:w-auto min-w-0 text-xs font-semibold"
            aria-label="Filter opportunities"
          >
            <option value="all">All Opportunities</option>
            <option value="elite">Elite Value (Score &ge; 70)</option>
            <option value="value">Positive Value (+EV &ge; 2%)</option>
            <option value="high_trust">High Trust (&ge; 88)</option>
            <option value="low_vol">Low Volatility Only</option>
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
            <option value={1.06}>Min Odds: 1.06+</option>
            <option value={1.08}>Min Odds: 1.08+</option>
            <option value={1.10}>Min Odds: 1.10+</option>
            <option value={1.15}>Min Odds: 1.15+</option>
            <option value={0}>All Odds</option>
          </select>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            className="fieldbook-input w-full sm:w-auto min-w-0 text-xs font-semibold"
            aria-label="Sort opportunities"
          >
            <option value="beastScore">Sort by Beast Score</option>
            <option value="ev">Sort by Expected Value (+EV)</option>
            <option value="prob">Sort by Win Probability</option>
            <option value="trust">Sort by Trust Score</option>
            <option value="odds">Sort by Market Odds</option>
          </select>
          <button
            type="button"
            onClick={() => setRealStatsOnly(prev => !prev)}
            className={`chip min-h-[38px] sm:min-h-0 px-3 py-1.5 text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 ${
              realStatsOnly ? 'active' : ''
            }`}
            title="Hide competitions using flat league-average goal defaults"
          >
            {realStatsOnly ? 'Real Stats Only' : 'All Stats'}
          </button>
        </div>
      </div>

      {/* Active Header Search Indicator */}
      {query.trim().length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-[var(--radius-sm)] border border-[var(--primary)]/40 bg-[var(--surface-alt)] text-xs">
          <span className="text-[var(--text)]">
            Showing Beast Board matches for <strong className="text-[var(--primary)]">&ldquo;{query.trim()}&rdquo;</strong> ({activePicks.length} active · {settledPicks.length} settled)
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

      {/* Active Live/Upcoming Opportunities */}
      {activePicks.length === 0 && settledPicks.length === 0 ? (
        <div className="card p-12 text-center space-y-3">
          <Zap className="w-10 h-10 text-[var(--primary)] mx-auto" />
          <h3 className="fb-section-title">No Picks Match Active Filter</h3>
          <p className="text-sm text-[var(--text-muted)] max-w-md mx-auto">
            Relax the search, +EV, or Volatility threshold to display qualified algorithmic opportunities (&ge; 85.0% calibrated confidence).
          </p>
          <button
            onClick={() => {
              setFilterType('all');
              setSortBy('beastScore');
              setMinOdds(0);
              setRealStatsOnly(false);
              if (query.trim().length > 0) setQuery('');
            }}
            className="button mx-auto"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <>
          {activePicks.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-6">
              {activePicks.map((pick, idx) => {
                const isAccaAdded = accumulatorLegs.some(
                  l => l.matchId === pick.matchId && l.selection === pick.selection
                );

                return (
                  <div
                    key={pick.matchId}
                    onClick={() => {
                      setSelectedMatchId(pick.matchId);
                      setDrawerOpen(true);
                    }}
                    className="card card-interactive p-4 sm:p-5 flex flex-col justify-between gap-3.5 sm:gap-4 cursor-pointer"
                  >
                    {/* Header */}
                    <div className="flex items-center justify-between gap-2 border-b border-[var(--border)] pb-2.5 sm:pb-3">
                      <div className="flex items-center gap-2 min-w-0 text-xs">
                        <span className="font-bold text-[var(--primary)] shrink-0 font-num">
                          #{idx + 1}
                        </span>
                        <span className="text-[var(--text-muted)] truncate">
                          {pick.league.flag} {pick.league.name}
                        </span>
                      </div>

                      <span className="badge badge-primary font-num shrink-0">
                        Score {pick.beastScore}
                      </span>
                    </div>

                    {/* Teams & Kickoff */}
                    <div className="space-y-1.5">
                      <div className="flex items-center gap-2">
                        <TeamMiniLogo logo={pick.home.logo} name={pick.home.name} />
                        <span className="font-bold text-[15px] text-[var(--text)] truncate">
                          {pick.home.name}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <TeamMiniLogo logo={pick.away.logo} name={pick.away.name} />
                        <span className="font-semibold text-[15px] text-[var(--text-muted)] truncate">
                          vs {pick.away.name}
                        </span>
                      </div>
                      <div className="text-xs text-[var(--text-muted)] font-num pt-0.5 flex items-center gap-1.5 flex-wrap">
                        <span>{pick.matchDate ? `${pick.matchDate} · ` : ''}{pick.kickoff}</span>
                        {pick.calibratedProb < 85 && (
                          <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-[#F2EDE4] text-[#0F172A] border border-[#D6CCBA]">
                            78%+ Playable
                          </span>
                        )}
                        {pick.isFlatStats && (
                          <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-[#FFFBEB] text-[#B45309] border border-[#FDE68A]">
                            Limited stats
                          </span>
                        )}
                        {!pick.isFtVerifiable && (
                          <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-[#F5F7FA] text-[#475569] border border-[#D8DFE8]">
                            HT / Corner
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Market Box */}
                    <div className="p-3 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)] space-y-1">
                      <div className="fb-label">{pick.market}</div>
                      <div className="font-bold text-sm text-[var(--primary)] truncate">
                        {pick.selection}
                      </div>
                      <div className="flex items-center justify-between text-xs font-num pt-1 border-t border-[var(--border)]">
                        <span className="text-[var(--text-muted)]">Market: <strong className="text-[var(--text)]">@{pick.marketOdds.toFixed(2)}</strong></span>
                        <span className="text-[var(--text-muted)]">Fair: <strong className="text-[var(--success)]">@{pick.fairOdds.toFixed(2)}</strong></span>
                      </div>
                    </div>

                    {/* Stats Bar */}
                    <div className="grid grid-cols-3 gap-2 text-center text-xs p-2.5 rounded-[var(--radius-sm)] bg-[var(--surface-alt)]">
                      <div>
                        <div className="text-[var(--text-muted)]">True Prob</div>
                        <div className="font-bold font-num text-[var(--success)]">{pick.calibratedProb.toFixed(1)}%</div>
                      </div>
                      <div>
                        <div className="text-[var(--text-muted)]">Edge (+EV)</div>
                        <div className={`font-bold font-num ${pick.expectedValuePct > 0 ? 'text-[var(--primary)]' : 'text-[var(--text-muted)]'}`}>
                          {pick.expectedValuePct > 0 ? `+${pick.expectedValuePct}%` : `${pick.expectedValuePct}%`}
                        </div>
                      </div>
                      <div>
                        <div className="text-[var(--text-muted)]">Trust</div>
                        <div className="font-bold font-num text-[var(--text)]">{pick.trustScore}/100</div>
                      </div>
                    </div>

                    {/* Recalibration Trigger */}
                    <div className="text-xs text-[var(--text-muted)] border border-[var(--border)] p-2.5 rounded-[var(--radius-sm)] leading-relaxed">
                      <span className="text-[var(--text)] font-semibold block mb-0.5">Recalibration Trigger</span>
                      {pick.mindChanger}
                    </div>

                    {/* Action Button */}
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        if (!isAccaAdded) {
                          addAccaLeg({
                            id: `acca-${pick.matchId}-${String(pick.selection || 'pick').replace(/\s+/g, '_')}`,
                            matchId: pick.matchId,
                            fixture: pick.fixture,
                            league: pick.league.name,
                            selection: String(pick.selection || 'Home'),
                            market: String(pick.market || 'Match Winner'),
                            probability: pick.calibratedProb,
                            odds: pick.marketOdds
                          });
                        }
                      }}
                      className={`w-full min-h-[44px] sm:min-h-0 py-2.5 sm:py-2 rounded-[var(--radius-sm)] text-xs font-semibold transition-colors flex items-center justify-center gap-1.5 cursor-pointer border ${
                        isAccaAdded
                          ? 'border-[var(--success)]/40 bg-[var(--surface-alt)] text-[var(--success)]'
                          : 'border-transparent bg-[var(--primary)] text-[var(--on-primary)] hover:bg-[var(--primary-hover)]'
                      }`}
                    >
                      {isAccaAdded ? (
                        <>
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Added to Acca</span>
                        </>
                      ) : (
                        <>
                          <PlusCircle className="w-3.5 h-3.5" />
                          <span>Add to Accumulator Studio</span>
                        </>
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="card p-6 text-center text-sm text-[var(--text-muted)]">
              No active upcoming matches fit this filter right now. Check the settled section below for finished results.
            </div>
          )}

          {/* Separate Settled Matches Section */}
          {settledPicks.length > 0 && (
            <section className="card overflow-hidden">
              <button
                type="button"
                onClick={() => setShowSettled(prev => !prev)}
                className="w-full p-4 flex items-center justify-between gap-2 text-left hover:bg-[var(--surface-alt)]/60 transition-colors cursor-pointer"
                aria-expanded={showSettled}
              >
                <div className="flex items-center flex-wrap gap-2">
                  <h2 className="fb-section-title">Settled Finished Matches</h2>
                  <span className="badge badge-due font-num">{settledPicks.length}</span>
                  <span className="text-xs text-[var(--text-muted)]">
                    Separated from live staking opportunities
                  </span>
                </div>
                <span className="text-xs font-semibold text-[var(--primary)] shrink-0">
                  {showSettled ? 'Hide' : 'Show'}
                </span>
              </button>

              {showSettled && (
                <div className="p-4 pt-0 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5 border-t border-[var(--border)]">
                  {settledPicks.map(pick => (
                    <div
                      key={pick.matchId}
                      onClick={() => {
                        setSelectedMatchId(pick.matchId);
                        setDrawerOpen(true);
                      }}
                      className="mt-3.5 p-3.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)] flex flex-col gap-2 cursor-pointer hover:border-[var(--primary)]/50 transition-colors"
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="text-[var(--text-muted)] truncate">
                          {pick.league.flag} {pick.league.name}
                        </span>
                        {pick.settledResult === 'WON' && <span className="badge badge-paid font-num shrink-0">WON{pick.finalScore ? ` ${pick.finalScore}` : ''}</span>}
                        {pick.settledResult === 'LOST' && <span className="badge badge-overdue font-num shrink-0">LOST{pick.finalScore ? ` ${pick.finalScore}` : ''}</span>}
                        {pick.settledResult === 'VOID' && <span className="badge badge-due font-num shrink-0">VOID</span>}
                        {(!pick.settledResult || pick.settledResult === 'PENDING') && (
                          <span className="badge badge-due font-num shrink-0">FT{pick.finalScore ? ` ${pick.finalScore}` : ''}</span>
                        )}
                      </div>
                      <div className="font-bold text-sm text-[var(--text)] truncate">
                        {pick.fixture}
                      </div>
                      <div className="flex items-center justify-between text-xs gap-2">
                        <span className="text-[var(--primary)] font-semibold truncate">{pick.selection}</span>
                        <span className="font-num text-[var(--text-muted)] shrink-0">
                          {pick.calibratedProb.toFixed(1)}% · @{pick.marketOdds.toFixed(2)}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}
        </>
      )}
    </div>
  );
};
