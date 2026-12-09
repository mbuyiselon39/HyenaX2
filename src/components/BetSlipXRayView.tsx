import React, { useState } from 'react';
import { useApp } from '../context/AppContext.tsx';
import { fetchJsonSafe } from '../utils/safeFetch.ts';
// @ts-ignore
import { BetSlipXRayEngine } from '../beastEngine.js';
import { Scan } from 'lucide-react';

export const BetSlipXRayView: React.FC = () => {
  const { addToast } = useApp();
  const [slipCode, setSlipCode] = useState<string>('HW-8942-NDLELA');
  const [bookmakerHint, setBookmakerHint] = useState<string>('auto');
  const [isAnalyzing, setIsAnalyzing] = useState<boolean>(false);
  const [analysisResult, setAnalysisResult] = useState<any>(null);

  const presets = [
    { label: 'Hollywoodbets (6 Legs)', code: 'HW-8942-NDLELA', bookmaker: 'hollywoodbets' },
    { label: 'Betway Gold Ticket (3 Legs)', code: 'BW-7731-GOLD', bookmaker: 'betway' },
    { label: 'EasyBet High Conviction (5 Legs)', code: 'EB-3310-SAFE', bookmaker: 'easybet' },
  ];

  const handleAnalyze = async () => {
    if (!slipCode.trim()) {
      addToast('Input Required', 'Please enter a Bet Slip Code or paste bet slip text', 'warning');
      return;
    }
    setIsAnalyzing(true);
    try {
      const res = await fetchJsonSafe<any>('/api/beast/betslip/xray', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          input: slipCode,
          bookmakerHint: bookmakerHint === 'auto' ? undefined : bookmakerHint
        })
      });

      if (res.ok && res.data) {
        setAnalysisResult(res.data);
        addToast('X-Ray Complete', `Parsed ${res.data.legs?.length || 0} legs with full probability audit`, 'success');
      } else {
        const xray = new BetSlipXRayEngine();
        const localData = xray.parseBetSlip(slipCode, bookmakerHint === 'auto' ? 'auto' : bookmakerHint);
        if (localData && !localData.error) {
          setAnalysisResult(localData);
          addToast('X-Ray Complete', `Parsed ${localData.legs?.length || 0} legs via Quantitative X-Ray Engine`, 'success');
        } else {
          addToast('X-Ray Failed', localData?.error || res.error || 'Failed to parse bet slip code', 'error');
        }
      }
    } catch (e: any) {
      addToast('Error', e.message, 'error');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const analysis = analysisResult?.analysis || {};
  const combinedOdds = Number(analysis.combinedOdds ?? analysisResult?.totalOdds ?? 1);
  const trueProb = Number(analysis.trueProbability ?? analysisResult?.compoundTrueProb ?? 0);
  const impliedProbPct = combinedOdds > 1 ? (100 / combinedOdds) : 0;
  const overroundPct = analysisResult?.overroundPct !== undefined
    ? Number(analysisResult.overroundPct)
    : +Math.max(0, impliedProbPct - trueProb).toFixed(1);

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Header */}
      <div className="card p-4 sm:p-6 space-y-1.5">
        <div className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
          <span className="badge badge-primary">Slip Deconstruction</span>
          <span>·</span>
          <span>Bookmaker Margin &amp; Survival Audit</span>
        </div>
        <h1 className="fb-page-title">Bet Slip Code X-Ray</h1>
        <p className="text-[13.5px] sm:text-[15px] text-[var(--text-muted)] max-w-2xl">
          Enter booking codes or paste multi-line bet slip text from Hollywoodbets, Betway, or EasyBet. We de-vig each selection, isolate Dixon-Coles expectation, and flag legs below the 72.0% safety threshold.
        </p>
      </div>

      {/* Input & Presets */}
      <div className="card p-4 sm:p-6 space-y-4">
        <div className="space-y-2">
          <div className="fb-label">Quick Test Presets</div>
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5 sm:flex-wrap">
            {presets.map(p => (
              <button
                key={p.code}
                onClick={() => {
                  setSlipCode(p.code);
                  setBookmakerHint(p.bookmaker);
                }}
                className={`chip shrink-0 min-h-[38px] sm:min-h-0 px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                  slipCode === p.code ? 'active' : ''
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <label className="fb-label block">
            Bet Slip Booking Code or Pasted Multi-Line Slip Text
          </label>
          <div className="flex flex-col gap-3">
            <textarea
              rows={3}
              value={slipCode}
              onChange={(e) => setSlipCode(e.target.value)}
              onKeyDown={(e) => {
                if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') handleAnalyze();
              }}
              placeholder={"e.g. HW-8942-NDLELA or paste multi-line matches:\nArsenal vs Chelsea\n1.85"}
              className="fieldbook-input w-full font-mono text-xs resize-y"
            />

            <div className="flex flex-col sm:flex-row gap-2.5 sm:items-center sm:justify-between">
              <select
                value={bookmakerHint}
                onChange={(e) => setBookmakerHint(e.target.value)}
                className="fieldbook-input w-full sm:w-auto text-xs font-semibold"
              >
                <option value="auto">Auto-Detect Bookmaker</option>
                <option value="hollywoodbets">Hollywoodbets</option>
                <option value="betway">Betway</option>
                <option value="easybet">EasyBet</option>
              </select>

              <button
                onClick={handleAnalyze}
                disabled={isAnalyzing}
                className="button w-full sm:w-auto"
              >
                <Scan className="w-4 h-4" />
                <span>{isAnalyzing ? 'Scanning...' : 'X-Ray Slip'}</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Results Display */}
      {analysisResult && (
        <div className="space-y-4 sm:space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4">
            <div className="card p-3 sm:p-4 space-y-1">
              <span className="fb-label">Bookmaker</span>
              <div className="text-base sm:text-lg font-bold text-[var(--primary)] uppercase truncate">
                {analysisResult.bookmaker || 'Identified'}
              </div>
              {analysis.riskLevel && (
                <div className="text-xs text-[var(--text-muted)] font-num truncate">{analysis.riskLevel}</div>
              )}
            </div>

            <div className="card p-3 sm:p-4 space-y-1">
              <span className="fb-label">Total Quoted Odds</span>
              <div className="fb-figure text-[var(--text)] font-num">
                @{combinedOdds.toFixed(2)}
              </div>
              {analysis.fairTicketOdds && (
                <div className="text-xs text-[var(--text-muted)] font-num">Fair: @{Number(analysis.fairTicketOdds).toFixed(2)}</div>
              )}
            </div>

            <div className="card p-3 sm:p-4 space-y-1">
              <span className="fb-label">True Survival Prob</span>
              <div className="fb-figure text-[var(--success)] font-num">
                {trueProb.toFixed(1)}%
              </div>
              {analysis.expectedValuePct !== undefined && (
                <div className={`text-xs font-num font-bold ${Number(analysis.expectedValuePct) >= 0 ? 'text-[var(--success)]' : 'text-[var(--danger)]'}`}>
                  Ticket EV: {Number(analysis.expectedValuePct) >= 0 ? `+${analysis.expectedValuePct}%` : `${analysis.expectedValuePct}%`}
                </div>
              )}
            </div>

            <div className="card p-3 sm:p-4 space-y-1">
              <span className="fb-label">Implied Vig Spread</span>
              <div className="fb-figure text-[var(--danger)] font-num">
                +{overroundPct.toFixed(1)}%
              </div>
              <div className="text-xs text-[var(--text-muted)] font-num">
                Failure Risk: {Number(analysis.failureProbability ?? (100 - trueProb)).toFixed(1)}%
              </div>
            </div>
          </div>

          <div className="card p-4 sm:p-5 space-y-4">
            <h3 className="fb-section-title">
              Parsed Match Legs ({analysisResult.legs?.length || 0})
            </h3>

            <div className="space-y-2.5">
              {(analysisResult.legs || []).map((leg: any, i: number) => {
                const legProb = Number(leg.calibratedProbability ?? leg.probability ?? leg.trueProb ?? 75);
                const legStatus = legProb < 72.0 ? 'REMOVE' : (leg.status || 'KEEP');
                const badgeClass =
                  legStatus === 'REMOVE'
                    ? 'badge-overdue'
                    : legStatus === 'REPLACE'
                    ? 'badge-due'
                    : 'badge-paid';

                return (
                  <div
                    key={i}
                    className="p-3.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3"
                  >
                    <div className="space-y-0.5 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="w-6 h-6 rounded-full bg-[var(--surface)] border border-[var(--border)] text-xs font-bold font-num flex items-center justify-center text-[var(--text)] shrink-0">
                          {i + 1}
                        </span>
                        <span className="font-bold text-[15px] text-[var(--text)] truncate">
                          {leg.match || leg.fixture}
                        </span>
                      </div>

                      <div className="text-xs text-[var(--primary)] font-semibold pl-8">
                        {leg.market}: <span className="text-[var(--text)]">{leg.selection}</span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-4 pl-8 sm:pl-0 shrink-0">
                      <div className="text-left sm:text-right">
                        <div className="text-sm font-bold text-[var(--text)] font-num">
                          @{Number(leg.odds).toFixed(2)}
                        </div>
                        <div className={`text-xs font-num font-semibold ${legProb >= 72 ? 'text-[var(--success)]' : 'text-[var(--danger)]'}`}>
                          {legProb.toFixed(1)}% Model Prob
                        </div>
                      </div>

                      <span className={`badge ${badgeClass} shrink-0`}>
                        {legStatus}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="p-4 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)] text-sm text-[var(--text)] space-y-1">
              <span className="font-bold text-[var(--primary)] block">
                X-Ray Verdict{analysisResult.ticketVerdict?.rating ? ` · ${analysisResult.ticketVerdict.rating}` : ''}
              </span>
              <span className="text-[var(--text-muted)]">
                {analysisResult.ticketVerdict?.summary || analysisResult.summary || 'Audit complete. Remove any leg below 72.0% calibrated probability.'}
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
