import React, { useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Sliders
} from 'lucide-react';

export const RealityCheckView: React.FC = () => {
  const [legs, setLegs] = useState<number>(5);
  const [avgProb, setAvgProb] = useState<number>(80);
  const [avgOdds, setAvgOdds] = useState<number>(1.45);
  const [openBlindspot, setOpenBlindspot] = useState<number | null>(0);

  const p = Math.max(0.1, Math.min(0.99, avgProb / 100));
  const n = Math.max(1, Math.min(15, legs));
  const rOdds = Math.max(1.05, Math.min(10.0, avgOdds));
  const winProb = Math.pow(p, n);
  const bustProb = Math.max(0, 1 - winProb);
  const compoundOdds = Math.pow(rOdds, n);
  const fairOdds = winProb > 0 ? 1 / winProb : 999;
  const houseVigPct = fairOdds > 0 ? Math.max(0, ((fairOdds - compoundOdds) / fairOdds) * 100) : 0;

  const blindspots = [
    {
      title: '1. The Compound House Vig Trap in Accumulators',
      summary: 'Why 10 legs at 1.25 is mathematically lethal to your bankroll.',
      body: 'Every time you add a leg to an accumulator, you multiply not just the odds, but also the bookmaker’s profit margin. An individual 1.25 pick might carry a 5% margin, but a 10-leg slip compounds this house advantage to over 40%, guaranteeing long-term negative expectation regardless of how "safe" the names seem.'
    },
    {
      title: '2. The Fallacy of "Sure Wins" in Domestic Derbies',
      summary: 'Why local rivalries break statistical expected goals models.',
      body: 'In rivalry matches (like Kaizer Chiefs vs Orlando Pirates, or Arsenal vs Tottenham), adrenaline and crowd psychology distort standard form metrics. Red cards increase by 240%, fouls rise by 35%, and favorites fail to cover their opening lines 28% more often than in neutral domestic games.'
    },
    {
      title: '3. Layer 18: The 72-Hour UEFA & Travel Hangover',
      summary: 'Midweek European travel creates silent weekend rotation shocks.',
      body: 'Teams returning from long midweek flights (over 800 km) experience measurable neuromuscular fatigue. When top clubs face domestic underdogs within 72 hours of a Champions League clash, managers frequently rotate key creators, suppressing attacking output by an average of -0.38 xG.'
    },
    {
      title: '4. The Loss-Chasing Gambler’s Ruin Spiral',
      summary: 'Martingale and doubling down after losses guarantee mathematical liquidation.',
      body: 'Doubling stake sizes after consecutive losses guarantees account ruin when encountering inevitable 4-to-6 loss clusters. HyenaX enforces strict Quarter-Kelly sizing with an automatic 50% defensive stake reduction after 3 consecutive losses.'
    },
    {
      title: '5. Bookmaker Trap Lines & Opening Price Drift',
      summary: 'Recognizing when retail bookies intentionally price public favorites too generously.',
      body: 'When a heavy public favorite (e.g., Real Madrid at home) is priced at 1.70 when Poisson models indicate 1.45, retail bettors rush to back it. Frequently, bookmaker risk desks know key starters are benched before public lineups drop. HyenaX freezes bets if opening lines drift more than ±1.5% in the final 4 hours.'
    }
  ];

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Banner */}
      <div className="card p-4 sm:p-6 space-y-1.5">
        <div className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
          <span className="badge badge-overdue">Anti-Loss Shield</span>
          <span>·</span>
          <span>Responsible Quantitative Staking &amp; Ruin Prevention</span>
        </div>
        <h1 className="fb-page-title">Reality Check &amp; Ruin Calculator</h1>
        <p className="text-[13.5px] sm:text-[15px] text-[var(--text-muted)] max-w-2xl">
          Expose hidden compounding margins that drain accumulators and simulate true survival rates alongside our strict &ge; 72.0% high-probability selection floor.
        </p>
      </div>

      {/* Ruin Simulator Card */}
      <div className="card p-4 sm:p-6 space-y-4 sm:space-y-5">
        <h3 className="fb-section-title flex items-center gap-2">
          <Sliders className="w-4 h-4 text-[var(--primary)]" />
          <span>Interactive Accumulator Ruin Simulator</span>
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="space-y-2">
            <div className="flex justify-between text-xs">
              <span className="fb-label">Ticket Legs</span>
              <span className="font-bold font-num text-[var(--primary)]">{legs} Legs</span>
            </div>
            <input
              type="range"
              min="1"
              max="12"
              value={legs}
              onChange={(e) => setLegs(Number(e.target.value))}
              className="w-full accent-[var(--primary)] cursor-pointer"
            />
          </div>

          <div className="space-y-2">
            <div className="flex justify-between text-xs">
              <span className="fb-label">Avg Leg Win Probability</span>
              <span className="font-bold font-num text-[var(--primary)]">{avgProb}%</span>
            </div>
            <input
              type="range"
              min="50"
              max="95"
              value={avgProb}
              onChange={(e) => setAvgProb(Number(e.target.value))}
              className="w-full accent-[var(--primary)] cursor-pointer"
            />
          </div>

          <div className="space-y-2">
            <div className="flex justify-between text-xs">
              <span className="fb-label">Avg Leg Retail Odds</span>
              <span className="font-bold font-num text-[var(--primary)]">@{avgOdds.toFixed(2)}</span>
            </div>
            <input
              type="range"
              min="1.15"
              max="2.50"
              step="0.05"
              value={avgOdds}
              onChange={(e) => setAvgOdds(Number(e.target.value))}
              className="w-full accent-[var(--primary)] cursor-pointer"
            />
          </div>
        </div>

        {/* Output Metrics */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4 pt-2">
          <div className="p-3 sm:p-4 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)] text-center space-y-1">
            <div className="fb-label">Total Compound Odds</div>
            <div className="fb-figure text-[var(--text)] font-num">@{compoundOdds.toFixed(2)}</div>
          </div>

          <div className="p-3 sm:p-4 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)] text-center space-y-1">
            <div className="fb-label text-[var(--danger)]">Ticket Failure Prob</div>
            <div className="fb-figure text-[var(--danger)] font-num">{(bustProb * 100).toFixed(1)}%</div>
          </div>

          <div className="p-3 sm:p-4 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)] text-center space-y-1">
            <div className="fb-label text-[var(--success)]">True Win Probability</div>
            <div className="fb-figure text-[var(--success)] font-num">{(winProb * 100).toFixed(1)}%</div>
          </div>

          <div className="p-3 sm:p-4 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-alt)] text-center space-y-1">
            <div className="fb-label text-[var(--warning)]">Compound House Margin</div>
            <div className="fb-figure text-[var(--warning)] font-num">+{houseVigPct.toFixed(1)}%</div>
          </div>
        </div>
      </div>

      {/* 5 Blindspots */}
      <div className="space-y-3">
        <h3 className="fb-section-title">5 Critical Sports Betting Blindspots</h3>

        {blindspots.map((item, index) => {
          const isOpen = openBlindspot === index;
          return (
            <div key={index} className="card overflow-hidden">
              <button
                onClick={() => setOpenBlindspot(isOpen ? null : index)}
                aria-expanded={isOpen}
                className="w-full p-4 text-left flex items-center justify-between gap-3 hover:bg-[var(--surface-alt)] transition-colors cursor-pointer"
              >
                <div>
                  <div className="font-bold text-[15px] text-[var(--text)]">{item.title}</div>
                  <div className="text-xs text-[var(--text-muted)] mt-0.5">{item.summary}</div>
                </div>
                {isOpen ? (
                  <ChevronUp className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
                )}
              </button>

              {isOpen && (
                <div className="p-4 border-t border-[var(--border)] text-sm text-[var(--text-muted)] leading-relaxed bg-[var(--surface-alt)]">
                  {item.body}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
