import { Fixture } from '../types.ts';
import { isWinnerAndDoubleChanceOnlyLeague } from '../marketRules.js';

export type LeanTier = 'STRONG_LEAN' | 'MODERATE_LEAN' | 'CAUTION_LEAN';

export interface FixtureLeanPick {
  market: string;
  marketCategory: 'WINNERS_DC' | 'GOAL_OVERS_UNDERS' | 'BTTS' | 'EXACT_SCORE';
  selection: string;
  probability: number; // Honestly capped at <= 84.9 so it never impersonates a >= 85% Banker
  fairOdds: number;
  estimatedOdds: number;
  lowPay: boolean;
  tier: LeanTier;
  tierLabel: string;
  syndicateVotes: number;
  syndicateTotal: number;
  reason: string;
  isLean: true;
}

export interface FixtureLeanSummary {
  topLean: FixtureLeanPick;
  alternatives: FixtureLeanPick[];
  mostLikelyScore: string;
  expectedGoals: { home: number; away: number; total: number };
  whyNot85: string;
  isLimitedData: boolean;
  isWinnerDcOnly: boolean;
}

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

function poissonPmf(lambda: number, k: number): number {
  if (lambda <= 0) return k === 0 ? 1 : 0;
  let fact = 1;
  for (let i = 2; i <= k; i++) fact *= i;
  return (Math.exp(-lambda) * Math.pow(lambda, k)) / fact;
}

function formPoints(form?: string[]): number {
  if (!Array.isArray(form) || form.length === 0) return 0.5;
  let total = 0;
  let count = 0;
  for (const r of form.slice(0, 5)) {
    const c = String(r || '').toUpperCase().trim();
    if (c === 'W') { total += 1; count++; }
    else if (c === 'D') { total += 0.35; count++; }
    else if (c === 'L') { total += 0; count++; }
  }
  return count > 0 ? total / count : 0.5;
}

function getTier(prob: number): { tier: LeanTier; label: string } {
  if (prob >= 74.0) return { tier: 'STRONG_LEAN', label: 'Strong Lean (Sub-85%)' };
  if (prob >= 62.0) return { tier: 'MODERATE_LEAN', label: 'Moderate Lean' };
  return { tier: 'CAUTION_LEAN', label: 'High-Variance Lean' };
}

function toRealisticBookieOdds(fairProbPct: number): number {
  const p = clamp(fairProbPct / 100, 0.05, 0.96);
  // Apply realistic ~6.5% sportsbook overround margin
  const bookieProb = clamp(p * 1.065, 0.06, 0.985);
  return Math.max(1.02, +(1 / bookieProb).toFixed(2));
}

function countSyndicateVotes(syndicatePreds: any[], matcher: (pick: string) => boolean): number {
  let votes = 0;
  for (const p of syndicatePreds) {
    const label = String(p?.pick || p?.selection || '').trim().toUpperCase();
    if (matcher(label)) votes++;
  }
  return votes;
}

/**
 * Generates honest, sportsbook-legal, sub-85% "Best Available Leans" for any fixture
 * that did not clear the strict >= 85.0% 6-pass Banker Gate.
 *
 * - Never modifies or inflates verified >= 85.0% Banker picks.
 * - Strictly respects Winner & Double-Chance-Only leagues (Ghana, Cameroon, Senegal, Angola).
 * - Flags dead/ultra-low odds (< 1.06) so playable leans are prioritized first.
 */
export function computeFixtureLeanSummary(match: Fixture): FixtureLeanSummary {
  const leagueId = match.league?.id || '';
  const isWinnerDcOnly = isWinnerAndDoubleChanceOnlyLeague(leagueId);

  const hXgFor = Number(match.home?.xgFor || 0);
  const hXgAg = Number(match.home?.xgAgainst || 0);
  const aXgFor = Number(match.away?.xgFor || 0);
  const aXgAg = Number(match.away?.xgAgainst || 0);

  const hasValidXg = hXgFor > 0 && aXgFor > 0;
  const isLimitedData = !hasValidXg || Math.abs(hXgFor - aXgFor) < 0.001;

  const hRating = Number(match.home?.rating || 72);
  const aRating = Number(match.away?.rating || 72);
  const ratingDiff = hRating - aRating;

  const hForm = formPoints(match.home?.form);
  const aForm = formPoints(match.away?.form);
  const formDiff = hForm - aForm;

  const h2hMeetings = Array.isArray((match as any).h2h?.last8Meetings) ? (match as any).h2h.last8Meetings : [];
  let h2hTilt = 0;
  if (h2hMeetings.length > 0) {
    let hw = 0, aw = 0;
    for (const mt of h2hMeetings) {
      if (mt?.outcome === 'H') hw++;
      else if (mt?.outcome === 'A') aw++;
    }
    h2hTilt = (hw - aw) / h2hMeetings.length;
  }

  // Base expected goals from real team stats (or balanced rating fallback)
  let lamH = hasValidXg
    ? ((hXgFor + (aXgAg > 0 ? aXgAg : hXgFor)) / 2) * 1.06
    : 1.38 + ratingDiff * 0.025;
  let lamA = hasValidXg
    ? ((aXgFor + (hXgAg > 0 ? hXgAg : aXgFor)) / 2) * 0.94
    : 1.15 - ratingDiff * 0.022;

  // Gentle, bounded rating + form + H2H adjustment
  const strengthAdj = clamp(ratingDiff * 0.009 + formDiff * 0.08 + h2hTilt * 0.07, -0.18, 0.18);
  lamH = clamp(lamH * (1 + strengthAdj), 0.45, 3.2);
  lamA = clamp(lamA * (1 - strengthAdj * 0.85), 0.40, 3.0);

  // Independent Poisson grid (0..7 goals each)
  const MAX_G = 7;
  let pHome = 0, pDraw = 0, pAway = 0;
  let pOver15 = 0, pUnder35 = 0, pBttsYes = 0;
  let bestScoreP = -1;
  let bestScoreStr = '1-1';

  const hProbs = Array.from({ length: MAX_G + 1 }, (_, i) => poissonPmf(lamH, i));
  const aProbs = Array.from({ length: MAX_G + 1 }, (_, j) => poissonPmf(lamA, j));

  for (let i = 0; i <= MAX_G; i++) {
    for (let j = 0; j <= MAX_G; j++) {
      const p = hProbs[i] * aProbs[j];
      if (i > j) pHome += p;
      else if (i === j) pDraw += p;
      else pAway += p;

      const total = i + j;
      if (total >= 2) pOver15 += p;
      if (total <= 3) pUnder35 += p;
      if (i >= 1 && j >= 1) pBttsYes += p;

      if (p > bestScoreP && i <= 4 && j <= 4) {
        bestScoreP = p;
        bestScoreStr = `${i}-${j}`;
      }
    }
  }

  // Normalize 1X2 just in case of tail mass beyond 7 goals
  const sum1x2 = pHome + pDraw + pAway || 1;
  pHome /= sum1x2;
  pDraw /= sum1x2;
  pAway /= sum1x2;

  const p1X = pHome + pDraw;
  const pX2 = pDraw + pAway;
  const pBttsNo = Math.max(0.05, 1 - pBttsYes);

  const nonDraw = pHome + pAway || 1;
  const pDnbH = pHome / nonDraw;
  const pDnbA = pAway / nonDraw;

  // Read optional third-party syndicate consensus (12 feeds)
  const syndicate = match.thirdPartySyndicate;
  const syndicatePreds = Array.isArray(syndicate?.predictions) ? syndicate.predictions : [];
  const synTotal = syndicatePreds.length;

  const synScoreRaw = String(syndicate?.mostFrequentScore || '').replace(/\s+/g, '');
  const displayScore = /^\d+-\d+$/.test(synScoreRaw) ? synScoreRaw : bestScoreStr;

  const blend = (modelPct: number, votes: number, maxBoost = 5.5): number => {
    if (synTotal === 0) return clamp(modelPct, 20, 84.9);
    const synShare = votes / synTotal;
    // Gentle blend only when syndicate feeds show meaningful support
    const delta = (synShare - 0.5) * 2 * maxBoost;
    return clamp(modelPct + delta, 20, 84.9);
  };

  const buildPick = (
    market: string,
    marketCategory: FixtureLeanPick['marketCategory'],
    selection: string,
    rawProbPct: number,
    synVotes: number
  ): FixtureLeanPick => {
    // Hard honest ceiling: never exceed 84.9% in sub-85 lean mode
    const probability = +clamp(rawProbPct, 25, 84.9).toFixed(1);
    const fairOdds = +(100 / Math.max(1, probability)).toFixed(2);
    const estimatedOdds = toRealisticBookieOdds(probability);
    const lowPay = estimatedOdds < 1.06;
    const { tier, label } = getTier(probability);

    const votePhrase = synTotal > 0 && synVotes > 0
      ? ` Backed by ${synVotes}/${synTotal} syndicate feeds.`
      : '';
    const edgeNote = Math.abs(ratingDiff) >= 6
      ? `${ratingDiff > 0 ? match.home.name : match.away.name} holds a +${Math.abs(ratingDiff)} rating edge.`
      : `Balanced ratings (${hRating} vs ${aRating}); safety-first market chosen.`;

    return {
      market,
      marketCategory,
      selection,
      probability,
      fairOdds,
      estimatedOdds,
      lowPay,
      tier,
      tierLabel: label,
      syndicateVotes: synVotes,
      syndicateTotal: synTotal,
      reason: `${edgeNote}${votePhrase}`,
      isLean: true
    };
  };

  const candidates: FixtureLeanPick[] = [];

  // Core Winner & Double Chance (always legal on every league)
  const v1X = countSyndicateVotes(syndicatePreds, s => s === '1X' || s === '1' || s.includes('HOME'));
  const vX2 = countSyndicateVotes(syndicatePreds, s => s === 'X2' || s === '2' || s.includes('AWAY'));
  const v1 = countSyndicateVotes(syndicatePreds, s => s === '1' || s === 'HOME WIN');
  const v2 = countSyndicateVotes(syndicatePreds, s => s === '2' || s === 'AWAY WIN');

  candidates.push(buildPick('Double Chance', 'WINNERS_DC', `1X (${match.home.name} or Draw)`, blend(p1X * 100, v1X), v1X));
  candidates.push(buildPick('Double Chance', 'WINNERS_DC', `X2 (${match.away.name} or Draw)`, blend(pX2 * 100, vX2), vX2));
  candidates.push(buildPick('Match Result (1X2)', 'WINNERS_DC', `${match.home.name} Win`, blend(pHome * 100, v1), v1));
  candidates.push(buildPick('Match Result (1X2)', 'WINNERS_DC', `${match.away.name} Win`, blend(pAway * 100, v2), v2));

  // Extended sportsbook markets ONLY if league is not Winner & Double-Chance-Only
  // Note: Under 4.5 is intentionally excluded here because real sportsbooks often price it at dead odds (~1.02-1.05).
  if (!isWinnerDcOnly) {
    const vO15 = countSyndicateVotes(syndicatePreds, s => s.includes('O1.5') || s.includes('OVER 1.5'));
    const vU35 = countSyndicateVotes(syndicatePreds, s => s.includes('U3.5') || s.includes('UNDER 3.5'));
    const vBttsY = countSyndicateVotes(syndicatePreds, s => s.includes('BTTS YES') || s === 'GG');
    const vBttsN = countSyndicateVotes(syndicatePreds, s => s.includes('BTTS NO') || s === 'NG');

    candidates.push(buildPick('Draw No Bet', 'WINNERS_DC', `${match.home.name} (DNB)`, blend(pDnbH * 100, v1X, 3.5), v1X));
    candidates.push(buildPick('Draw No Bet', 'WINNERS_DC', `${match.away.name} (DNB)`, blend(pDnbA * 100, vX2, 3.5), vX2));
    candidates.push(buildPick('Totals (Over/Under)', 'GOAL_OVERS_UNDERS', 'Over 1.5 Match Goals', blend(pOver15 * 100, vO15, 4.0), vO15));
    candidates.push(buildPick('Totals (Over/Under)', 'GOAL_OVERS_UNDERS', 'Under 3.5 Match Goals', blend(pUnder35 * 100, vU35, 3.5), vU35));
    candidates.push(buildPick('Both Teams to Score', 'BTTS', 'BTTS - Yes', blend(pBttsYes * 100, vBttsY, 4.0), vBttsY));
    candidates.push(buildPick('Both Teams to Score', 'BTTS', 'BTTS - No', blend(pBttsNo * 100, vBttsN, 4.0), vBttsN));
  }

  // Sort: playable odds (>= 1.06) first, then highest honest probability!
  const sorted = candidates.slice().sort((a, b) => {
    if (a.lowPay !== b.lowPay) return a.lowPay ? 1 : -1;
    return b.probability - a.probability;
  });

  const topLean = sorted[0];
  const alternatives = sorted.slice(1, 6);

  // Honest plain-English explanation of why this match didn't clear 85%
  let whyNot85: string;
  if (isWinnerDcOnly) {
    whyNot85 = `${match.league?.name || 'This league'} only permits Winner & Double Chance markets, and neither side reached 85% certainty.`;
  } else if (isLimitedData) {
    whyNot85 = 'Limited club-level xG data in this competition increases uncertainty, so no market cleared the 85% banker bar.';
  } else if (Math.abs(ratingDiff) <= 5) {
    whyNot85 = `Evenly matched teams (rating ${hRating} vs ${aRating}) push win probabilities below the 85% banker threshold.`;
  } else {
    whyNot85 = 'No single sportsbook market passed all 6 consensus and player micro-metric checks at 85.0% or higher.';
  }

  return {
    topLean,
    alternatives,
    mostLikelyScore: displayScore,
    expectedGoals: {
      home: +lamH.toFixed(2),
      away: +lamA.toFixed(2),
      total: +(lamH + lamA).toFixed(2)
    },
    whyNot85,
    isLimitedData,
    isWinnerDcOnly
  };
}
