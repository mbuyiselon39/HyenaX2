import React, { useState, useMemo } from 'react';
import { useApp } from '../context/AppContext.tsx';
import {
  Search,
  ChevronDown,
  PlusCircle,
  CheckCircle2,
  Flame,
  CheckCircle,
  AlertCircle,
  RefreshCw,
  ChevronsDown,
  ChevronsUp
} from 'lucide-react';
import { Fixture } from '../types.ts';
import { computeFixtureLeanSummary, isFlatStatsMatch, isFtVerifiableMarket } from '../utils/fixtureLean.ts';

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

export const FixturesView: React.FC = () => {
  const {
    fixtures,
    days,
    selectedDate,
    setSelectedDate,
    query,
    setQuery,
    selectedLeague,
    setSelectedLeague,
    bigOnly,
    setBigOnly,
    approvedOnly,
    setApprovedOnly,
    setSelectedMatchId,
    setDrawerOpen,
    addAccaLeg,
    accumulatorLegs,
    loadError,
    refreshFixtures,
    dataSource
  } = useApp();

  const [openLeagues, setOpenLeagues] = useState<Record<string, boolean>>({});
  const [statusFilter, setStatusFilter] = useState<'all' | 'upcoming' | 'live' | 'finished'>('all');
  const [tierFilter, setTierFilter] = useState<'all' | 'bankers' | 'leans'>('all');
  const [marketFilter, setMarketFilter] = useState<string>('all');
  const [realStatsOnly, setRealStatsOnly] = useState<boolean>(false);

  const isLeagueOpen = (lid: string) => {
    if (query.trim().length > 0 && openLeagues[lid] === undefined) return true;
    return openLeagues[lid] === true;
  };

  const toggleLeague = (lid: string) => {
    setOpenLeagues(prev => {
      const currentlyOpen = query.trim().length > 0 && prev[lid] === undefined ? true : prev[lid] === true;
      return { ...prev, [lid]: !currentlyOpen };
    });
  };

  const resetAllFilters = () => {
    setQuery('');
    setSelectedLeague('');
    setBigOnly(false);
    setApprovedOnly(false);
    setStatusFilter('all');
    setTierFilter('all');
    setMarketFilter('all');
    setRealStatsOnly(false);
    setSelectedDate('all');
  };

  const matchesMarketFilter = (p: any, filterId: string): boolean => {
    if (filterId === 'all') return true;
    const cat = String(p?.marketCategory || '');
    const mkt = String(p?.market || '').toLowerCase();
    if (filterId === 'WINNERS_DC') return cat === 'WINNERS_DC' || /match winner|double chance|draw no bet/i.test(mkt);
    if (filterId === 'GOALS_TEAM') return cat === 'GOAL_OVERS_UNDERS' || cat === 'TEAM_GOALS' || /goals over\/under|team total goals|multigoals|odd\/even/i.test(mkt);
    if (filterId === 'HALF_MARKETS') return cat === 'HALF_MARKETS' || /half|ht\/ft/i.test(mkt);
    if (filterId === 'CORNERS') return cat === 'CORNERS' || cat === 'TEAM_CORNERS' || mkt.includes('corner');
    if (filterId === 'SHOOTING') return cat === 'SHOOTING' || mkt.includes('shots');
    if (filterId === 'BTTS_COMBOS') return cat === 'BTTS' || cat === 'BTTS_COMBOS' || /btts|matchbet/i.test(mkt);
    if (filterId === 'TIME_SEGMENTS') return cat === 'TIME_SEGMENTS' || /first\s*10|first\s*15|first\s*goal/i.test(mkt);
    return true;
  };

  const allLeagues = useMemo(() => {
    const map = new Map<string, { id: string; name: string; flag: string; count: number }>();
    fixtures.forEach(f => {
      const lid = f.league.id;
      if (!map.has(lid)) {
        map.set(lid, { id: lid, name: f.league.name, flag: f.league.flag, count: 1 });
      } else {
        map.get(lid)!.count++;
      }
    });
    return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name));
  }, [fixtures]);

  const hasBankerPick = (m: Fixture) =>
    (m.topPick && Number(m.topPick.probability) >= 85.0)
    || (m.predictions || []).some((p: any) => Number(p?.probability ?? 0) >= 85.0);

  const { filteredGroups, statusCounts, tierCounts } = useMemo(() => {
    const q = query.trim().toLowerCase();
    const sel = selectedLeague;

    const baseList = fixtures.filter(m => {
      const matchDateKey = m.matchDate || (m.kickoff ? m.kickoff.split('T')[0] : '');
      const dateMatch = selectedDate === 'all' || q ? true : matchDateKey === selectedDate;
      const bigMatch = !bigOnly || m.isBig;
      const appMatch = !approvedOnly || m.approvalStatus === 'APPROVED' || m.isVettedApproved;
      const leagueMatch = !sel || m.league.id === sel;
      const queryMatch = !q || m.home.name.toLowerCase().includes(q) || m.away.name.toLowerCase().includes(q) || m.league.name.toLowerCase().includes(q);
      const marketMatch = marketFilter === 'all' || (m.predictions || []).some((p: any) => Number(p?.probability ?? 0) >= 85.0 && matchesMarketFilter(p, marketFilter));
      const realMatch = !realStatsOnly || !isFlatStatsMatch(m);

      return dateMatch && bigMatch && appMatch && leagueMatch && queryMatch && marketMatch && realMatch;
    });

    const tCounts = { all: baseList.length, bankers: 0, leans: 0 };
    for (const m of baseList) {
      if (hasBankerPick(m)) tCounts.bankers++;
      else tCounts.leans++;
    }

    const tierList = baseList.filter(m => {
      if (tierFilter === 'bankers') return hasBankerPick(m);
      if (tierFilter === 'leans') return !hasBankerPick(m);
      return true;
    });

    const counts = { all: tierList.length, upcoming: 0, live: 0, finished: 0 };
    for (const m of tierList) {
      if (m.matchStatus === 'FINISHED') counts.finished++;
      else if (m.matchStatus === 'IN_PLAY') counts.live++;
      else counts.upcoming++;
    }

    const list = tierList.filter(m => {
      if (statusFilter === 'finished') return m.matchStatus === 'FINISHED';
      if (statusFilter === 'live') return m.matchStatus === 'IN_PLAY';
      if (statusFilter === 'upcoming') return m.matchStatus !== 'FINISHED' && m.matchStatus !== 'IN_PLAY';
      return true;
    });

    const groupsMap = new Map<string, { league: any; matches: Fixture[] }>();
    list.forEach(m => {
      const lid = m.league.id;
      if (!groupsMap.has(lid)) {
        groupsMap.set(lid, { league: m.league, matches: [m] });
      } else {
        groupsMap.get(lid)!.matches.push(m);
      }
    });

    return { filteredGroups: Array.from(groupsMap.values()), statusCounts: counts, tierCounts: tCounts };
  }, [fixtures, selectedDate, query, selectedLeague, bigOnly, approvedOnly, statusFilter, tierFilter, marketFilter, realStatsOnly]);

  const expandAllLeagues = () => {
    const next: Record<string, boolean> = {};
    filteredGroups.forEach(g => {
      next[g.league.id] = true;
    });
    setOpenLeagues(prev => ({ ...prev, ...next }));
  };

  const collapseAllLeagues = () => {
    const next: Record<string, boolean> = {};
    filteredGroups.forEach(g => {
      next[g.league.id] = false;
    });
    setOpenLeagues(prev => ({ ...prev, ...next }));
  };

  const expandedCount = filteredGroups.filter(g => isLeagueOpen(g.league.id)).length;
  const totalFilteredCount = filteredGroups.reduce((acc, g) => acc + g.matches.length, 0);

  return (
    <div className="space-y-4 sm:space-y-6">
      <div className="card p-4 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
        <div>
          <h1 className="fb-page-title">Global Fixtures &amp; High-Probability Signals</h1>
          <p className="text-[13.5px] sm:text-sm text-[var(--text-muted)] mt-1">
            Official competition schedule across all active leagues. Every surfaced market satisfies the strict &ge; 85.0% high-probability filter.
          </p>
        </div>
        <span className="badge badge-paid self-start sm:self-center shrink-0">{dataSource}</span>
      </div>

      {loadError && (
        <div className="card p-4 border-[var(--danger)] text-sm text-[var(--danger)] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{loadError}</span>
          </div>
          <button
            onClick={() => refreshFixtures(true)}
            className="btn-secondary shrink-0"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Retry</span>
          </button>
        </div>
      )}

      {/* Date Strip */}
      <div className="flex flex-col gap-3">
        <div className="flex items-stretch gap-2 overflow-x-auto no-scrollbar pb-1">
          <button
            onClick={() => setSelectedDate('all')}
            className={`day-chip shrink-0 px-3.5 py-2 text-xs flex flex-col items-center justify-center min-w-[92px] cursor-pointer ${
              selectedDate === 'all' ? 'active' : ''
            }`}
          >
            <span className="font-semibold">All Dates</span>
            <span className={`text-[11px] font-num mt-0.5 ${selectedDate === 'all' ? 'text-[var(--primary)]' : 'text-[var(--success)]'}`}>
              {fixtures.length} {fixtures.length === 1 ? 'game' : 'games'}
            </span>
          </button>

          {days.map(day => {
            const isSelected = selectedDate === day.key;
            const count = day.fixtureCount ?? 0;
            return (
              <button
                key={day.key}
                onClick={() => setSelectedDate(day.key)}
                className={`day-chip shrink-0 px-3 py-2 text-xs flex flex-col items-center justify-center min-w-[84px] cursor-pointer ${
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

        {/* Search & Filter Toolbar */}
        <div className="card p-3.5 sm:p-4 space-y-3">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
            <div className="relative w-full sm:flex-1 min-w-0">
              <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search club, competition, or country..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="fieldbook-input w-full pl-9 pr-4"
              />
            </div>

            <div className="grid grid-cols-2 sm:flex sm:items-center gap-2 w-full sm:w-auto">
              <select
                value={selectedLeague}
                onChange={(e) => setSelectedLeague(e.target.value)}
                className="fieldbook-input col-span-2 sm:col-span-1 w-full sm:w-auto min-w-0 text-xs font-semibold"
                aria-label="Filter by competition"
              >
                <option value="">All Competitions ({allLeagues.length})</option>
                {allLeagues.map(l => (
                  <option key={l.id} value={l.id}>
                    {l.flag} {l.name} ({l.count})
                  </option>
                ))}
              </select>

              <select
                value={marketFilter}
                onChange={(e) => setMarketFilter(e.target.value)}
                className="fieldbook-input col-span-2 sm:col-span-1 w-full sm:w-auto min-w-0 text-xs font-semibold"
                aria-label="Filter by market category"
              >
                <option value="all">All Markets (&ge; 85%)</option>
                <option value="WINNERS_DC">1X2 / Double Chance / DNB</option>
                <option value="GOALS_TEAM">Totals &amp; Team Goals</option>
                <option value="HALF_MARKETS">1H / 2H &amp; Halves</option>
                <option value="CORNERS">Corners (Match &amp; 1H)</option>
                <option value="SHOOTING">Total Match Shots</option>
                <option value="BTTS_COMBOS">BTTS &amp; Combos</option>
                <option value="TIME_SEGMENTS">First 10m / 15m</option>
              </select>

              <button
                onClick={() => setBigOnly(!bigOnly)}
                className={`min-h-[42px] sm:min-h-0 px-3 py-2 rounded-[var(--radius-sm)] border text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap ${
                  bigOnly
                    ? 'border-[var(--primary)] bg-[var(--surface-alt)] text-[var(--primary)]'
                    : 'border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)] hover:text-[var(--text)]'
                }`}
              >
                <Flame className="w-3.5 h-3.5 text-[var(--primary)]" />
                <span>Marquee</span>
              </button>

              <button
                onClick={() => setApprovedOnly(!approvedOnly)}
                className={`min-h-[42px] sm:min-h-0 px-3 py-2 rounded-[var(--radius-sm)] border text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap ${
                  approvedOnly
                    ? 'border-[var(--success)] bg-[var(--surface-alt)] text-[var(--success)]'
                    : 'border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)] hover:text-[var(--text)]'
                }`}
              >
                <CheckCircle className="w-3.5 h-3.5 text-[var(--success)]" />
                <span>Vetted</span>
              </button>

              <button
                onClick={() => setRealStatsOnly(!realStatsOnly)}
                className={`min-h-[42px] sm:min-h-0 px-3 py-2 rounded-[var(--radius-sm)] border text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap ${
                  realStatsOnly
                    ? 'border-[#1D63FF] bg-[#EBF2FF] text-[#1D63FF]'
                    : 'border-[#E2E8F0] bg-white text-[#475569] hover:text-[#0F172A]'
                }`}
                title="Hide games using flat league-average goal defaults"
              >
                <span>{realStatsOnly ? 'Real Stats Only' : 'All Stats'}</span>
              </button>
            </div>
          </div>

          {/* Match Status & Prediction Tier Filter Chips */}
          <div className="flex items-center justify-between gap-2 flex-wrap pt-1 border-t border-[var(--border)]/60">
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
              {[
                { id: 'all', label: 'All', count: statusCounts.all },
                { id: 'upcoming', label: 'Upcoming', count: statusCounts.upcoming },
                { id: 'live', label: 'Live', count: statusCounts.live },
                { id: 'finished', label: 'Finished', count: statusCounts.finished }
              ].map(chip => {
                const active = statusFilter === chip.id;
                return (
                  <button
                    key={chip.id}
                    onClick={() => setStatusFilter(chip.id as any)}
                    className={`chip shrink-0 min-h-[36px] sm:min-h-0 px-3 py-1.5 text-xs font-semibold cursor-pointer flex items-center gap-1.5 ${
                      active ? 'active' : ''
                    }`}
                  >
                    <span>{chip.label}</span>
                    <span className={`font-num text-[11px] ${active ? 'text-[var(--primary)]' : 'text-[var(--text-muted)]'}`}>
                      {chip.count}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              {[
                { id: 'all', label: 'All Tiers', count: tierCounts.all },
                { id: 'bankers', label: 'Bankers >= 85%', count: tierCounts.bankers },
                { id: 'leans', label: 'Leans < 85%', count: tierCounts.leans }
              ].map(tc => {
                const active = tierFilter === tc.id;
                return (
                  <button
                    key={tc.id}
                    onClick={() => setTierFilter(tc.id as any)}
                    className={`shrink-0 min-h-[34px] sm:min-h-0 px-2.5 py-1 rounded-[var(--radius-sm)] border text-xs font-semibold cursor-pointer flex items-center gap-1.5 transition-colors ${
                      active
                        ? tc.id === 'leans'
                          ? 'bg-[#F2EDE4] border-[#D6CCBA] text-[#0F172A]'
                          : 'bg-[#EBF2FF] border-[#BFDBFE] text-[#1D63FF]'
                        : 'bg-white border-[#E2E8F0] text-[#475569] hover:bg-[#F5F7FA]'
                    }`}
                  >
                    <span>{tc.label}</span>
                    <span className="font-num text-[11px] opacity-80">{tc.count}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Match Results Summary & Expand/Collapse Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-muted)] px-1">
        <div className="flex items-center gap-3 flex-wrap">
          <span className="font-num">
            Showing <strong className="text-[var(--text)]">{totalFilteredCount}</strong> fixtures across{' '}
            <strong className="text-[var(--text)]">{filteredGroups.length}</strong> competitions
          </span>
          {(query || selectedLeague || bigOnly || approvedOnly || statusFilter !== 'all' || tierFilter !== 'all' || marketFilter !== 'all') && (
            <button onClick={resetAllFilters} className="text-[var(--primary)] hover:underline cursor-pointer font-semibold min-h-[36px] sm:min-h-0">
              Clear all filters
            </button>
          )}
        </div>

        {filteredGroups.length > 0 && (
          <div className="flex items-center gap-2 shrink-0 w-full sm:w-auto">
            <span className="text-xs font-num hidden sm:inline">
              {expandedCount}/{filteredGroups.length} expanded
            </span>
            <button
              onClick={expandAllLeagues}
              disabled={expandedCount === filteredGroups.length}
              className="btn-secondary flex-1 sm:flex-initial min-h-[40px] sm:!min-h-[32px] !px-2.5 text-xs disabled:opacity-40"
            >
              <ChevronsDown className="w-3.5 h-3.5" />
              <span>Expand All</span>
            </button>
            <button
              onClick={collapseAllLeagues}
              disabled={expandedCount === 0}
              className="btn-secondary flex-1 sm:flex-initial min-h-[40px] sm:!min-h-[32px] !px-2.5 text-xs disabled:opacity-40"
            >
              <ChevronsUp className="w-3.5 h-3.5" />
              <span>Collapse All</span>
            </button>
          </div>
        )}
      </div>

      {/* Fixtures Grouped by Competition Accordions */}
      {filteredGroups.length === 0 ? (
        <div className="card p-12 text-center space-y-3">
          <p className="text-base font-semibold text-[var(--text)]">No scheduled fixtures match your criteria.</p>
          <p className="text-sm text-[var(--text-muted)]">Reset your date, competition, or search filters to view the full match feed.</p>
          <button
            onClick={resetAllFilters}
            className="button mx-auto"
          >
            Clear All Filters
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredGroups.map(group => {
            const isOpen = isLeagueOpen(group.league.id);

            return (
              <div
                key={group.league.id}
                className="card overflow-hidden"
              >
                <button
                  onClick={() => toggleLeague(group.league.id)}
                  aria-expanded={isOpen}
                  className={`w-full px-4 py-3 bg-[var(--surface-alt)] hover:opacity-95 flex items-center justify-between transition-colors text-left cursor-pointer ${
                    isOpen ? 'border-b border-[var(--border)]' : ''
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="text-base shrink-0">{group.league.flag}</span>
                    <span className="font-semibold text-[15px] text-[var(--text)] truncate">
                      {group.league.name}
                    </span>
                    <span className="badge badge-primary font-num shrink-0">
                      {group.matches.length} {group.matches.length === 1 ? 'game' : 'games'}
                    </span>
                  </div>

                  <div className="flex items-center gap-2 shrink-0 text-[var(--text-muted)]">
                    <span className="text-xs font-medium hidden sm:inline">
                      {isOpen ? 'Collapse' : 'Expand'}
                    </span>
                    <ChevronDown
                      className={`w-4 h-4 transition-transform duration-150 ${isOpen ? 'rotate-180 text-[var(--primary)]' : ''}`}
                    />
                  </div>
                </button>

                {isOpen && (
                  <div className="divide-y divide-[var(--border)]">
                    {group.matches.map(match => {
                      const highProbPreds = (match.predictions || []).filter((p: any) => Number(p?.probability ?? 0) >= 85.0);
                      const filteredPreds = marketFilter === 'all'
                        ? highProbPreds
                        : highProbPreds.filter((p: any) => matchesMarketFilter(p, marketFilter));
                      const top = marketFilter !== 'all'
                        ? (filteredPreds.slice().sort((a: any, b: any) => (Number(b.probability) || 0) - (Number(a.probability) || 0))[0] || null)
                        : ((match.topPick && Number(match.topPick.probability) >= 85.0)
                            ? match.topPick
                            : highProbPreds[0] || null);
                      const prob = top ? Number(top.probability) : 0;
                      const oddsVal = top?.odds ? (typeof top.odds === 'object' ? Number(top.odds.betway || top.odds.hollywoodbets || 1.35) : Number(top.odds)) : 1.35;
                      const isAccaAdded = !!(top && accumulatorLegs.some(
                        l => l.matchId === match.id && l.selection === top.selection
                      ));

                      return (
                        <div
                          key={match.id}
                          onClick={() => {
                            setSelectedMatchId(match.id);
                            setDrawerOpen(true);
                          }}
                          className="p-3.5 sm:p-4 hover:bg-[var(--surface-alt)]/50 transition-colors flex flex-col md:flex-row md:items-center justify-between gap-3 sm:gap-4 cursor-pointer"
                        >
                          <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4 min-w-0 flex-1">
                            <div className="flex items-center justify-between sm:block sm:text-center shrink-0 sm:w-20">
                              <span className="text-xs font-semibold font-num text-[var(--text)] block">
                                {match.kickoffRsa || match.kickoffTime || '15:30 SAST'}
                              </span>
                              {match.matchStatus === 'FINISHED' ? (
                                <span className="badge badge-paid sm:mt-1">FT</span>
                              ) : match.matchStatus === 'IN_PLAY' ? (
                                <span className="badge badge-due sm:mt-1">LIVE</span>
                              ) : (
                                <span className="text-[11px] text-[var(--text-muted)] font-num">Upcoming</span>
                              )}
                            </div>

                            <div className="space-y-1 flex-1 min-w-0">
                              <div className="flex items-center justify-between gap-2">
                                <div className="flex items-center gap-2 min-w-0">
                                  <TeamMiniLogo logo={match.home.logo} name={match.home.name} />
                                  <span className="font-bold text-[15px] text-[var(--text)] truncate">
                                    {match.home.name}
                                  </span>
                                </div>
                                {match.score && (
                                  <span className="font-num font-bold text-sm text-[var(--text)] shrink-0">
                                    {match.score.home}
                                  </span>
                                )}
                              </div>

                              <div className="flex items-center justify-between gap-2">
                                <div className="flex items-center gap-2 min-w-0">
                                  <TeamMiniLogo logo={match.away.logo} name={match.away.name} />
                                  <span className="font-semibold text-[15px] text-[var(--text-muted)] truncate">
                                    {match.away.name}
                                  </span>
                                </div>
                                {match.score && (
                                  <span className="font-num font-bold text-sm text-[var(--text-muted)] shrink-0">
                                    {match.score.away}
                                  </span>
                                )}
                              </div>

                              {(match.timeSegmentProfile?.first10MinModel || match.timeSegmentProfile?.first15MinModel || match.shootingMetricsProfile?.matchTotalShotsExp || (match.cornerVolatilityProfile?.cornersSupported !== false && match.cornerVolatilityProfile?.teamCornerProjections)) && (
                                <div className="flex items-center gap-x-3 gap-y-1 pt-0.5 text-[11px] sm:text-xs font-num text-[var(--text-muted)] flex-wrap">
                                  {match.timeSegmentProfile?.first10MinModel && (
                                    <span>
                                      10m X:{' '}
                                      <strong className="text-[var(--text)]">
                                        {Number(match.timeSegmentProfile.first10MinModel.drawProbPct).toFixed(1)}%
                                      </strong>
                                    </span>
                                  )}
                                  {match.timeSegmentProfile?.first15MinModel && (
                                    <span>
                                      15m X:{' '}
                                      <strong className="text-[var(--text)]">
                                        {Number(match.timeSegmentProfile.first15MinModel.drawProbPct).toFixed(1)}%
                                      </strong>
                                    </span>
                                  )}
                                  {match.shootingMetricsProfile?.matchTotalShotsExp && (
                                    <span>
                                      Shots:{' '}
                                      <strong className="text-[var(--text)]">
                                        {match.shootingMetricsProfile.matchTotalShotsExp}
                                      </strong>
                                    </span>
                                  )}
                                  {match.cornerVolatilityProfile?.cornersSupported !== false && match.cornerVolatilityProfile?.teamCornerProjections && (
                                    <span>
                                      Corners H/A:{' '}
                                      <strong className="text-[var(--text)]">
                                        {match.cornerVolatilityProfile.teamCornerProjections.homeExp} / {match.cornerVolatilityProfile.teamCornerProjections.awayExp}
                                      </strong>
                                      {match.cornerVolatilityProfile.teamCornerProjections.firstHalfExp !== undefined && (
                                        <span>
                                          {' '}(1H {match.cornerVolatilityProfile.teamCornerProjections.firstHalfExp} · Total {match.cornerVolatilityProfile.teamCornerProjections.totalExp})
                                        </span>
                                      )}
                                    </span>
                                  )}
                                </div>
                              )}
                            </div>
                          </div>

                          {top ? (
                            <div className="flex items-center justify-between md:justify-end gap-2.5 sm:gap-3 pt-2.5 sm:pt-0 border-t border-[var(--border)]/60 sm:border-t-0 shrink-0">
                              <div className="px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)] text-left sm:text-right min-w-0 flex-1 sm:flex-initial">
                                <div className="text-[11px] font-semibold text-[var(--text-muted)] truncate flex items-center sm:justify-end gap-1.5 flex-wrap">
                                  <span>{top.market}</span>
                                  {isFlatStatsMatch(match) && (
                                    <span className="px-1 py-0.5 rounded text-[9px] font-bold bg-[#FFFBEB] text-[#B45309] border border-[#FDE68A]">
                                      Limited stats
                                    </span>
                                  )}
                                  {!isFtVerifiableMarket(top.market, top.selection) && (
                                    <span className="px-1 py-0.5 rounded text-[9px] font-semibold bg-white text-[#475569] border border-[#D8DFE8]">
                                      HT/Corner
                                    </span>
                                  )}
                                </div>
                                <div className="font-bold text-xs text-[var(--primary)] truncate">
                                  {top.selection}
                                </div>
                              </div>

                              <div className="text-right shrink-0">
                                <div className="text-sm font-bold font-num text-[var(--success)]">
                                  {prob.toFixed(1)}%
                                </div>
                                <div className="text-xs font-num text-[var(--text-muted)] font-semibold">
                                  @{oddsVal.toFixed(2)}
                                </div>
                              </div>

                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  if (!isAccaAdded) {
                                    addAccaLeg({
                                      id: `acca-${match.id}-${String(top.selection || 'pick').replace(/\s+/g, '_')}`,
                                      matchId: match.id,
                                      fixture: `${match.home.name} vs ${match.away.name}`,
                                      league: match.league.name,
                                      selection: String(top.selection || 'Home'),
                                      market: String(top.market || 'Match Winner'),
                                      probability: prob,
                                      odds: oddsVal
                                    });
                                  }
                                }}
                                title={isAccaAdded ? 'Added to Accumulator Studio' : 'Add to Accumulator Studio'}
                                aria-label={isAccaAdded ? 'Added to Accumulator Studio' : 'Add to Accumulator Studio'}
                                className={`min-w-[44px] min-h-[44px] sm:min-w-0 sm:min-h-0 flex items-center justify-center p-2 rounded-[var(--radius-sm)] border text-xs font-semibold transition-colors cursor-pointer shrink-0 ${
                                  isAccaAdded
                                    ? 'border-[var(--success)]/40 bg-[var(--surface-alt)] text-[var(--success)]'
                                    : 'border-[var(--border)] bg-[var(--surface)] text-[var(--primary)] hover:border-[var(--primary)]'
                                }`}
                              >
                                {isAccaAdded ? (
                                  <CheckCircle2 className="w-4 h-4" />
                                ) : (
                                  <PlusCircle className="w-4 h-4" />
                                )}
                              </button>
                            </div>
                          ) : (() => {
                            const lean = computeFixtureLeanSummary(match).topLean;
                            return (
                              <div className="flex items-center justify-between md:justify-end gap-2.5 sm:gap-3 pt-2.5 sm:pt-0 border-t border-[var(--border)]/60 sm:border-t-0 shrink-0">
                                <div className="px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-[var(--radius-sm)] border border-[#D6CCBA] bg-[#F2EDE4] text-left sm:text-right min-w-0 flex-1 sm:flex-initial">
                                  <div className="text-[10px] font-bold uppercase tracking-wider text-[#64748B] truncate">
                                    Best Lean · &lt;85%{lean.lowPay ? ' · Low Pay' : ''}
                                  </div>
                                  <div className="font-bold text-xs text-[#0F172A] truncate">
                                    {lean.selection}
                                  </div>
                                </div>

                                <div className="text-right shrink-0">
                                  <div className={`text-sm font-bold font-num ${lean.tier === 'STRONG_LEAN' ? 'text-[#1D63FF]' : 'text-[#475569]'}`}>
                                    {lean.probability.toFixed(1)}%
                                  </div>
                                  <div className="text-xs font-num text-[#64748B] font-semibold">
                                    Fair @{lean.fairOdds.toFixed(2)}
                                  </div>
                                </div>

                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setSelectedMatchId(match.id);
                                    setDrawerOpen(true);
                                  }}
                                  title="Inspect full lean analysis & alternatives"
                                  className="min-h-[38px] sm:min-h-0 px-2.5 py-2 rounded-[var(--radius-sm)] border border-[#D6CCBA] bg-white hover:bg-[#F2EDE4] text-xs font-semibold text-[#0F172A] transition-colors cursor-pointer shrink-0 whitespace-nowrap"
                                >
                                  Leans
                                </button>
                              </div>
                            );
                          })()}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
