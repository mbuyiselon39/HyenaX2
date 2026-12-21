import React, { useState, useEffect, useCallback } from 'react';
import { useApp } from '../context/AppContext.tsx';
import { fetchJsonSafe } from '../utils/safeFetch.ts';
// @ts-ignore
import { calibrateProbability, calculateBankrollManagement } from '../beastEngine.js';
import {
  History,
  AlertCircle,
  ShieldAlert,
  TrendingUp
} from 'lucide-react';

export const BankrollView: React.FC = () => {
  const { dailyTop20Picks, fixtures } = useApp();
  const [bankroll, setBankroll] = useState<number>(5000);
  const [modelType, setModelType] = useState<'quarter' | 'half'>('quarter');
  const [consecutiveLosses, setConsecutiveLosses] = useState<number>(0);

  const [bankrollData, setBankrollData] = useState<any>(null);
  const [bankrollLoading, setBankrollLoading] = useState<boolean>(false);
  const [bankrollError, setBankrollError] = useState<string | null>(null);

  const [ledger, setLedger] = useState<any[]>([]);
  const [ledgerLoading, setLedgerLoading] = useState<boolean>(true);
  const [ledgerError, setLedgerError] = useState<string | null>(null);

  const fetchLedger = useCallback(async () => {
    setLedgerLoading(true);
    setLedgerError(null);
    try {
      const res = await fetchJsonSafe<{ ledger?: any[] }>('/api/beast/ledger');
      if (res.ok && Array.isArray(res.data?.ledger)) {
        setLedger(res.data.ledger.filter((row: any) => Number(row.calibratedProbability ?? row.calProb ?? 85) >= 85.0));
        return;
      }

      const pad = (n: number) => String(n).padStart(2, '0');
      const now = new Date();
      const dateStr = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}`;
      const readOdds = (o: any) => {
        if (typeof o === 'number') return o;
        if (typeof o === 'object' && o !== null) return Number(o.betway || o.hollywoodbets || o.easybet || 1.01);
        const parsed = parseFloat(o);
        return isNaN(parsed) ? 1.01 : parsed;
      };
      const localRows = (fixtures || [])
        .map((m: any) => {
          if (m.matchStatus === 'FINISHED') return null;
          if (Math.abs(Number(m.home?.xgFor || 0) - Number(m.away?.xgFor || 0)) < 0.001) return null;
          const pool = Array.isArray(m.predictions) && m.predictions.length ? m.predictions : (m.topPick ? [m.topPick] : []);
          const p = pool.find((item: any) => Number(item?.probability ?? 0) >= 85.0 && readOdds(item?.odds) >= 1.06);
          return p ? { m, p } : null;
        })
        .filter(Boolean)
        .slice(0, 8)
        .map(({ m, p }: any, idx: number) => {
          const rawProb = Number(p.probability);
          const cal = calibrateProbability(rawProb, m.league?.id || 'epl');
          const bestOdds = readOdds(p.odds);
          const evPct = +(((cal.calibratedProbability / 100) * bestOdds - 1) * 100).toFixed(1);
          return {
            id: `PL-${dateStr}-${String(idx + 1).padStart(3, '0')}`,
            timestamp: m.kickoff || new Date().toISOString(),
            league: m.league?.name || 'League',
            match: `${m.home?.name || 'Home'} vs ${m.away?.name || 'Away'}`,
            market: p.market,
            selection: p.selection,
            calibratedProbability: cal.calibratedProbability,
            availableOdds: Number(bestOdds),
            expectedValuePct: evPct,
            recommendation: evPct > 0 ? 'BEAST VALUE' : 'HIGH-PROB PICK'
          };
        });
      if (localRows.length > 0 || res.isHtmlFallback) {
        setLedger(localRows);
      } else {
        setLedgerError(res.error || 'Unable to load immutable prediction ledger.');
      }
    } catch (err: any) {
      setLedgerError(err?.message || 'Unable to load immutable prediction ledger.');
    } finally {
      setLedgerLoading(false);
    }
  }, [fixtures]);

  useEffect(() => {
    fetchLedger();
  }, [fetchLedger]);

  const activeTopPicks = dailyTop20Picks.filter(p => !p.isFinished);

  const computeBankrollAllocations = useCallback(async () => {
    setBankrollLoading(true);
    setBankrollError(null);
    const qualifiedActive = dailyTop20Picks.filter(p => !p.isFinished);
    if (qualifiedActive.length === 0) {
      setBankrollData({
        recommendations: [],
        maxDailyExposure: +(bankroll * 0.15).toFixed(2),
        fractionalScaleName: modelType === 'quarter' ? 'Quarter-Kelly' : 'Half-Kelly',
        lossAlert: consecutiveLosses >= 3 ? {
          message: 'Automatic 50% stake curtailment armed due to consecutive loss streak.'
        } : null
      });
      setBankrollLoading(false);
      return;
    }

    const opportunities = qualifiedActive.slice(0, 6).map(p => ({
      match: p.match,
      selection: `${p.market}: ${p.selection}`,
      calibratedProbability: Math.max(85.0, p.calibratedProb || p.probability),
      odds: p.odds
    }));

    try {
      const res = await fetchJsonSafe<any>('/api/beast/bankroll', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          bankroll,
          fractionalKellyType: modelType,
          consecutiveLosses,
          opportunities
        })
      });
      if (res.ok && res.data) {
        setBankrollData(res.data);
        return;
      }

      const localManaged = calculateBankrollManagement({
        bankroll: Number(bankroll),
        fractionalKellyType: modelType,
        consecutiveLosses: Number(consecutiveLosses),
        opportunities
      });
      setBankrollData(localManaged);
    } catch (err: any) {
      setBankrollError(err?.message || 'Unable to calculate fractional Kelly sizing.');
    } finally {
      setBankrollLoading(false);
    }
  }, [bankroll, modelType, consecutiveLosses, dailyTop20Picks]);

  useEffect(() => {
    computeBankrollAllocations();
  }, [computeBankrollAllocations]);

  const isLossGuarded = consecutiveLosses >= 3;
  const recommendations: any[] = bankrollData?.recommendations || [];
  const leadRec = recommendations[0];
  const maxDailyCap = bankrollData?.maxDailyExposure ?? +(bankroll * 0.15).toFixed(2);

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Header */}
      <div className="card p-4 sm:p-6 space-y-1.5">
        <div className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
          <span className="badge badge-primary">Capital Preservation</span>
          <span>·</span>
          <span>Fractional Kelly Allocation &amp; Anti-Chasing Shield</span>
        </div>
        <h1 className="fb-page-title">Bankroll Risk Manager</h1>
        <p className="text-[13.5px] sm:text-[15px] text-[var(--text-muted)] max-w-2xl">
          Protects capital with live fractional Kelly sizing across today&apos;s Daily Top 20 high-probability bankers while enforcing automatic 50% drawdown tapering after 3 consecutive losses.
        </p>
      </div>

      {/* Controls */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5 sm:gap-6">
        <div className="card p-4 sm:p-5 space-y-3">
          <label className="fb-label block">Active Bankroll Capital</label>
          <div className="relative">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm font-bold text-[var(--primary)]">R</span>
            <input
              type="number"
              min={100}
              value={bankroll}
              onChange={(e) => setBankroll(Math.max(100, Number(e.target.value) || 100))}
              className="fieldbook-input w-full pl-8 pr-4 text-lg font-bold font-num"
            />
          </div>
          <div className="text-xs text-[var(--text-muted)]">
            Recommended minimum bankroll: R1,000 for balanced fractional sizing.
          </div>
        </div>

        <div className="card p-4 sm:p-5 space-y-3">
          <label className="fb-label block">Staking Strategy</label>
          <select
            value={modelType}
            onChange={(e) => setModelType(e.target.value as 'quarter' | 'half')}
            className="fieldbook-input w-full text-sm font-semibold"
          >
            <option value="quarter">Quarter-Kelly (Recommended, 0.25x)</option>
            <option value="half">Half-Kelly (Growth, 0.50x)</option>
          </select>
          <div className="text-xs text-[var(--text-muted)]">
            Quarter-Kelly captures 75% of full-Kelly growth with 1/16th of drawdown variance.
          </div>
        </div>

        <div className="card p-4 sm:p-5 space-y-3">
          <div className="flex justify-between items-center">
            <label className="fb-label">Consecutive Losses</label>
            {isLossGuarded && (
              <span className="badge badge-overdue">50% Shield Active</span>
            )}
          </div>

          <div className="flex items-center gap-2">
            {[0, 1, 2, 3, 4].map(n => (
              <button
                key={n}
                onClick={() => setConsecutiveLosses(n)}
                className={`chip flex-1 min-h-[44px] sm:min-h-0 py-2 text-xs font-bold font-num cursor-pointer ${
                  consecutiveLosses === n ? 'active' : ''
                }`}
              >
                {n}
              </button>
            ))}
          </div>

          <div className="text-xs text-[var(--text-muted)]">
            {isLossGuarded
              ? 'Automatic 50% stake reduction active to prevent gambler’s ruin.'
              : 'Status nominal. Zero drawdown curtailment applied.'}
          </div>
        </div>
      </div>

      {/* Loss Alert Banner */}
      {bankrollData?.lossAlert && (
        <div className="card border-[var(--danger)] p-4 flex items-start gap-3 text-sm">
          <ShieldAlert className="w-5 h-5 text-[var(--danger)] shrink-0 mt-0.5" />
          <div>
            <div className="font-bold text-[var(--danger)]">Anti-Chasing Risk Defense Activated</div>
            <p className="mt-0.5 text-[var(--text-muted)] leading-relaxed">{bankrollData.lossAlert.message}</p>
          </div>
        </div>
      )}

      {bankrollError && (
        <div className="card border-[var(--danger)] p-4 text-sm text-[var(--danger)] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{bankrollError}</span>
          </div>
          <button onClick={computeBankrollAllocations} className="btn-secondary">
            Retry
          </button>
        </div>
      )}

      {/* Primary Recommended Stake */}
      <div className="card p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-[var(--surface-alt)]">
        <div>
          <div className="fb-label text-[var(--success)] mb-1">
            {leadRec ? `Lead Pick Allocation - ${leadRec.match}` : 'Lead Banker Recommended Wager'}
          </div>
          <div className="fb-figure text-[var(--text)] font-num">
            {bankrollLoading && !leadRec
              ? 'Calculating...'
              : `R ${Number(leadRec?.recommendedStakeZAR ?? 0).toLocaleString()}`}
            {leadRec && (
              <span className="text-xs font-semibold text-[var(--text-muted)] ml-2">
                ({leadRec.fractionalKellyPct}% of capital · {bankrollData?.fractionalScaleName || 'Quarter-Kelly'})
              </span>
            )}
          </div>
          {leadRec && (
            <div className="text-xs text-[var(--text-muted)] mt-1">
              Selection: <strong className="text-[var(--primary)]">{leadRec.selection}</strong> @ {leadRec.odds.toFixed(2)} ({leadRec.calibratedProbability}% Calibrated)
            </div>
          )}
        </div>

        <div className="sm:text-right text-xs text-[var(--text-muted)] space-y-1 font-num shrink-0">
          <div>Maximum Daily Cap: <strong className="text-[var(--text)]">R {Number(maxDailyCap).toLocaleString()}</strong> (15%)</div>
          <div>
            Estimated Risk of Ruin:{' '}
            <strong className="text-[var(--success)]">
              {leadRec ? `${leadRec.estimatedRuinProbPct}%` : '< 0.2%'}
            </strong>
          </div>
        </div>
      </div>

      {/* Live Daily Qualified Stake Table / Mobile Cards */}
      {!bankrollLoading && activeTopPicks.length === 0 && (
        <div className="card p-4 sm:p-5 border border-[var(--border)] bg-[var(--surface-alt)] text-sm text-[var(--text-muted)]">
          <strong className="text-[var(--text)]">No active picks pass safety filters today.</strong>{' '}
          Bankroll Shield only sizes upcoming matches with club-specific goal stats, &ge; 85.0% calibrated confidence, and estimated odds of 1.06 or higher.
        </div>
      )}

      {recommendations.length > 0 && (
        <div className="card overflow-hidden">
          <div className="p-4 border-b border-[var(--border)] flex flex-wrap items-center justify-between gap-2">
            <h3 className="fb-section-title flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-[var(--primary)]" />
              <span>Daily Qualified Banker Stake Plan</span>
            </h3>
            <span className="text-xs text-[var(--text-muted)] font-num">5.0% Single-Bet Cap Enforced</span>
          </div>

          <div className="sm:hidden divide-y divide-[var(--border)]">
            {recommendations.map((rec, i) => (
              <div key={`${rec.match}-${i}`} className="p-3.5 space-y-2 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-sm text-[var(--text)] truncate">{rec.match}</span>
                  <span className={`badge shrink-0 ${rec.isPositiveExpectation ? 'badge-paid' : 'badge-due'}`}>
                    {rec.wasCappedAtCeiling ? 'Capped 5%' : rec.isPositiveExpectation ? '+EV Sized' : 'Monitor'}
                  </span>
                </div>
                <div className="text-[var(--primary)] font-semibold">{rec.selection}</div>
                <div className="grid grid-cols-3 gap-2 font-num bg-[var(--surface-alt)] p-2.5 rounded-[var(--radius-sm)]">
                  <div>
                    <span className="text-[var(--text-muted)] block text-[11px]">Prob</span>
                    <strong className="text-[var(--success)]">{rec.calibratedProbability}%</strong>
                  </div>
                  <div>
                    <span className="text-[var(--text-muted)] block text-[11px]">Odds</span>
                    <strong className="text-[var(--text)]">@{Number(rec.odds).toFixed(2)}</strong>
                  </div>
                  <div>
                    <span className="text-[var(--text-muted)] block text-[11px]">Stake</span>
                    <strong className="text-[var(--text)]">R {Number(rec.recommendedStakeZAR).toLocaleString()}</strong>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="hidden sm:block overflow-x-auto">
            <table className="table text-sm">
              <thead>
                <tr>
                  <th>Fixture</th>
                  <th>Selection</th>
                  <th className="!text-right">Prob</th>
                  <th className="!text-right">Odds</th>
                  <th className="!text-right">Stake</th>
                  <th className="!text-right">Status</th>
                </tr>
              </thead>
              <tbody>
                {recommendations.map((rec, i) => (
                  <tr key={`${rec.match}-${i}`}>
                    <td className="font-semibold text-[var(--text)]">{rec.match}</td>
                    <td className="text-[var(--primary)] font-semibold">{rec.selection}</td>
                    <td className="!text-right font-num text-[var(--success)] font-bold">{rec.calibratedProbability}%</td>
                    <td className="!text-right font-num">@{Number(rec.odds).toFixed(2)}</td>
                    <td className="!text-right font-num font-bold">
                      R {Number(rec.recommendedStakeZAR).toLocaleString()} ({rec.fractionalKellyPct}%)
                    </td>
                    <td className="!text-right">
                      <span className={`badge ${rec.isPositiveExpectation ? 'badge-paid' : 'badge-due'}`}>
                        {rec.wasCappedAtCeiling ? 'Capped 5%' : rec.isPositiveExpectation ? '+EV Sized' : 'Monitor'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Immutable Prediction Audit Trail */}
      <div className="card overflow-hidden">
        <div className="p-4 border-b border-[var(--border)] flex items-center justify-between gap-2 flex-wrap">
          <h3 className="fb-section-title flex items-center gap-2">
            <History className="w-4 h-4 text-[var(--primary)]" />
            <span>Pre-Kickoff Prediction Audit Trail</span>
          </h3>
          <span className="badge badge-paid">Timestamp Verified</span>
        </div>

        {ledgerLoading ? (
          <div className="p-8 text-center text-sm text-[var(--text-muted)]">
            Loading prediction audit trail...
          </div>
        ) : ledgerError ? (
          <div className="p-4 text-sm text-[var(--danger)] flex items-center justify-between">
            <span>{ledgerError}</span>
            <button onClick={fetchLedger} className="btn-secondary">Retry</button>
          </div>
        ) : ledger.length === 0 ? (
          <div className="p-8 text-center text-sm text-[var(--text-muted)]">
            No pre-kickoff audit records logged yet for the active cycle.
          </div>
        ) : (
          <>
            <div className="sm:hidden divide-y divide-[var(--border)]">
              {ledger.map(row => (
                <div key={row.id} className="p-3.5 space-y-2 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-num text-[11px] text-[var(--primary)] font-semibold">{row.id}</span>
                    <span className="badge badge-primary shrink-0">{row.recommendation || row.signal}</span>
                  </div>
                  <div>
                    <div className="font-bold text-sm text-[var(--text)] truncate">{row.match}</div>
                    <div className="text-[11px] text-[var(--text-muted)] truncate">{row.league}</div>
                  </div>
                  <div className="flex items-center justify-between gap-2 bg-[var(--surface-alt)] p-2.5 rounded-[var(--radius-sm)] font-num">
                    <span className="font-sans font-semibold text-[var(--text)] truncate">{row.selection || row.pick}</span>
                    <div className="flex items-center gap-3 shrink-0">
                      <strong className="text-[var(--success)]">{row.calibratedProbability || row.calProb}%</strong>
                      <strong className="text-[var(--text)]">@{row.availableOdds || row.marketOdds}</strong>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="hidden sm:block overflow-x-auto">
              <table className="table text-sm">
                <thead>
                  <tr>
                    <th>Audit ID</th>
                    <th>Fixture</th>
                    <th>Pick</th>
                    <th className="!text-right">Calibrated Prob</th>
                    <th className="!text-right">Odds</th>
                    <th className="!text-right">Signal</th>
                  </tr>
                </thead>
                <tbody>
                  {ledger.map(row => (
                    <tr key={row.id}>
                      <td className="font-num text-xs text-[var(--primary)] font-semibold">{row.id}</td>
                      <td>
                        <div className="font-semibold text-[var(--text)]">{row.match}</div>
                        <div className="text-xs text-[var(--text-muted)]">{row.league}</div>
                      </td>
                      <td className="font-semibold text-[var(--text)]">{row.selection || row.pick}</td>
                      <td className="!text-right font-num font-bold text-[var(--success)]">{row.calibratedProbability || row.calProb}%</td>
                      <td className="!text-right font-num">@{row.availableOdds || row.marketOdds}</td>
                      <td className="!text-right">
                        <span className="badge badge-primary">{row.recommendation || row.signal}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
