import React, { useMemo, useState, useEffect, useRef } from 'react';
import { Radio, Pause, Play, RefreshCw, Clock } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { Fixture } from '../types.ts';

function formatShortTeam(name: string, short?: string): string {
  const cleanShort = (short || '').trim();
  if (cleanShort && cleanShort.length <= 5) return cleanShort.toUpperCase();
  const clean = (name || '').trim();
  if (clean.length <= 14) return clean;
  return `${clean.slice(0, 12).trim()}.`;
}

function formatLeagueTag(name?: string): string {
  const n = (name || '').trim();
  if (!n) return 'INT';
  if (/premier league/i.test(n) && !/egypt|ethiopia|jamaica|sudan|libya|malaysia|rwanda|uganda|kenya/i.test(n)) return 'EPL';
  if (/la liga/i.test(n)) return 'LAL';
  if (/serie a/i.test(n)) return 'SER';
  if (/bundesliga/i.test(n) && !/2\./.test(n)) return 'BUN';
  if (/ligue 1/i.test(n)) return 'L1';
  if (/champions league/i.test(n)) return 'UCL';
  if (/europa league/i.test(n)) return 'UEL';
  if (/championship/i.test(n)) return 'CHA';
  if (/eredivisie/i.test(n)) return 'ERE';
  if (/betway premiership|psl|dstv/i.test(n)) return 'PSL';
  return n.replace(/[^A-Za-z0-9\s]/g, '').split(/\s+/).slice(0, 2).map(w => w.slice(0, 2)).join('').toUpperCase() || 'INT';
}

export const LiveScoresTicker: React.FC = () => {
  const {
    fixtures,
    setSelectedMatchId,
    setDrawerOpen,
    refreshFixtures,
    isSyncing,
    addToast
  } = useApp();

  const [paused, setPaused] = useState(false);
  const [recentGoals, setRecentGoals] = useState<Record<string, { label: string; expiresAt: number }>>({});
  const prevScoresRef = useRef<Map<string, string>>(new Map());
  const initializedRef = useRef(false);

  const liveMatches = useMemo<Fixture[]>(() => {
    const list = (fixtures || []).filter(m => m.matchStatus === 'IN_PLAY');
    // Prioritize big matches and major leagues first for a crisp executive ticker order
    return list.slice().sort((a, b) => {
      if (Boolean(b.isBig) !== Boolean(a.isBig)) return b.isBig ? 1 : -1;
      const aScore = (a.score?.home ?? 0) + (a.score?.away ?? 0);
      const bScore = (b.score?.home ?? 0) + (b.score?.away ?? 0);
      if (bScore !== aScore) return bScore - aScore;
      return String(a.kickoff || '').localeCompare(String(b.kickoff || ''));
    });
  }, [fixtures]);

  const upcomingMatches = useMemo<Fixture[]>(() => {
    if (liveMatches.length > 0) return [];
    return (fixtures || [])
      .filter(m => m.matchStatus === 'TIMED')
      .slice()
      .sort((a, b) => String(a.kickoff || '').localeCompare(String(b.kickoff || '')))
      .slice(0, 14);
  }, [fixtures, liveMatches.length]);

  const isLiveMode = liveMatches.length > 0;
  const displayList = isLiveMode ? liveMatches.slice(0, 24) : upcomingMatches;

  // Detect live goal updates whenever fixtures refresh
  useEffect(() => {
    if (!liveMatches.length) return;
    const nextMap = new Map<string, string>();
    const newlyScored: Array<{ id: string; match: Fixture; label: string }> = [];

    for (const m of liveMatches) {
      const hs = Number(m.score?.home ?? 0);
      const as = Number(m.score?.away ?? 0);
      const key = `${hs}-${as}`;
      nextMap.set(m.id, key);

      if (initializedRef.current) {
        const prev = prevScoresRef.current.get(m.id);
        if (prev && prev !== key) {
          const [ph, pa] = prev.split('-').map(Number);
          if (hs > ph || as > pa) {
            const scorerSide = hs > ph ? m.home.name : m.away.name;
            const label = `GOAL - ${hs}-${as}`;
            newlyScored.push({ id: m.id, match: m, label });
            addToast(
              'Live Goal Update',
              `${m.home.name} ${hs}-${as} ${m.away.name} (${scorerSide})`,
              'success'
            );
          }
        }
      }
    }

    prevScoresRef.current = nextMap;
    initializedRef.current = true;

    if (newlyScored.length > 0) {
      const expiresAt = Date.now() + 12000;
      setRecentGoals(prev => {
        const updated = { ...prev };
        for (const item of newlyScored) {
          updated[item.id] = { label: item.label, expiresAt };
        }
        return updated;
      });
    }
  }, [liveMatches, addToast]);

  // Clear expired goal highlight flashes
  useEffect(() => {
    const ids = Object.keys(recentGoals);
    if (!ids.length) return;
    const timer = setInterval(() => {
      const now = Date.now();
      setRecentGoals(prev => {
        let changed = false;
        const next: Record<string, { label: string; expiresAt: number }> = {};
        for (const [k, v] of Object.entries(prev)) {
          if (v.expiresAt > now) next[k] = v;
          else changed = true;
        }
        return changed ? next : prev;
      });
    }, 2000);
    return () => clearInterval(timer);
  }, [recentGoals]);

  // Gentle auto-refresh every 90s when live matches exist and tab is visible
  useEffect(() => {
    if (!isLiveMode) return;
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible' && navigator.onLine && !isSyncing) {
        refreshFixtures(false);
      }
    }, 90000);
    return () => clearInterval(timer);
  }, [isLiveMode, isSyncing, refreshFixtures]);

  if (!displayList.length) return null;

  const openMatch = (matchId: string) => {
    setSelectedMatchId(matchId);
    setDrawerOpen(true);
  };

  // Duplicate items once for seamless continuous marquee loop
  const trackItems = [...displayList, ...displayList];
  const durationSeconds = Math.max(36, displayList.length * 5.5);

  const renderItem = (m: Fixture, idx: number, isClone: boolean) => {
    const hs = m.score?.home ?? 0;
    const as = m.score?.away ?? 0;
    const goalFlash = recentGoals[m.id];
    const hasGoal = Boolean(goalFlash);
    const leagueTag = formatLeagueTag(m.league?.name);
    const homeLabel = formatShortTeam(m.home?.name, m.home?.short);
    const awayLabel = formatShortTeam(m.away?.name, m.away?.short);
    const topProb = m.topPick?.probability ? `${Number(m.topPick.probability).toFixed(0)}%` : null;

    return (
      <button
        key={`${m.id}-${isClone ? 'dup' : 'orig'}-${idx}`}
        type="button"
        onClick={() => openMatch(m.id)}
        aria-hidden={isClone}
        tabIndex={isClone ? -1 : 0}
        className={`group shrink-0 inline-flex items-center gap-2 px-3 py-1.5 rounded-[var(--radius-sm)] border text-xs transition-colors cursor-pointer whitespace-nowrap ${
          hasGoal
            ? 'bg-[#ECFDF5] border-[#6EE7B7] text-[#065F46]'
            : isLiveMode
            ? 'bg-[#F5F7FA] hover:bg-[#F2EDE4] border-[#E2E8F0] hover:border-[#D6CCBA] text-[#0F172A]'
            : 'bg-[#F5F7FA] hover:bg-[#F2EDE4] border-[#E2E8F0] hover:border-[#D6CCBA] text-[#0F172A]'
        }`}
      >
        <span className="text-[11px] font-semibold text-[#64748B] flex items-center gap-1">
          {m.league?.flag && <span aria-hidden="true">{m.league.flag}</span>}
          <span>{leagueTag}</span>
        </span>

        <span className="font-semibold text-[#0F172A] group-hover:text-[#1D63FF] transition-colors">
          {homeLabel}
        </span>

        {isLiveMode ? (
          <span
            className={`font-num font-bold px-1.5 py-0.5 rounded text-[11px] leading-none border ${
              hasGoal
                ? 'bg-[#D1FAE5] border-[#34D399] text-[#047857]'
                : 'bg-[#EBF2FF] border-[#BFDBFE] text-[#1D63FF]'
            }`}
          >
            {hs}-{as}
          </span>
        ) : (
          <span className="font-num font-semibold px-1.5 py-0.5 rounded text-[11px] leading-none bg-white border border-[#D8DFE8] text-[#475569]">
            vs
          </span>
        )}

        <span className="font-semibold text-[#0F172A] group-hover:text-[#1D63FF] transition-colors">
          {awayLabel}
        </span>

        {hasGoal ? (
          <span className="font-num text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-[#047857] text-white">
            Goal
          </span>
        ) : isLiveMode ? (
          <span className="text-[10px] font-num font-semibold text-[#BE123C]">
            In Play
          </span>
        ) : (
          <span className="text-[10px] font-num text-[#64748B] flex items-center gap-1">
            <span>{m.kickoffTime || 'SAST'}</span>
            {topProb && (
              <span className="text-[#047857] font-semibold">{topProb}</span>
            )}
          </span>
        )}
      </button>
    );
  };

  return (
    <section
      aria-label={isLiveMode ? 'Live scores ticker' : 'Upcoming fixtures ticker'}
      className="w-full border-b border-[#E2E8F0] bg-white text-[#0F172A] overflow-hidden"
    >
      <div className="max-w-[1280px] mx-auto px-[max(0.75rem,env(safe-area-inset-left))] sm:px-6 h-[44px] flex items-center gap-2 sm:gap-3 main-safe-x">
        {/* Left status indicator */}
        <div className="shrink-0 flex items-center gap-2 pr-2.5 sm:pr-3 border-r border-[#E2E8F0]">
          {isLiveMode ? (
            <>
              <span className="relative flex h-2 w-2 shrink-0" aria-hidden="true">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-[#BE123C]" />
              </span>
              <Radio className="w-3.5 h-3.5 text-[#BE123C] hidden sm:block shrink-0" aria-hidden="true" />
              <span className="text-[11px] font-bold tracking-wider uppercase text-[#BE123C] whitespace-nowrap">
                Live
              </span>
              <span className="font-num text-[11px] font-bold px-1.5 py-0.5 rounded bg-[#FFF1F2] border border-[#FECDD3] text-[#9F1239] leading-none">
                {liveMatches.length}
              </span>
            </>
          ) : (
            <>
              <Clock className="w-3.5 h-3.5 text-[#1D63FF] shrink-0" aria-hidden="true" />
              <span className="text-[11px] font-bold tracking-wider uppercase text-[#1D63FF] whitespace-nowrap">
                Up Next
              </span>
            </>
          )}
        </div>

        {/* Scrolling ticker viewport */}
        <div className="live-ticker-viewport relative flex-1 min-w-0 overflow-hidden">
          <div className="pointer-events-none absolute inset-y-0 left-0 w-4 bg-gradient-to-r from-white to-transparent z-10" aria-hidden="true" />
          <div className="pointer-events-none absolute inset-y-0 right-0 w-6 bg-gradient-to-l from-white to-transparent z-10" aria-hidden="true" />

          <div
            className={`live-ticker-track flex items-center gap-2 w-max ${paused ? 'is-paused' : ''}`}
            style={{ animationDuration: `${durationSeconds}s` }}
          >
            {trackItems.map((m, idx) => renderItem(m, idx, idx >= displayList.length))}
          </div>
        </div>

        {/* Right compact utility controls */}
        <div className="shrink-0 flex items-center gap-1 pl-2 border-l border-[#E2E8F0]">
          <button
            type="button"
            onClick={() => setPaused(prev => !prev)}
            aria-label={paused ? 'Resume live scores ticker' : 'Pause live scores ticker'}
            title={paused ? 'Resume ticker' : 'Pause ticker'}
            className="w-7 h-7 flex items-center justify-center rounded-[var(--radius-sm)] text-[#475569] hover:text-[#1D63FF] hover:bg-[#F2EDE4] transition-colors cursor-pointer"
          >
            {paused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
          </button>

          <button
            type="button"
            onClick={() => refreshFixtures(true)}
            disabled={isSyncing}
            aria-label="Refresh live scores"
            title="Refresh live scores"
            className="w-7 h-7 flex items-center justify-center rounded-[var(--radius-sm)] text-[#475569] hover:text-[#1D63FF] hover:bg-[#F2EDE4] transition-colors cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin text-[#1D63FF]' : ''}`} />
          </button>
        </div>
      </div>
    </section>
  );
};
