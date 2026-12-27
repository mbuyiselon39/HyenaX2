import React, { useState, useEffect } from 'react';
import { useApp } from '../context/AppContext.tsx';
import { fetchJsonSafe } from '../utils/safeFetch.ts';
// @ts-ignore
import { analyzeAccumulator } from '../beastEngine.js';
import {
  Trash2,
  AlertTriangle,
  Layers,
  Calculator,
  Share2,
  Check,
  BookmarkPlus
} from 'lucide-react';
import { PersonalBetLog, BetLogEntry, loadBetLog, saveBetLog } from './PersonalBetLog.tsx';

export const AccaStudioView: React.FC = () => {
  const {
    accumulatorLegs,
    removeAccaLeg,
    clearAccaLegs,
    accumulatorAnalysis,
    addToast
  } = useApp();

  const [stakeZAR, setStakeZAR] = useState<number>(100);
  const [liveAccaOdds, setLiveAccaOdds] = useState<string>('');
  const [logBookmaker, setLogBookmaker] = useState<string>('Hollywoodbets');
  const [betLogEntries, setBetLogEntries] = useState<BetLogEntry[]>(() => loadBetLog());
  const [activePreset, setActivePreset] = useState<'full' | 'best3' | 'best5'>('full');
  const [optimizedResult, setOptimizedResult] = useState<any>(null);
  const [copiedSlip, setCopiedSlip] = useState<boolean>(false);

  const handleUpdateBetLog = (next: BetLogEntry[]) => {
    setBetLogEntries(next);
    saveBetLog(next);
  };

  const hasSub85Legs = accumulatorLegs.some(l => Number(l.probability ?? 0) < 85.0);

  useEffect(() => {
    setOptimizedResult(null);
    setActivePreset('full');
  }, [accumulatorLegs.length]);

  const handlePreset = async (preset: 'full' | 'best3' | 'best5') => {
    setActivePreset(preset);
    if (preset === 'full' || accumulatorLegs.length <= 1) {
      setOptimizedResult(null);
      return;
    }
    const res = await fetchJsonSafe<any>('/api/beast/accumulator/optimize', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ selections: accumulatorLegs })
    });

    let chosen: any = null;
    if (res.ok && res.data) {
      chosen = preset === 'best3'
        ? res.data.optimizations?.best3CorePicks
        : res.data.optimizations?.best5CorePicks;
    } else {
      const baseAnalysis = analyzeAccumulator(accumulatorLegs);
      const sorted = [...baseAnalysis.legs].sort((a: any, b: any) => b.expectedValuePct - a.expectedValuePct);
      chosen = analyzeAccumulator(sorted.slice(0, preset === 'best3' ? 3 : 5));
    }

    if (chosen) {
      setOptimizedResult(chosen);
      addToast(
        'Optimizer Active',
        `Isolated top ${chosen.count || (preset === 'best3' ? 3 : 5)} highest-EV legs (${chosen.trueProbability}% survival)`,
        'info'
      );
    }
  };

  const legs = accumulatorLegs;
  const activeAnalysis = optimizedResult || accumulatorAnalysis;

  let localCompoundOdds = 1.0;
  let localCompoundProb = 1.0;
  legs.forEach(l => {
    localCompoundOdds *= (l.odds || 1.25);
    localCompoundProb *= ((l.probability || 75) / 100);
  });

  const compoundOdds = Number(activeAnalysis?.combinedOdds ?? activeAnalysis?.compoundOdds ?? localCompoundOdds);
  const trueProbPct = Number(activeAnalysis?.trueProbability ?? activeAnalysis?.compoundTrueProbabilityPct ?? +(localCompoundProb * 100).toFixed(1));
  const failureProbPct = Number(activeAnalysis?.failureProbability ?? +(100 - trueProbPct).toFixed(1));
  const impliedProbPct = compoundOdds > 1 ? +((1 / compoundOdds) * 100).toFixed(1) : 100;
  const houseVigPct = Math.max(0, +(impliedProbPct - trueProbPct).toFixed(1));
  const evPct = activeAnalysis?.expectedValuePct ?? +(((trueProbPct / 100) * compoundOdds - 1) * 100).toFixed(1);
  const payoutZAR = +(stakeZAR * compoundOdds).toFixed(2);
  const profitZAR = +(payoutZAR - stakeZAR).toFixed(2);

  const localWeakest = legs.length > 0
    ? legs.reduce((min, cur) => cur.probability < min.probability ? cur : min, legs[0])
    : null;
  const weakestLink = activeAnalysis?.weakestLink || localWeakest;
  const weakestLegObj = (weakestLink && legs.find(l =>
    (weakestLink.id && l.id === weakestLink.id) ||
    (weakestLink.matchId && l.matchId === weakestLink.matchId && l.selection === weakestLink.selection) ||
    ((weakestLink.fixture || weakestLink.match) && l.fixture === (weakestLink.fixture || weakestLink.match) && l.selection === weakestLink.selection)
  )) || localWeakest;
  const weakestProb = Number(weakestLink?.calibratedProbability ?? weakestLink?.probability ?? localWeakest?.probability ?? 75);

  const handleCopyWhatsAppSlip = async () => {
    const shareLegs: any[] = (optimizedResult && Array.isArray(optimizedResult.legs) && optimizedResult.legs.length > 0)
      ? optimizedResult.legs
      : legs;
    if (!shareLegs.length) return;

    const lines = shareLegs.map((l: any, idx: number) => {
      const fixture = l.fixture || l.match || 'Match';
      const prob = Number(l.calibratedProbability ?? l.probability ?? 0).toFixed(1);
      const odds = Number(l.odds ?? 1).toFixed(2);
      return `${idx + 1}. *${fixture}*\n   ${l.market}: ${l.selection} (@${odds} · ${prob}%)`;
    });

    const summary = [
      `*HyenaX Accumulator Slip (${shareLegs.length} ${shareLegs.length === 1 ? 'Leg' : 'Legs'})*`,
      '',
      ...lines,
      '',
      `Combined Odds: *@${compoundOdds.toFixed(2)}*`,
      `Survival Prob: *${trueProbPct.toFixed(1)}%*`,
      `Stake: R ${stakeZAR} · Est. Payout: *R ${payoutZAR.toLocaleString()}*`
    ].join('\n');

    try {
      if (typeof navigator !== 'undefined' && typeof navigator.share === 'function' && /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent)) {
        await navigator.share({ title: 'HyenaX Accumulator Slip', text: summary });
        addToast('Slip Shared', 'Ready to send on WhatsApp or messaging apps', 'success');
        return;
      }
    } catch {
      // User cancelled or share unavailable - fall through to clipboard copy
    }

    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(summary);
      } else {
        const ta = document.createElement('textarea');
        ta.value = summary;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
      setCopiedSlip(true);
      addToast('Copied for WhatsApp', 'Paste your formatted slip straight into WhatsApp', 'success');
      window.setTimeout(() => setCopiedSlip(false), 2200);
    } catch {
      addToast('Copy Failed', 'Could not copy slip text in this browser', 'error');
    }
  };

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Top Banner */}
      <div className="card p-4 sm:p-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3.5 sm:gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
              <span className="badge badge-primary">Survival Engine</span>
              <span>·</span>
              <span>True Independent Probability &amp; Vig Breakdown</span>
            </div>
            <h1 className="fb-page-title">
              Accumulator Studio &amp; Optimizer
            </h1>
            <p className="text-[13.5px] sm:text-[15px] text-[var(--text-muted)] max-w-2xl">
              Calculates calibrated compound survival probabilities across your selections, isolates the weakest link before staking, and lets you log real wins and losses below.
            </p>
          </div>

          {legs.length > 0 && (
            <button
              onClick={clearAccaLegs}
              className="btn-secondary text-[var(--danger)] border-[var(--danger)]/40 self-start shrink-0"
            >
              <Trash2 className="w-4 h-4" />
              <span>Clear Ticket ({legs.length})</span>
            </button>
          )}
        </div>
      </div>

      {legs.length === 0 ? (
        <div className="card p-12 text-center space-y-3">
          <Layers className="w-10 h-10 text-[var(--primary)] mx-auto" />
          <h3 className="fb-section-title">Your Accumulator Ticket is Empty</h3>
          <p className="text-sm text-[var(--text-muted)] max-w-md mx-auto">
            Browse Daily Top 20, Beast Board, or Fixtures and click Add Acca to test combinations with true mathematical failure-rate modeling.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-6">
          {/* Left 2 Cols: Ticket Legs */}
          <div className="lg:col-span-2 space-y-3.5 sm:space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="fb-section-title flex items-center gap-2">
                <span>Selected Match Legs</span>
                <span className="badge badge-primary font-num">
                  {legs.length}
                </span>
              </h2>

              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar max-w-full">
                {[
                  { id: 'full', label: `Full (${legs.length})` },
                  { id: 'best3', label: 'Best 3 EV' },
                  { id: 'best5', label: 'Best 5 EV' },
                ].map(p => (
                  <button
                    key={p.id}
                    onClick={() => handlePreset(p.id as any)}
                    className={`chip min-h-[38px] sm:min-h-0 px-3 py-1.5 text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 ${
                      activePreset === p.id ? 'active' : ''
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>

            {hasSub85Legs && (
              <div className="p-3 rounded-[var(--radius-sm)] border border-[#D6CCBA] bg-[#F2EDE4] flex items-start gap-2.5 text-xs text-[#0F172A]">
                <AlertTriangle className="w-4 h-4 text-[#B45309] shrink-0 mt-0.5" />
                <div>
                  <strong className="font-semibold">Heads up - contains sub-85% Lean/78%+ legs:</strong> Lower-probability picks pay better odds individually, but multiply your failure risk faster inside multi-leg accumulators. Consider playing them as singles or small doubles.
                </div>
              </div>
            )}

            <div className="space-y-3">
              {legs.map((leg, index) => {
                const isWeakest = !!(weakestLegObj && weakestLegObj.id === leg.id && legs.length > 2);
                const serverLeg = (activeAnalysis?.legs || []).find((sl: any) =>
                  (sl.id && sl.id === leg.id) ||
                  (sl.matchId && sl.matchId === leg.matchId && sl.selection === leg.selection) ||
                  ((sl.fixture || sl.match) === leg.fixture && sl.selection === leg.selection)
                );
                const statusBadge = serverLeg?.status;

                return (
                  <div
                    key={leg.id}
                    className={`card p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 ${
                      isWeakest ? 'border-[var(--danger)]' : ''
                    }`}
                  >
                    <div className="flex items-start sm:items-center gap-3 min-w-0">
                      <span className="w-7 h-7 rounded-full bg-[var(--surface-alt)] border border-[var(--border)] text-xs font-num font-bold flex items-center justify-center text-[var(--text)] shrink-0 mt-0.5 sm:mt-0">
                        {index + 1}
                      </span>

                      <div className="space-y-0.5 min-w-0 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-bold text-[15px] text-[var(--text)] truncate">
                            {leg.fixture}
                          </span>
                          {isWeakest && (
                            <span className="badge badge-overdue shrink-0">
                              Weakest Link
                            </span>
                          )}
                          {statusBadge && !isWeakest && (
                            <span className={`badge shrink-0 ${
                              statusBadge === 'REMOVE' ? 'badge-overdue' :
                              statusBadge === 'REPLACE' ? 'badge-due' :
                              'badge-paid'
                            }`}>
                              {statusBadge}
                            </span>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                          <span className="text-[var(--primary)] font-semibold">{leg.market}:</span>
                          <span className="text-[var(--text)] font-bold">{leg.selection}</span>
                        </div>

                        <div className="text-xs text-[var(--text-muted)] truncate">
                          {leg.league}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-4 pt-2 sm:pt-0 border-t border-[var(--border)]/60 sm:border-t-0 shrink-0 pl-10 sm:pl-0">
                      <div className="text-left sm:text-right">
                        <div className="text-sm font-bold font-num text-[var(--text)]">
                          @{leg.odds.toFixed(2)}
                        </div>
                        <div className="text-xs font-num text-[var(--success)] font-semibold">
                          {Number(serverLeg?.calibratedProbability ?? leg.probability).toFixed(1)}% True Prob
                        </div>
                      </div>

                      <button
                        onClick={() => removeAccaLeg(leg.id)}
                        className="min-w-[44px] min-h-[44px] sm:min-w-0 sm:min-h-0 flex items-center justify-center p-2 rounded-[var(--radius-sm)] text-[var(--text-muted)] hover:text-[var(--danger)] hover:bg-[var(--surface-alt)] border border-[var(--border)] sm:border-transparent transition-colors cursor-pointer"
                        title="Remove leg"
                        aria-label={`Remove ${leg.selection}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Weakest Link Alert */}
            {weakestLegObj && legs.length > 2 && (
              <div className="card border-[var(--danger)] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-3 min-w-0">
                  <AlertTriangle className="w-5 h-5 text-[var(--danger)] shrink-0 mt-0.5" />
                  <div className="space-y-1 text-sm min-w-0">
                    <div className="font-bold text-[var(--danger)]">
                      Weakest Link Optimization Alert
                    </div>
                    <div className="text-[var(--text-muted)] leading-relaxed">
                      <strong className="text-[var(--text)]">{weakestLegObj.fixture} - {weakestLegObj.selection}</strong> carries the lowest survival expectation ({weakestProb.toFixed(1)}%). Trimming it raises ticket survival from <strong className="text-[var(--text)]">{trueProbPct.toFixed(1)}%</strong> to <strong className="text-[var(--success)]">{Math.min(99, +(trueProbPct / Math.max(0.01, weakestProb / 100)).toFixed(1))}%</strong>.
                    </div>
                  </div>
                </div>
                <button
                  onClick={() => {
                    removeAccaLeg(weakestLegObj.id);
                    addToast('Weakest Link Removed', `Removed ${weakestLegObj.fixture} (${weakestLegObj.selection}) to raise survival odds.`, 'success');
                  }}
                  className="btn-secondary border-[var(--danger)]/50 text-[var(--danger)] hover:bg-[var(--danger)]/10 shrink-0 whitespace-nowrap"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>Remove Weakest Link</span>
                </button>
              </div>
            )}
          </div>

          {/* Right Col: Mathematical Ticket Summary */}
          <div className="space-y-4">
            <div className="card p-5 space-y-4">
              <div className="flex items-center justify-between border-b border-[var(--border)] pb-3">
                <h3 className="fb-section-title flex items-center gap-2">
                  <Calculator className="w-4 h-4 text-[var(--primary)]" />
                  <span>Ticket Summary</span>
                </h3>

                <span className="badge badge-primary font-num">
                  {activeAnalysis?.count ?? legs.length} Legs
                </span>
              </div>

              <div className="space-y-3 text-sm">
                <div className="flex items-center justify-between">
                  <span className="text-[var(--text-muted)]">Combined Odds</span>
                  <span className="font-bold text-xl text-[var(--primary)] font-num">
                    @{compoundOdds.toFixed(2)}
                  </span>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-[var(--text-muted)]">True Survival Probability</span>
                  <span className={`font-num font-bold ${trueProbPct > 50 ? 'text-[var(--success)]' : trueProbPct > 25 ? 'text-[var(--warning)]' : 'text-[var(--danger)]'}`}>
                    {trueProbPct.toFixed(1)}%
                  </span>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-[var(--text-muted)]">Ticket Failure Risk</span>
                  <span className="font-num font-semibold text-[var(--danger)]">
                    {failureProbPct.toFixed(1)}%
                  </span>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-[var(--text-muted)]">Net Ticket Edge (+EV)</span>
                  <span className={`font-num font-bold ${Number(evPct) >= 0 ? 'text-[var(--success)]' : 'text-[var(--danger)]'}`}>
                    {Number(evPct) >= 0 ? `+${evPct}%` : `${evPct}%`}
                  </span>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-[var(--text-muted)]">Implied vs Model Gap</span>
                  <span className="font-num text-xs text-[var(--text)]">
                    {impliedProbPct}% imp · +{houseVigPct.toFixed(1)}% vig
                  </span>
                </div>
              </div>

              {/* Stake Slider */}
              <div className="pt-3 border-t border-[var(--border)] space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="fb-label">Stake Amount</span>
                  <span className="font-bold text-[var(--text)] font-num text-sm">
                    R {stakeZAR}
                  </span>
                </div>

                <input
                  type="range"
                  min="20"
                  max="1000"
                  step="10"
                  value={stakeZAR}
                  onChange={(e) => setStakeZAR(Number(e.target.value))}
                  className="w-full accent-[var(--primary)] cursor-pointer"
                />

                <div className="flex justify-between text-[11px] text-[var(--text-muted)] font-num">
                  <span>R20</span>
                  <span>R250</span>
                  <span>R500</span>
                  <span>R1000</span>
                </div>
              </div>

              {/* Real Betting-App Odds Check */}
              <div className="pt-3 border-t border-[var(--border)] space-y-2 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <label htmlFor="live-acca-odds" className="font-semibold text-[var(--text)]">
                    Real Slip Odds Check
                  </label>
                  <span className="font-num text-[var(--text-muted)]">
                    Fair: <strong className="text-[var(--text)]">@{(100 / Math.max(0.5, trueProbPct)).toFixed(2)}</strong>
                  </span>
                </div>
                <input
                  id="live-acca-odds"
                  type="number"
                  step="0.01"
                  min="1.01"
                  value={liveAccaOdds}
                  onChange={(e) => setLiveAccaOdds(e.target.value)}
                  placeholder={`Est. @${compoundOdds.toFixed(2)}`}
                  className="fieldbook-input w-full py-1.5 text-xs font-num font-bold"
                />
                {(() => {
                  const lo = parseFloat(liveAccaOdds);
                  if (!Number.isFinite(lo) || lo <= 1.0) return null;
                  const liveEv = +(((trueProbPct / 100) * lo - 1) * 100).toFixed(1);
                  const livePay = +(stakeZAR * lo).toFixed(2);
                  return (
                    <div className="p-2.5 rounded-[var(--radius-sm)] bg-[var(--surface-alt)] border border-[var(--border)] flex items-center justify-between gap-2 font-num">
                      <span className={`font-bold ${liveEv >= 1.5 ? 'text-[var(--success)]' : liveEv >= -2 ? 'text-[var(--text)]' : 'text-[var(--danger)]'}`}>
                        {liveEv >= 0 ? `+${liveEv}% Edge` : `${liveEv}% Underpaid`}
                      </span>
                      <span className="text-[var(--text)]">
                        Pays <strong>R {livePay.toLocaleString()}</strong>
                      </span>
                    </div>
                  );
                })()}
              </div>

              {/* Payout Box */}
              <div className="p-4 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)] space-y-1 text-center">
                <div className="fb-label text-[var(--success)]">
                  Estimated Payout
                </div>
                <div className="fb-figure text-[var(--success)] font-num">
                  R {payoutZAR.toLocaleString()}
                </div>
                <div className="text-xs text-[var(--text-muted)] font-num">
                  Net Profit: +R {profitZAR.toLocaleString()}
                </div>
              </div>

              {/* Bookmaker + Log Slip to Personal Win/Loss Log */}
              <div className="pt-2 border-t border-[var(--border)] space-y-2">
                <div className="flex items-center gap-2">
                  <select
                    value={logBookmaker}
                    onChange={(e) => setLogBookmaker(e.target.value)}
                    aria-label="Bookmaker for logged slip"
                    className="fieldbook-input py-1.5 text-xs font-semibold flex-1"
                  >
                    <option>Hollywoodbets</option>
                    <option>Betway</option>
                    <option>EasyBet</option>
                    <option>Other</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => {
                      const sourceLegs: any[] = (optimizedResult && Array.isArray(optimizedResult.legs) && optimizedResult.legs.length > 0)
                        ? optimizedResult.legs
                        : legs;
                      if (!sourceLegs.length) return;
                      const parsedLive = parseFloat(liveAccaOdds);
                      const effOdds = (Number.isFinite(parsedLive) && parsedLive > 1.0) ? parsedLive : compoundOdds;
                      const entry: BetLogEntry = {
                        id: `slip-${Date.now()}`,
                        createdAt: new Date().toISOString(),
                        bookmaker: logBookmaker,
                        stakeZAR,
                        combinedOdds: +effOdds.toFixed(2),
                        status: 'PENDING',
                        legs: sourceLegs.map((l: any, i: number) => ({
                          id: `leg-${Date.now()}-${i}`,
                          matchId: l.matchId,
                          fixture: l.fixture || l.match || 'Match',
                          league: l.league,
                          market: l.market || 'Market',
                          selection: l.selection || 'Pick',
                          odds: Number(l.odds || 1.25),
                          probability: Number(l.calibratedProbability ?? l.probability ?? 0),
                          result: 'PENDING'
                        }))
                      };
                      handleUpdateBetLog([entry, ...betLogEntries]);
                      addToast('Slip Logged', `Saved ${sourceLegs.length}-leg ticket (R${stakeZAR} @ ${effOdds.toFixed(2)}) to your Bet Log.`, 'success');
                    }}
                    className="btn-secondary text-xs py-2 px-3 shrink-0 border-[#BFDBFE] text-[#1D63FF] bg-[#EBF2FF] hover:bg-[#DBEAFE]"
                  >
                    <BookmarkPlus className="w-4 h-4" />
                    <span>Log Slip</span>
                  </button>
                </div>
              </div>

              {/* WhatsApp Copy / Share Slip */}
              <button
                onClick={handleCopyWhatsAppSlip}
                className="button w-full"
              >
                {copiedSlip ? <Check className="w-4 h-4" /> : <Share2 className="w-4 h-4" />}
                <span>{copiedSlip ? 'Copied for WhatsApp!' : 'Copy / Share for WhatsApp'}</span>
              </button>

              {/* Risk Protocol */}
              <div className="text-xs text-[var(--text-muted)] bg-[var(--surface-alt)] p-3 rounded-[var(--radius-sm)] border border-[var(--border)] space-y-1">
                <span className="font-bold text-[var(--text)] block">Stake Discipline Guard</span>
                Cap single accumulator exposure at 3% of bankroll whenever compound survival falls below 40%.
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Always-accessible Personal Win/Loss Bet Log */}
      <PersonalBetLog entries={betLogEntries} onChange={handleUpdateBetLog} />
    </div>
  );
};
