import React, { useMemo, useState } from 'react';
import {
  ClipboardList,
  CheckCircle2,
  XCircle,
  MinusCircle,
  Clock,
  RefreshCw,
  Trash2,
  Download,
  Plus
} from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { evaluateLegAgainstScore } from '../utils/fixtureLean.ts';

export type BetStatus = 'PENDING' | 'WON' | 'LOST' | 'VOID';

export interface BetLogLeg {
  id: string;
  matchId?: string;
  fixture: string;
  league?: string;
  market: string;
  selection: string;
  odds: number;
  probability?: number;
  result: BetStatus;
}

export interface BetLogEntry {
  id: string;
  createdAt: string;
  bookmaker: string;
  stakeZAR: number;
  combinedOdds: number;
  status: BetStatus;
  legs: BetLogLeg[];
  notes?: string;
}

export const BET_LOG_STORAGE_KEY = 'hyenax_personal_bet_log_v1';

export function loadBetLog(): BetLogEntry[] {
  try {
    const raw = localStorage.getItem(BET_LOG_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveBetLog(entries: BetLogEntry[]): void {
  try {
    localStorage.setItem(BET_LOG_STORAGE_KEY, JSON.stringify(entries));
  } catch {
    // Ignore storage quota errors silently
  }
}

function deriveSlipStatus(legs: BetLogLeg[]): BetStatus {
  if (!legs.length) return 'PENDING';
  if (legs.some(l => l.result === 'LOST')) return 'LOST';
  if (legs.some(l => l.result === 'PENDING')) return 'PENDING';
  if (legs.every(l => l.result === 'VOID')) return 'VOID';
  return 'WON';
}

function calcEntryPayout(entry: BetLogEntry): number {
  if (entry.status === 'VOID') return entry.stakeZAR;
  if (entry.status === 'WON') {
    // If any leg was voided, recalculate odds from non-voided legs
    const hasVoid = entry.legs.some(l => l.result === 'VOID');
    const effOdds = hasVoid
      ? entry.legs.filter(l => l.result !== 'VOID').reduce((acc, l) => acc * (l.odds || 1), 1)
      : entry.combinedOdds;
    return +(entry.stakeZAR * Math.max(1, effOdds)).toFixed(2);
  }
  return 0;
}

interface PersonalBetLogProps {
  entries: BetLogEntry[];
  onChange: (next: BetLogEntry[]) => void;
}

export const PersonalBetLog: React.FC<PersonalBetLogProps> = ({ entries, onChange }) => {
  const { fixtures, addToast } = useApp();
  const [filter, setFilter] = useState<'ALL' | BetStatus>('ALL');
  const [manualOpen, setManualOpen] = useState(false);
  const [mFixture, setMFixture] = useState('');
  const [mMarket, setMMarket] = useState('Double Chance');
  const [mSelection, setMSelection] = useState('');
  const [mOdds, setMOdds] = useState('1.25');
  const [mStake, setMStake] = useState('100');
  const [mBookie, setMBookie] = useState('Hollywoodbets');
  const [confirmClear, setConfirmClear] = useState(false);

  const stats = useMemo(() => {
    const settled = entries.filter(e => e.status === 'WON' || e.status === 'LOST' || e.status === 'VOID');
    const won = entries.filter(e => e.status === 'WON').length;
    const lost = entries.filter(e => e.status === 'LOST').length;
    const voided = entries.filter(e => e.status === 'VOID').length;
    const pending = entries.filter(e => e.status === 'PENDING').length;

    const staked = settled.reduce((s, e) => s + (Number(e.stakeZAR) || 0), 0);
    const returned = settled.reduce((s, e) => s + calcEntryPayout(e), 0);
    const netPL = +(returned - staked).toFixed(2);
    const roi = staked > 0 ? +((netPL / staked) * 100).toFixed(1) : 0;
    const decided = won + lost;
    const winRate = decided > 0 ? +((won / decided) * 100).toFixed(1) : 0;

    // Streak from most recent decided bets
    let streak = 0;
    let streakType: 'W' | 'L' | '' = '';
    for (const e of entries) {
      if (e.status !== 'WON' && e.status !== 'LOST') continue;
      const cur = e.status === 'WON' ? 'W' : 'L';
      if (!streakType) { streakType = cur; streak = 1; }
      else if (cur === streakType) streak++;
      else break;
    }

    return {
      total: entries.length,
      won,
      lost,
      voided,
      pending,
      staked: +staked.toFixed(2),
      netPL,
      roi,
      winRate,
      streakLabel: streakType ? `${streak}${streakType}` : '-'
    };
  }, [entries]);

  const updateLegResult = (entryId: string, legId: string, result: BetStatus) => {
    const next = entries.map(entry => {
      if (entry.id !== entryId) return entry;
      const updatedLegs = entry.legs.map(l => (l.id === legId ? { ...l, result } : l));
      return {
        ...entry,
        legs: updatedLegs,
        status: deriveSlipStatus(updatedLegs)
      };
    });
    onChange(next);
  };

  const updateSlipStatus = (entryId: string, status: BetStatus) => {
    const next = entries.map(entry => {
      if (entry.id !== entryId) return entry;
      return {
        ...entry,
        status,
        legs: entry.legs.length === 1 ? entry.legs.map(l => ({ ...l, result: status })) : entry.legs
      };
    });
    onChange(next);
  };

  const deleteEntry = (entryId: string) => {
    onChange(entries.filter(e => e.id !== entryId));
  };

  const handleAutoSettle = () => {
    const finishedMap = new Map<string, any>();
    for (const f of fixtures) {
      if (f.matchStatus === 'FINISHED' && f.score) {
        finishedMap.set(f.id, f);
      }
    }

    let updatedLegsCount = 0;
    let manualNeededCount = 0;

    const next = entries.map(entry => {
      if (entry.status !== 'PENDING') return entry;
      let changed = false;
      const updatedLegs = entry.legs.map(leg => {
        if (leg.result !== 'PENDING' || !leg.matchId) return leg;
        const match = finishedMap.get(leg.matchId);
        if (!match) return leg;

        const homeName = match.home?.name || '';
        const awayName = match.away?.name || '';
        const hs = Number(match.score?.home ?? 0);
        const as = Number(match.score?.away ?? 0);
        const res = evaluateLegAgainstScore(leg.selection, leg.market, homeName, awayName, hs, as);
        if (res) {
          changed = true;
          updatedLegsCount++;
          return { ...leg, result: res };
        }
        manualNeededCount++;
        return leg;
      });
      if (!changed) return entry;
      return { ...entry, legs: updatedLegs, status: deriveSlipStatus(updatedLegs) };
    });

    if (updatedLegsCount > 0) {
      onChange(next);
      addToast(
        'Auto-Settle Complete',
        `Updated ${updatedLegsCount} finished leg${updatedLegsCount === 1 ? '' : 's'}${manualNeededCount ? ` (${manualNeededCount} HT/corner leg${manualNeededCount === 1 ? '' : 's'} need manual mark)` : ''}.`,
        'success'
      );
    } else if (manualNeededCount > 0) {
      addToast(
        'Manual Mark Needed',
        `${manualNeededCount} finished leg${manualNeededCount === 1 ? '' : 's'} use HT/corner/shots markets - tap Won, Lost, or Void.`,
        'info'
      );
    } else {
      addToast('Up to Date', 'No pending full-time legs have finished scores yet.', 'info');
    }
  };

  const handleAddManual = (e: React.FormEvent) => {
    e.preventDefault();
    const fixture = mFixture.trim();
    const selection = mSelection.trim();
    const odds = Math.max(1.01, parseFloat(mOdds) || 1.25);
    const stake = Math.max(1, parseFloat(mStake) || 100);
    if (!fixture || !selection) {
      addToast('Missing Details', 'Enter the match and your selection.', 'warning');
      return;
    }

    const entry: BetLogEntry = {
      id: `bet-${Date.now()}`,
      createdAt: new Date().toISOString(),
      bookmaker: mBookie,
      stakeZAR: stake,
      combinedOdds: +odds.toFixed(2),
      status: 'PENDING',
      legs: [{
        id: `leg-${Date.now()}`,
        fixture,
        market: mMarket.trim() || 'Match Market',
        selection,
        odds: +odds.toFixed(2),
        result: 'PENDING'
      }]
    };

    onChange([entry, ...entries]);
    setMFixture('');
    setMSelection('');
    setManualOpen(false);
    addToast('Bet Logged', `${fixture} - ${selection} (@${odds.toFixed(2)}) added to your log.`, 'success');
  };

  const handleExportCsv = () => {
    if (!entries.length) return;
    const header = ['Date', 'Bookmaker', 'Status', 'Stake_ZAR', 'Odds', 'Payout_ZAR', 'Net_PL_ZAR', 'Legs'];
    const rows = entries.map(e => {
      const payout = calcEntryPayout(e);
      const net = e.status === 'PENDING' ? 0 : +(payout - e.stakeZAR).toFixed(2);
      const legsText = e.legs.map(l => `${l.fixture} [${l.market}: ${l.selection} @${l.odds} ${l.result}]`).join(' | ').replace(/"/g, '""');
      return [
        e.createdAt.slice(0, 10),
        `"${e.bookmaker}"`,
        e.status,
        e.stakeZAR.toFixed(2),
        e.combinedOdds.toFixed(2),
        e.status === 'PENDING' ? '' : payout.toFixed(2),
        e.status === 'PENDING' ? '' : net.toFixed(2),
        `"${legsText}"`
      ].join(',');
    });
    const csv = [header.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `hyenax-bet-log-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    addToast('CSV Exported', 'Your personal bet log has been downloaded.', 'success');
  };

  const filtered = filter === 'ALL' ? entries : entries.filter(e => e.status === filter);

  const statusPill = (status: BetStatus) => {
    if (status === 'WON') return 'bg-[#ECFDF5] border-[#A7F3D0] text-[#047857]';
    if (status === 'LOST') return 'bg-[#FFF1F2] border-[#FECDD3] text-[#BE123C]';
    if (status === 'VOID') return 'bg-[#F2EDE4] border-[#D6CCBA] text-[#475569]';
    return 'bg-[#EBF2FF] border-[#BFDBFE] text-[#1D63FF]';
  };

  return (
    <section className="card p-4 sm:p-6 space-y-4 sm:space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-0.5">
          <div className="flex items-center gap-2">
            <ClipboardList className="w-5 h-5 text-[#1D63FF]" />
            <h2 className="fb-section-title">My Personal Win/Loss Bet Log</h2>
          </div>
          <p className="text-xs sm:text-sm text-[#475569]">
            Tracks your real settled bets, profit/loss, and ROI in this browser. Saved separately from the model ledger.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap shrink-0">
          <button
            type="button"
            onClick={handleAutoSettle}
            className="btn-secondary text-xs py-2 px-3"
            title="Auto-check pending full-time bets against finished match scores"
          >
            <RefreshCw className="w-3.5 h-3.5 text-[#1D63FF]" />
            <span>Auto-Check Results</span>
          </button>

          <button
            type="button"
            onClick={() => setManualOpen(prev => !prev)}
            className="button text-xs py-2 px-3"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Bet</span>
          </button>

          {entries.length > 0 && (
            <button
              type="button"
              onClick={handleExportCsv}
              className="btn-secondary text-xs py-2 px-3"
              title="Export bet log as CSV"
            >
              <Download className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">CSV</span>
            </button>
          )}
        </div>
      </div>

      {/* Personal KPIs */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 text-center">
        <div className="p-3 rounded-[var(--radius-sm)] bg-[#F5F7FA] border border-[#E2E8F0]">
          <div className="text-[11px] font-semibold text-[#64748B]">Win Rate</div>
          <div className="text-lg font-bold font-num text-[#0F172A]">{stats.winRate}%</div>
        </div>
        <div className="p-3 rounded-[var(--radius-sm)] bg-[#F5F7FA] border border-[#E2E8F0]">
          <div className="text-[11px] font-semibold text-[#64748B]">Record</div>
          <div className="text-sm sm:text-base font-bold font-num text-[#0F172A]">
            <span className="text-[#047857]">{stats.won}W</span>{' '}
            <span className="text-[#BE123C]">{stats.lost}L</span>{' '}
            <span className="text-[#64748B]">{stats.voided}V</span>
          </div>
        </div>
        <div className="p-3 rounded-[var(--radius-sm)] bg-[#F5F7FA] border border-[#E2E8F0]">
          <div className="text-[11px] font-semibold text-[#64748B]">Staked (Settled)</div>
          <div className="text-base font-bold font-num text-[#0F172A]">R {stats.staked.toLocaleString()}</div>
        </div>
        <div className="p-3 rounded-[var(--radius-sm)] bg-[#F5F7FA] border border-[#E2E8F0]">
          <div className="text-[11px] font-semibold text-[#64748B]">Net Profit/Loss</div>
          <div className={`text-base font-bold font-num ${stats.netPL > 0 ? 'text-[#047857]' : stats.netPL < 0 ? 'text-[#BE123C]' : 'text-[#0F172A]'}`}>
            {stats.netPL >= 0 ? `+R ${stats.netPL.toLocaleString()}` : `-R ${Math.abs(stats.netPL).toLocaleString()}`}
          </div>
        </div>
        <div className="p-3 rounded-[var(--radius-sm)] bg-[#F5F7FA] border border-[#E2E8F0]">
          <div className="text-[11px] font-semibold text-[#64748B]">Real ROI</div>
          <div className={`text-base font-bold font-num ${stats.roi > 0 ? 'text-[#047857]' : stats.roi < 0 ? 'text-[#BE123C]' : 'text-[#0F172A]'}`}>
            {stats.roi > 0 ? `+${stats.roi}%` : `${stats.roi}%`}
          </div>
        </div>
        <div className="p-3 rounded-[var(--radius-sm)] bg-[#F2EDE4] border border-[#D6CCBA]">
          <div className="text-[11px] font-semibold text-[#64748B]">Streak / Pending</div>
          <div className="text-base font-bold font-num text-[#0F172A]">
            {stats.streakLabel} · <span className="text-[#1D63FF]">{stats.pending}P</span>
          </div>
        </div>
      </div>

      {/* Quick Manual Add Form */}
      {manualOpen && (
        <form onSubmit={handleAddManual} className="p-4 rounded-[var(--radius-sm)] bg-[#F2EDE4] border border-[#D6CCBA] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5 text-xs">
          <input
            type="text"
            value={mFixture}
            onChange={(e) => setMFixture(e.target.value)}
            placeholder="Match (e.g. Arsenal vs Chelsea)"
            className="fieldbook-input lg:col-span-2"
            required
          />
          <input
            type="text"
            value={mSelection}
            onChange={(e) => setMSelection(e.target.value)}
            placeholder="Selection (e.g. 1X or Over 1.5)"
            className="fieldbook-input"
            required
          />
          <select
            value={mMarket}
            onChange={(e) => setMMarket(e.target.value)}
            className="fieldbook-input"
          >
            <option>Double Chance</option>
            <option>Match Winner</option>
            <option>Totals (Over/Under)</option>
            <option>Both Teams to Score</option>
            <option>Draw No Bet</option>
            <option>Corners</option>
            <option>Half-Time Market</option>
            <option>Other</option>
          </select>
          <div className="flex gap-2">
            <input
              type="number"
              step="0.01"
              min="1.01"
              value={mOdds}
              onChange={(e) => setMOdds(e.target.value)}
              placeholder="Odds"
              className="fieldbook-input w-full font-num"
              required
            />
            <input
              type="number"
              step="1"
              min="1"
              value={mStake}
              onChange={(e) => setMStake(e.target.value)}
              placeholder="R"
              className="fieldbook-input w-full font-num"
              required
            />
          </div>
          <div className="flex gap-2">
            <select
              value={mBookie}
              onChange={(e) => setMBookie(e.target.value)}
              className="fieldbook-input w-full"
            >
              <option>Hollywoodbets</option>
              <option>Betway</option>
              <option>EasyBet</option>
              <option>Other</option>
            </select>
            <button type="submit" className="button shrink-0 px-3">
              Save
            </button>
          </div>
        </form>
      )}

      {/* Filter Bar */}
      {entries.length > 0 && (
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-1.5 flex-wrap">
            {(['ALL', 'PENDING', 'WON', 'LOST', 'VOID'] as const).map(st => {
              const active = filter === st;
              return (
                <button
                  key={st}
                  type="button"
                  onClick={() => setFilter(st)}
                  className={`chip px-2.5 py-1 text-xs font-semibold cursor-pointer ${active ? 'active' : ''}`}
                >
                  {st === 'ALL' ? `All (${entries.length})` : st}
                </button>
              );
            })}
          </div>

          {confirmClear ? (
            <div className="flex items-center gap-2 text-xs">
              <span className="text-[#BE123C] font-semibold">Clear entire bet log?</span>
              <button
                type="button"
                onClick={() => {
                  onChange([]);
                  setConfirmClear(false);
                }}
                className="px-2.5 py-1 rounded bg-[#BE123C] text-white font-semibold cursor-pointer"
              >
                Yes, clear
              </button>
              <button
                type="button"
                onClick={() => setConfirmClear(false)}
                className="btn-secondary py-1 px-2.5 text-xs"
              >
                Cancel
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmClear(true)}
              className="text-xs font-semibold text-[#64748B] hover:text-[#BE123C] cursor-pointer"
            >
              Clear history
            </button>
          )}
        </div>
      )}

      {/* Bet Entries */}
      {filtered.length === 0 ? (
        <div className="p-8 text-center rounded-[var(--radius-sm)] bg-[#F5F7FA] border border-[#E2E8F0] space-y-1.5">
          <p className="text-sm font-semibold text-[#0F172A]">
            {entries.length === 0 ? 'No bets logged yet' : `No ${filter.toLowerCase()} bets in your log`}
          </p>
          <p className="text-xs text-[#64748B]">
            Add legs to your slip above and click &ldquo;Log Slip to My Bet Log&rdquo;, or tap &ldquo;Add Bet&rdquo; to track a real bet you placed.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map(entry => {
            const payout = calcEntryPayout(entry);
            const net = entry.status === 'PENDING' ? 0 : +(payout - entry.stakeZAR).toFixed(2);
            return (
              <div
                key={entry.id}
                className="rounded-[var(--radius-sm)] border border-[#E2E8F0] bg-white overflow-hidden"
              >
                <div className="p-3 sm:p-3.5 bg-[#F5F7FA] border-b border-[#E2E8F0] flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className={`px-2 py-0.5 rounded border font-bold text-[11px] uppercase ${statusPill(entry.status)}`}>
                      {entry.status}
                    </span>
                    <span className="font-semibold text-[#0F172A]">
                      {entry.legs.length === 1 ? 'Single Bet' : `${entry.legs.length}-Leg Accumulator`}
                    </span>
                    <span className="text-[#64748B]">· {entry.bookmaker}</span>
                    <span className="text-[#64748B] font-num">· {entry.createdAt.slice(0, 10)}</span>
                  </div>

                  <div className="flex items-center gap-3 font-num">
                    <span className="text-[#475569]">
                      R{entry.stakeZAR} @ <strong className="text-[#0F172A]">{entry.combinedOdds.toFixed(2)}</strong>
                    </span>
                    {entry.status !== 'PENDING' && (
                      <span className={`font-bold ${net > 0 ? 'text-[#047857]' : net < 0 ? 'text-[#BE123C]' : 'text-[#475569]'}`}>
                        {net >= 0 ? `+R${net.toFixed(2)}` : `-R${Math.abs(net).toFixed(2)}`}
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => deleteEntry(entry.id)}
                      aria-label="Delete bet entry"
                      className="text-[#64748B] hover:text-[#BE123C] cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="divide-y divide-[#F1F5F9]">
                  {entry.legs.map(leg => (
                    <div
                      key={leg.id}
                      className="p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="font-bold text-[#0F172A] truncate">{leg.fixture}</div>
                        <div className="text-[#475569] truncate">
                          {leg.market}: <strong className="text-[#1D63FF]">{leg.selection}</strong>{' '}
                          <span className="font-num text-[#64748B]">(@{leg.odds.toFixed(2)})</span>
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        {([
                          { st: 'WON' as BetStatus, label: 'Won', Icon: CheckCircle2, cls: 'bg-[#ECFDF5] border-[#6EE7B7] text-[#047857]' },
                          { st: 'LOST' as BetStatus, label: 'Lost', Icon: XCircle, cls: 'bg-[#FFF1F2] border-[#FDA4AF] text-[#BE123C]' },
                          { st: 'VOID' as BetStatus, label: 'Void', Icon: MinusCircle, cls: 'bg-[#F2EDE4] border-[#D6CCBA] text-[#475569]' },
                          { st: 'PENDING' as BetStatus, label: 'Wait', Icon: Clock, cls: 'bg-[#EBF2FF] border-[#93C5FD] text-[#1D63FF]' }
                        ]).map(({ st, label, Icon, cls }) => {
                          const active = leg.result === st;
                          return (
                            <button
                              key={st}
                              type="button"
                              onClick={() => updateLegResult(entry.id, leg.id, st)}
                              className={`px-2 py-1 rounded border text-[11px] font-semibold flex items-center gap-1 cursor-pointer transition-colors ${
                                active ? cls : 'bg-white border-[#E2E8F0] text-[#64748B] hover:bg-[#F5F7FA]'
                              }`}
                            >
                              <Icon className="w-3 h-3" />
                              <span>{label}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>

                {entry.legs.length > 1 && (
                  <div className="px-3 py-2 bg-[#F5F7FA] border-t border-[#E2E8F0] flex items-center justify-end gap-1.5 text-[11px]">
                    <span className="text-[#64748B] mr-1">Override slip:</span>
                    {(['WON', 'LOST', 'VOID', 'PENDING'] as BetStatus[]).map(st => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => updateSlipStatus(entry.id, st)}
                        className={`px-2 py-0.5 rounded border font-semibold cursor-pointer ${
                          entry.status === st ? statusPill(st) : 'bg-white border-[#E2E8F0] text-[#64748B]'
                        }`}
                      >
                        {st}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
};
