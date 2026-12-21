import React, { useState, useEffect, useCallback } from 'react';
import { useApp } from '../context/AppContext.tsx';
import { fetchJsonSafe } from '../utils/safeFetch.ts';
import { AlertCircle, RefreshCw } from 'lucide-react';

function readPickOdds(o: any): number {
  if (typeof o === 'number' && isFinite(o) && o > 1) return o;
  if (typeof o === 'object' && o !== null) {
    const val = Number(o.betway || o.hollywoodbets || o.easybet || 0);
    if (isFinite(val) && val > 1) return val;
  }
  const parsed = parseFloat(String(o ?? ''));
  return isFinite(parsed) && parsed > 1 ? parsed : 0;
}

function computeActualPerformance(matches: any[]) {
  let finishedMatches = 0;
  let wonCount = 0;
  let lostCount = 0;
  let voidCount = 0;
  let pendingOnFinished = 0;
  let awaitingHtCount = 0;
  let awaitingCornerCount = 0;
  let approvedTotal = 0;
  let totalStaked = 0;
  let totalReturned = 0;
  let brierSum = 0;
  let brierCount = 0;
  let logLossSum = 0;
  let logLossCount = 0;
  const settledEvents: Array<{ ts: string; pnl: number }> = [];

  const leagueStatsMap = new Map<string, {
    league: string;
    flag: string;
    totalMatches: number;
    won: number;
    lost: number;
    voided: number;
    pending: number;
    staked: number;
    returned: number;
    brierSum: number;
    brierCount: number;
    marketCounts: Record<string, number>;
  }>();

  matches.forEach((m: any) => {
    if (m.approvalStatus === 'APPROVED' || m.isVettedApproved) approvedTotal++;
    const isFinished = m.matchStatus === 'FINISHED';
    if (isFinished) finishedMatches++;

    const lid = m.league?.id || m.league?.name || 'global';
    if (!leagueStatsMap.has(lid)) {
      leagueStatsMap.set(lid, {
        league: m.league?.name || 'League',
        flag: m.league?.flag || '⚽',
        totalMatches: 0,
        won: 0,
        lost: 0,
        voided: 0,
        pending: 0,
        staked: 0,
        returned: 0,
        brierSum: 0,
        brierCount: 0,
        marketCounts: {}
      });
    }
    const entry = leagueStatsMap.get(lid)!;
    entry.totalMatches += 1;

    const preds: any[] = Array.isArray(m.predictions) && m.predictions.length > 0
      ? m.predictions
      : (m.topPick ? [m.topPick] : []);

    const topMkt = m.topPick?.market || preds[0]?.market || 'Double Chance / Totals';
    entry.marketCounts[topMkt] = (entry.marketCounts[topMkt] || 0) + 1;

    if (!isFinished) return;

    const seen = new Set<string>();
    for (const p of preds) {
      const key = `${p.market || ''}::${p.selection || ''}`;
      if (seen.has(key)) continue;
      seen.add(key);

      const rawRes = String(p.result || 'PENDING').toUpperCase();
      const mktLower = String(p.market || '').toLowerCase();
      const probPct = Math.min(99.5, Math.max(0.5, Number(p.probability ?? m.beastMeta?.calibratedProbability ?? 85)));
      const pNorm = probPct / 100;
      const odds = readPickOdds(p.odds);

      if (rawRes === 'WON' || rawRes === 'WIN') {
        wonCount++;
        entry.won++;
        brierSum += Math.pow(pNorm - 1, 2);
        brierCount++;
        entry.brierSum += Math.pow(pNorm - 1, 2);
        entry.brierCount++;
        logLossSum += -Math.log(Math.max(1e-6, pNorm));
        logLossCount++;
        if (odds > 1) {
          totalStaked += 1;
          totalReturned += odds;
          entry.staked += 1;
          entry.returned += odds;
          settledEvents.push({ ts: m.kickoff || '', pnl: odds - 1 });
        }
      } else if (rawRes === 'LOST' || rawRes === 'LOSS') {
        lostCount++;
        entry.lost++;
        brierSum += Math.pow(pNorm - 0, 2);
        brierCount++;
        entry.brierSum += Math.pow(pNorm - 0, 2);
        entry.brierCount++;
        logLossSum += -Math.log(Math.max(1e-6, 1 - pNorm));
        logLossCount++;
        if (odds > 1) {
          totalStaked += 1;
          entry.staked += 1;
          settledEvents.push({ ts: m.kickoff || '', pnl: -1 });
        }
      } else if (rawRes === 'VOID' || rawRes === 'PUSH') {
        voidCount++;
        entry.voided++;
      } else {
        pendingOnFinished++;
        entry.pending++;
        if (mktLower.includes('1st-half') || mktLower.includes('2nd-half') || mktLower.includes('half') || mktLower.includes('1h')) {
          awaitingHtCount++;
        } else if (mktLower.includes('corner')) {
          awaitingCornerCount++;
        }
      }
    }
  });

  settledEvents.sort((a, b) => a.ts.localeCompare(b.ts));
  let equity = 0;
  let peakEquity = 0;
  let maxDrawdownUnits = 0;
  for (const ev of settledEvents) {
    equity += ev.pnl;
    if (equity > peakEquity) peakEquity = equity;
    const dd = peakEquity - equity;
    if (dd > maxDrawdownUnits) maxDrawdownUnits = dd;
  }

  const decidedCount = wonCount + lostCount;
  const byLeague = Array.from(leagueStatsMap.values())
    .sort((a, b) => (b.won + b.lost) - (a.won + a.lost) || b.totalMatches - a.totalMatches)
    .slice(0, 20)
    .map(l => {
      const topMarket = Object.entries(l.marketCounts).sort((a, b) => b[1] - a[1])[0]?.[0] || 'Double Chance / Totals';
      const decided = l.won + l.lost;
      return {
        league: l.league,
        flag: l.flag,
        predictions: l.totalMatches,
        decided,
        won: l.won,
        lost: l.lost,
        voided: l.voided,
        pending: l.pending,
        winRate: decided > 0 ? +((l.won / decided) * 100).toFixed(1) : null,
        roi: l.staked > 0 ? +(((l.returned - l.staked) / l.staked) * 100).toFixed(1) : null,
        brier: l.brierCount > 0 ? +(l.brierSum / l.brierCount).toFixed(3) : null,
        bestMarket: topMarket
      };
    });

  return {
    sourceMode: 'ACTUAL_SETTLED_RESULTS',
    metrics: {
      totalPredictionsTracked: matches.length,
      finishedMatches,
      approvedBankersCount: approvedTotal,
      wonCount,
      lostCount,
      voidCount,
      decidedCount,
      pendingCount: pendingOnFinished,
      awaitingHtCount,
      awaitingCornerCount,
      accuracyPct: decidedCount > 0 ? +((wonCount / decidedCount) * 100).toFixed(1) : null,
      flatStakeROI: totalStaked > 0 ? +(((totalReturned - totalStaked) / totalStaked) * 100).toFixed(1) : null,
      netUnits: totalStaked > 0 ? +(totalReturned - totalStaked).toFixed(2) : null,
      brierScore: brierCount > 0 ? +(brierSum / brierCount).toFixed(3) : null,
      logLoss: logLossCount > 0 ? +(logLossSum / logLossCount).toFixed(3) : null,
      maxDrawdownUnits: settledEvents.length > 0 ? +maxDrawdownUnits.toFixed(2) : null,
      lastEvaluated: new Date().toISOString()
    },
    byLeague
  };
}

export const PerformanceView: React.FC = () => {
  const { fixtures } = useApp();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadPerformance = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetchJsonSafe<any>('/api/performance');
      if (res.ok && res.data?.metrics && res.data?.sourceMode === 'ACTUAL_SETTLED_RESULTS') {
        setData(res.data);
        return;
      }
      setData(computeActualPerformance(fixtures || []));
    } catch (err: any) {
      setErrorMsg(err?.message || 'Unable to compute settled performance metrics.');
    } finally {
      setLoading(false);
    }
  }, [fixtures]);

  useEffect(() => {
    loadPerformance();
  }, [loadPerformance]);

  const m = data?.metrics;
  const formatRoi = (roi: number | null | undefined) => {
    if (roi === null || roi === undefined) return '-';
    return `${roi >= 0 ? '+' : ''}${roi}%`;
  };
  const roiColor = (roi: number | null | undefined) => {
    if (roi === null || roi === undefined) return 'text-[var(--text-muted)]';
    return roi >= 0 ? 'text-[var(--success)]' : 'text-[var(--danger)]';
  };

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Banner */}
      <div className="card p-4 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 sm:gap-4">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
            <span className="badge badge-primary">Real Settled Results</span>
            <span>·</span>
            <span>Zero Simulated ROI or Inflated Estimates</span>
          </div>
          <h1 className="fb-page-title">Actual Track Record</h1>
          <p className="text-[13.5px] sm:text-[15px] text-[var(--text-muted)] max-w-2xl">
            Every figure below is computed directly from finished match outcomes in the current dataset. Picks lacking halftime or corner scores stay marked pending instead of being guessed.
          </p>
        </div>

        <button
          onClick={loadPerformance}
          disabled={loading}
          className="btn-secondary self-start shrink-0"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-[var(--primary)]' : ''}`} />
          <span>Refresh Results</span>
        </button>
      </div>

      {errorMsg && (
        <div className="card border-[var(--danger)] p-4 text-sm text-[var(--danger)] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
          <button onClick={loadPerformance} className="btn-secondary">
            Retry
          </button>
        </div>
      )}

      {loading && !m ? (
        <div className="card p-12 text-center text-sm text-[var(--text-muted)]">
          Calculating real settled results...
        </div>
      ) : m ? (
        <>
          {/* 4 Summary Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4">
            <div className="card p-3 sm:p-4 space-y-1">
              <span className="fb-label">Actual Win Rate</span>
              <div className="fb-figure text-[var(--text)] font-num">
                {m.accuracyPct !== null ? `${m.accuracyPct}%` : '-'}
              </div>
              <span className="text-[11px] sm:text-xs text-[var(--text-muted)] font-num">
                {m.wonCount}W · {m.lostCount}L · {m.voidCount}V ({m.decidedCount} decided)
              </span>
            </div>

            <div className="card p-3 sm:p-4 space-y-1">
              <span className="fb-label">Flat-Stake ROI (Est. Odds)</span>
              <div className={`fb-figure font-num ${roiColor(m.flatStakeROI)}`}>
                {formatRoi(m.flatStakeROI)}
              </div>
              <span className="text-[11px] sm:text-xs text-[var(--text-muted)] font-num">
                {m.netUnits !== null ? `${m.netUnits >= 0 ? '+' : ''}${m.netUnits}u net on 1u flat` : 'No decided picks'}
              </span>
            </div>

            <div className="card p-3 sm:p-4 space-y-1">
              <span className="fb-label">Real Brier Score</span>
              <div className="fb-figure text-[var(--text)] font-num">
                {m.brierScore !== null ? m.brierScore : '-'}
              </div>
              <span className="text-[11px] sm:text-xs text-[var(--text-muted)]">
                Lower is better (0.000 = perfect)
              </span>
            </div>

            <div className="card p-3 sm:p-4 space-y-1">
              <span className="fb-label">Pending on Finished</span>
              <div className="fb-figure text-[var(--warning)] font-num">{m.pendingCount}</div>
              <span className="text-[11px] sm:text-xs text-[var(--text-muted)] font-num">
                {m.awaitingHtCount} HT · {m.awaitingCornerCount} Corners
              </span>
            </div>
          </div>

          {/* Calibration Secondary Row */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="card p-4 flex items-center justify-between text-sm">
              <span className="text-[var(--text-muted)] font-semibold">Finished / Total Matches</span>
              <span className="font-num font-bold text-[var(--text)]">{m.finishedMatches} / {m.totalPredictionsTracked}</span>
            </div>
            <div className="card p-4 flex items-center justify-between text-sm">
              <span className="text-[var(--text-muted)] font-semibold">Real Log-Loss</span>
              <span className="font-num font-bold text-[var(--primary)]">{m.logLoss !== null ? m.logLoss : '-'}</span>
            </div>
            <div className="card p-4 flex items-center justify-between text-sm">
              <span className="text-[var(--text-muted)] font-semibold">Max Drawdown (1u flat)</span>
              <span className="font-num font-bold text-[var(--warning)]">
                {m.maxDrawdownUnits !== null ? `-${m.maxDrawdownUnits}u` : '-'}
              </span>
            </div>
          </div>

          {/* Small sample warning */}
          {m.decidedCount < 100 && (
            <div className="card p-3.5 sm:p-4 bg-[var(--surface-alt)] border border-[var(--border)] text-xs sm:text-sm text-[var(--text-muted)]">
              <strong className="text-[var(--text)]">Sample size notice:</strong>{' '}
              Only {m.decidedCount} settled picks are decided so far ({m.finishedMatches} finished matches). Treat early win rates and ROI cautiously until hundreds of fixtures settle with full halftime and corner data.
            </div>
          )}

          {/* Performance Table / Mobile Cards */}
          <div className="card overflow-hidden">
            <div className="p-4 border-b border-[var(--border)]">
              <h3 className="fb-section-title">Settled Results by Competition</h3>
            </div>

            {/* Mobile Card List (< 640px) */}
            <div className="sm:hidden divide-y divide-[var(--border)]">
              {(data?.byLeague || []).map((row: any, i: number) => (
                <div key={i} className="p-3.5 space-y-2 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 font-bold text-sm text-[var(--text)] min-w-0">
                      <span className="shrink-0">{row.flag || '⚽'}</span>
                      <span className="truncate">{row.league}</span>
                    </div>
                    <span className="badge badge-paid font-num shrink-0">
                      {row.winRate !== null ? `${row.winRate}% Win` : 'No results'}
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-2 font-num bg-[var(--surface-alt)] p-2.5 rounded-[var(--radius-sm)]">
                    <div>
                      <span className="text-[var(--text-muted)] block text-[11px]">W-L-P</span>
                      <strong className="text-[var(--text)]">{row.won}-{row.lost}-{row.pending}</strong>
                    </div>
                    <div>
                      <span className="text-[var(--text-muted)] block text-[11px]">ROI</span>
                      <strong className={roiColor(row.roi)}>{formatRoi(row.roi)}</strong>
                    </div>
                    <div>
                      <span className="text-[var(--text-muted)] block text-[11px]">Brier</span>
                      <strong className="text-[var(--text)]">{row.brier !== null ? row.brier : '-'}</strong>
                    </div>
                  </div>
                  <div className="text-[11px] text-[var(--text-muted)] truncate">
                    Primary Market: <strong className="text-[var(--text)]">{row.bestMarket}</strong>
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop Table (>= 640px) */}
            <div className="hidden sm:block overflow-x-auto">
              <table className="table text-sm">
                <thead>
                  <tr>
                    <th>Competition</th>
                    <th className="!text-right">Matches</th>
                    <th className="!text-right">W-L-V</th>
                    <th className="!text-right">Pending</th>
                    <th className="!text-right">Win Rate</th>
                    <th className="!text-right">Flat ROI</th>
                    <th className="!text-right">Brier</th>
                  </tr>
                </thead>
                <tbody className="font-num">
                  {(data?.byLeague || []).map((row: any, i: number) => (
                    <tr key={i} className="hover:bg-[var(--surface-alt)]/50 transition-colors">
                      <td className="font-semibold text-[var(--text)] font-sans">
                        <div className="flex items-center gap-2">
                          <span>{row.flag || '⚽'}</span>
                          <span>{row.league}</span>
                        </div>
                      </td>
                      <td className="!text-right text-[var(--text-muted)]">{row.predictions}</td>
                      <td className="!text-right text-[var(--text)]">{row.won}-{row.lost}-{row.voided}</td>
                      <td className="!text-right text-[var(--text-muted)]">{row.pending}</td>
                      <td className="!text-right font-bold text-[var(--text)]">
                        {row.winRate !== null ? `${row.winRate}%` : '-'}
                      </td>
                      <td className={`!text-right font-bold ${roiColor(row.roi)}`}>{formatRoi(row.roi)}</td>
                      <td className="!text-right text-[var(--text-muted)]">{row.brier !== null ? row.brier : '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
};

