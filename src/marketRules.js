/* ============================================================
   HYENAX - AUTHORITATIVE 35-MARKET SPECIFICATION & GATEKEEPER
   Single source of truth for approved sportsbook markets,
   goal over line discipline (Match Over 1.5+, Team Over 0.5+),
   booking Under-only discipline, league corner availability,
   and cross-league coefficient calibration.
   ============================================================ */

export const MIN_HIGH_PROBABILITY_PCT = 85.0;
export const ELITE_BANKER_THRESHOLD_PCT = 88.0;

export const APPROVED_MARKETS_32 = [
  { id: 1, key: 'FULL_TIME_1X2', name: 'Full Time / Match Result (1X2)', group: 'RESULT', description: 'Home win, Draw, or Away win over 90 minutes plus injury time.' },
  { id: 2, key: 'HALF_TIME_1X2', name: 'Half Time Result', group: 'HALVES', description: 'Home win, Draw, or Away win at halftime.' },
  { id: 3, key: 'SECOND_HALF_1X2', name: '2nd Half 1X2', group: 'HALVES', description: 'Home win, Draw, or Away win based strictly on second-half goals.' },
  { id: 4, key: 'DOUBLE_CHANCE', name: 'Double Chance', group: 'RESULT', description: 'Combines two of the three match outcomes (1X, X2) over 90 minutes.' },
  { id: 5, key: 'DRAW_NO_BET', name: 'Draw No Bet (DNB)', group: 'RESULT', description: 'Home or Away to win; stake refunded if the match ends in a draw.' },
  { id: 6, key: 'FIRST_HALF_DNB', name: '1st Half Draw No Bet', group: 'HALVES', description: 'Home or Away to win the first half; stake refunded on a drawn first half.' },
  { id: 7, key: 'SECOND_HALF_TOTALS', name: '2nd Half Totals', group: 'HALVES', description: 'Over/Under goal lines settled strictly on second-half goals.' },
  { id: 8, key: 'WINNING_MARGINS', name: 'Winning Margins', group: 'HANDICAP_MARGIN', description: 'Exact goal difference (by 1, 2, or 3+ goals) for Home/Away, or Draw.' },
  { id: 9, key: 'HT_FT', name: 'Half Time / Full Time (HT/FT)', group: 'HALVES', description: 'Predict both the halftime result and final full-time result.' },
  { id: 10, key: 'CORRECT_SCORE', name: 'Correct Score', group: 'EXACT_SCORE', description: 'Exact final scoreline over 90 minutes plus stoppage time.' },
  { id: 11, key: 'TOTALS_OU', name: 'Totals (Over/Under Goals)', group: 'GOALS', description: 'Total match goals Over (starting from 1.5+) or Under (1.5 to 4.5).' },
  { id: 12, key: 'FIRST_HALF_TOTALS', name: '1st Half Totals', group: 'HALVES', description: 'Over/Under goal lines settled strictly on first-half goals.' },
  { id: 13, key: 'BTTS', name: 'Both Teams to Score (BTTS)', group: 'BTTS_COMBO', description: 'Yes or No on whether both teams score at least one goal.' },
  { id: 14, key: 'MATCHBET_BTTS', name: 'Matchbet & BTTS', group: 'BTTS_COMBO', description: 'Combined bet on match outcome (1X2 / Double Chance) and BTTS.' },
  { id: 15, key: 'MATCHBET_TOTALS', name: 'Matchbet + Totals', group: 'BTTS_COMBO', description: 'Combined bet on match outcome and Over/Under total goals (Over 1.5+).' },
  { id: 16, key: 'BTTS_TOTALS', name: 'BTTS and Totals', group: 'BTTS_COMBO', description: 'Combined bet on Both Teams to Score and Over/Under goal lines (Over 1.5+).' },
  { id: 17, key: 'ODD_EVEN_GOALS', name: 'Odd/Even Goals', group: 'GOALS', description: 'Total match goals odd or even (0 counts as even).' },
  { id: 18, key: 'WHICH_TEAM_TO_SCORE', name: 'Which Team to Score', group: 'GOALS', description: 'Home only, Away only, Both teams, or No goals scored.' },
  { id: 19, key: 'FIRST_LAST_TO_SCORE', name: 'First / Last Team to Score', group: 'TIMING', description: 'Which team scores the first or last goal (or no goal).' },
  { id: 20, key: 'FIRST_GOAL_INTERVAL', name: 'First Goal Interval (10-Minute Brackets)', group: 'TIMING', description: '10-minute window (1-10 up to 81-90, or No Goal) for the first goal.' },
  { id: 21, key: 'FIRST_10_MIN_RESULT', name: 'First 10 Minutes Result', group: 'TIMING', description: 'Team leading or Draw at the 10-minute mark (00:00 to 09:59).' },
  { id: 22, key: 'HIGHEST_SCORING_HALF', name: 'Highest Scoring Half', group: 'HALVES', description: 'More goals in 1st half, 2nd half, or equal goals in both halves.' },
  { id: 23, key: 'MULTIGOALS', name: 'Multigoals (Match, Half, or Team)', group: 'GOALS', description: 'Goal ranges (0, 1-2, 1-3, 2-3, 4+) for match, half, or specific team.' },
  { id: 24, key: 'CLEAN_SHEET', name: 'Clean Sheet', group: 'TEAM_PERF', description: 'Yes or No on whether a team concedes zero goals.' },
  { id: 25, key: 'WIN_TO_NIL', name: 'Win to Nil', group: 'TEAM_PERF', description: 'Team wins while keeping a clean sheet.' },
  { id: 26, key: 'HALF_PERFORMANCE', name: 'Win Both Halves / Win Either Half / Score Both Halves', group: 'TEAM_PERF', description: 'Team-specific half win or scoring performance markets.' },
  { id: 27, key: 'GOAL_SCORER', name: 'Goal Scorer Markets', group: 'SCORER_FLOW', description: 'First Goalscorer or Anytime Goalscorer for key attackers.' },
  { id: 28, key: 'MATCHFLOW', name: 'Matchflow', group: 'SCORER_FLOW', description: 'Combined bet on first team/player to score and final match winner.' },
  { id: 29, key: 'TOTAL_CORNERS', name: 'Full-Match & 1st-Half Corner Suite', group: 'CORNERS', description: 'Corner Winner, Total Match Corners (7.5+), 1st-Half Corners (strictly 3.5+), Match Corner Range, 1st-Half Corner Range, and Home/Away Team Corner Range (strictly in corner-eligible leagues; excludes Corner Handicaps, Team Corner O/U & 2nd-Half Corners).' },
  { id: 30, key: 'BOOKINGS_CARDS', name: 'Bookings / Cards Markets', group: 'BOOKINGS', description: 'Booking points Unders only (Yellow=1pt, Red=2pt), Most Bookings, First Team Booked.' },
  { id: 31, key: 'KNOCKOUT_CUP', name: 'Knockout / Cup Markets', group: 'CUP_OUTRIGHT', description: 'To Qualify, Overtime/Extra Time, or Penalty Shootout in cup ties.' },
  { id: 32, key: 'ANTE_POST_OUTRIGHT', name: 'Ante-Post / Outright Markets', group: 'CUP_OUTRIGHT', description: 'Long-term bets on league winners, tournament champions, or seasonal titles.' },
  { id: 33, key: 'FIRST_15_MIN_DRAW', name: 'First 15 Minutes Draw / Result', group: 'TIMING', description: 'Draw or outcome at the 15-minute mark (00:00 to 14:59).' },
  { id: 34, key: 'TOTAL_MATCH_SHOTS', name: 'Total Match Shots', group: 'SHOOTING', description: 'Over/Under lines on total match shots taken over 90 minutes.' },
  { id: 35, key: 'TEAM_GOAL_TOTALS', name: 'Team Goal Totals', group: 'GOALS', description: 'Individual team Over/Under goal lines (team Overs starting from Over 0.5 Goals).' }
];

export const APPROVED_MARKETS_35 = APPROVED_MARKETS_32;

/**
 * Tier 1 Global Broadcast Competitions:
 * Betting apps (Hollywoodbets, Betway, EasyBet, Bet365) price the FULL market menu
 * including Total Match Shots, Anytime/First Goalscorers, Matchflow, First Team Booked,
 * First 10m/15m Result, and approved Full-Match & 1st-Half Corner markets.
 */
export const ELITE_FULL_SPORTSBOOK_LEAGUES = new Set([
  // Top European Leagues
  'epl', 'laliga', 'seriea', 'bundesliga', 'ligue1',
  'championship', 'eredivisie', 'ligaportugal', 'jupiler', 'scotprem',
  'superlig', 'greece', 'austria', 'superliga', 'swiss',
  // UEFA & Major Continental / International
  'ucl', 'uel', 'uecl', 'uefa_nations', 'afcon', 'world_cup', 'euro', 'copa_america',
  'libertadores', 'sudamericana', 'caf_cl', 'fifa_intercontinental_cup',
  // Major Domestic Cups with Full Sportsbook Props
  'eng_efl_cup', 'copa_del_rey', 'dfb_pokal', 'coppa_italia', 'coupe_de_france',
  // Global Tier 1 & South Africa
  'psl', 'egypt', 'botola', 'brasileirao', 'argliga', 'mls', 'ligamx',
  'saudi', 'j1', 'kleague1', 'aleague',
  // Top Women's & Domestic FA Cups with full props
  'wsl', 'nwsl', 'liga_f', 'frauen_bundesliga', 'premiere_ligue',
  'uwcl', 'fifa_wwc', 'uefa_w_euro', 'uefa_w_nations', 'olympic_w_football',
  'mens_fa_cup', 'womens_fa_cup'
]);

/**
 * Competitions where sportsbooks ONLY offer Outright Winner (1 / 2) and Winner or Draw (1X / X2):
 * Senegal Ligue 1, Angola Girabola, Cameroon Elite One, Ghana Premier League.
 */
export const WINNER_AND_DOUBLE_CHANCE_ONLY_LEAGUES = new Set([
  'senegal_ligue1',
  'angola_girabola',
  'cameroon_elite',
  'ghana_premier', 'gha.1'
]);

export function isWinnerAndDoubleChanceOnlyLeague(leagueId) {
  if (!leagueId) return false;
  return WINNER_AND_DOUBLE_CHANCE_ONLY_LEAGUES.has(String(leagueId).toLowerCase());
}

/**
 * Competitions where sportsbooks DO NOT price Corner markets:
 * Scottish Premiership, English League One, English League Two, Women's FA Cup (England),
 * Barclays Women's Super League (WSL), Liga F / Primera División Femenina,
 * LigaPro Ecuador, Botola Pro, Germany 3. Liga, Hungary OTP Bank Liga,
 * Indian Super League, Liga Portugal 2, Trendyol 1. Lig, and Winner/DC-only leagues.
 */
export const SPORTSBOOK_NO_CORNERS_LEAGUES = new Set([
  'scotprem', 'sco.1',
  'scot_l1', 'sco.3',
  'scot_l2', 'sco.4',
  'eng_l1', 'eng.3',
  'eng_l2', 'eng.4',
  'womens_fa_cup', 'eng.w.fa',
  'wsl', 'eng.w.1',
  'liga_f', 'esp.w.1',
  'ecuador', 'ecu.1',
  'botola', 'mar.1', 'botola_2',
  'germany_3liga', 'ger.3',
  'hungary', 'hun.1',
  'indian_super_league', 'ind.1',
  'liga_portugal_2', 'por.2',
  'trendyol_1lig', 'tur.2',
  'senegal_ligue1',
  'angola_girabola',
  'cameroon_elite',
  'ghana_premier', 'gha.1'
]);

/**
 * Tier 2/3 domestic & Scottish cup/championship competitions that retain Bookings & Early Time Segment coverage
 * but do NOT offer Corners markets on mainstream sportsbooks.
 */
export const STANDARD_NO_CORNERS_LEAGUES = new Set([
  'eng_l1', 'eng_l2', 'scot_l1', 'scot_l2', 'scottish_championship', 'scottish_league_cup',
  'ecuador', 'germany_3liga', 'hungary', 'indian_super_league', 'liga_portugal_2', 'trendyol_1lig'
]);

/**
 * Authoritative Corner-Eligible Leagues Set (Tier 1 + Tier 2):
 * Betting apps reliably offer standard Corner markets (Winner, Match/1H Totals, Ranges)
 * in these Tier 1/2, continental, major women's, and established leagues.
 * Friendlies, college NCAA, micro-leagues, Scottish Premiership, English League One/Two,
 * WSL, Liga F, Women's FA Cup, LigaPro Ecuador, Botola Pro, Germany 3. Liga,
 * Hungary OTP Bank Liga, Indian Super League, Liga Portugal 2, Trendyol 1. Lig,
 * and Winner/DC-only leagues are EXCLUDED.
 */
export const CORNER_ELIGIBLE_LEAGUES = new Set([
  // Top European & UK (excluding scotprem, eng_l1, eng_l2, germany_3liga, hungary, liga_portugal_2, trendyol_1lig)
  'epl', 'laliga', 'seriea', 'bundesliga', 'ligue1',
  'championship', 'laliga2', 'serieb', 'bundesliga2', 'ligue2',
  'eredivisie', 'ligaportugal', 'jupiler', 'belgium_challenger', 'superlig', 'greece',
  'austria', 'austria_erste', 'superliga', 'swiss', 'swiss_challenge', 'ekstraklasa', 'czech', 'croatia', 'serbia',
  'romania', 'russia', 'ukraine', 'eliteserien', 'allsvenskan',
  'finland', 'ireland', 'israel', 'israel_leumit', 'cyprus', 'bulgaria', 'slovakia', 'slovenia',
  'netherlands_eerste', 'france_national', 'iceland_urvalsdeild', 'england_national_league',
  // Continental, FIFA & Major International / Domestic Cups
  'ucl', 'uel', 'uecl', 'uefa_nations', 'afcon', 'world_cup', 'euro', 'copa_america',
  'libertadores', 'sudamericana', 'caf_cl', 'caf_cc', 'afc_cl', 'asean_cc', 'fifa_intercontinental_cup',
  'eng_efl_cup', 'copa_del_rey', 'dfb_pokal', 'coppa_italia', 'coupe_de_france',
  'taca_portugal', 'knvb_beker', 'turkiye_cup', 'dbu_pokalen', 'sa_league_cup', 'copa_colombia',
  // South Africa & Global Tier 1/2 (excluding botola, ecuador, indian_super_league)
  'psl', 'egypt', 'tunisia', 'algeria', 'algeria_2',
  'brasileirao', 'brasileiro_serieb', 'argliga', 'mls', 'usl_championship', 'ligamx',
  'colombia', 'chile', 'uruguay', 'paraguay', 'peru',
  'saudi', 'saudi_div1', 'uae_pro_league', 'uae_div1', 'qatar_stars', 'j1', 'j2', 'kleague1', 'aleague', 'csl',
  // Major Women's & Cup Competitions with Bookmaker Corner Coverage (excluding wsl, liga_f, womens_fa_cup)
  'nwsl', 'frauen_bundesliga', 'premiere_ligue',
  'uwcl', 'fifa_wwc', 'uefa_w_euro', 'uefa_w_nations', 'olympic_w_football',
  'mens_fa_cup'
]);

export function isCornerMarketAvailable(leagueId) {
  if (!leagueId) return false;
  const id = String(leagueId).toLowerCase();
  if (WINNER_AND_DOUBLE_CHANCE_ONLY_LEAGUES.has(id)) return false;
  if (SPORTSBOOK_NO_CORNERS_LEAGUES.has(id)) return false;
  return CORNER_ELIGIBLE_LEAGUES.has(id);
}

/**
 * Returns exact Sportsbook Market Coverage capabilities for a competition.
 * Prevents the engine from ever predicting markets that sportsbooks don't offer on that match.
 */
export function getLeagueMarketCoverage(leagueId = '') {
  const id = String(leagueId || '').toLowerCase();
  if (WINNER_AND_DOUBLE_CHANCE_ONLY_LEAGUES.has(id)) {
    return {
      tier: 'WINNER_DC_ONLY',
      winnerAndDoubleChanceOnly: true,
      hasCorners: false,
      hasTotalShots: false,
      hasGoalscorersAndMatchflow: false,
      hasBookings: false,
      hasFirstTeamBooked: false,
      hasFirstHalfBookings: false,
      hasEarlyTimeSegments: false
    };
  }
  const hasCorners = !SPORTSBOOK_NO_CORNERS_LEAGUES.has(id) && CORNER_ELIGIBLE_LEAGUES.has(id);

  if (ELITE_FULL_SPORTSBOOK_LEAGUES.has(id)) {
    return {
      tier: 'FULL',
      winnerAndDoubleChanceOnly: false,
      hasCorners,
      hasTotalShots: true,
      hasGoalscorersAndMatchflow: true,
      hasBookings: true,
      hasFirstTeamBooked: true,
      hasFirstHalfBookings: true,
      hasEarlyTimeSegments: true
    };
  }
  if (CORNER_ELIGIBLE_LEAGUES.has(id) && hasCorners) {
    return {
      tier: 'CORNER_STANDARD',
      winnerAndDoubleChanceOnly: false,
      hasCorners: true,
      hasTotalShots: false,
      hasGoalscorersAndMatchflow: false,
      hasBookings: true,
      hasFirstTeamBooked: false,
      hasFirstHalfBookings: false,
      hasEarlyTimeSegments: true
    };
  }
  if (STANDARD_NO_CORNERS_LEAGUES.has(id)) {
    return {
      tier: 'STANDARD_NO_CORNERS',
      winnerAndDoubleChanceOnly: false,
      hasCorners: false,
      hasTotalShots: false,
      hasGoalscorersAndMatchflow: false,
      hasBookings: true,
      hasFirstTeamBooked: false,
      hasFirstHalfBookings: false,
      hasEarlyTimeSegments: true
    };
  }
  return {
    tier: 'CORE_ONLY',
    winnerAndDoubleChanceOnly: false,
    hasCorners: false,
    hasTotalShots: false,
    hasGoalscorersAndMatchflow: false,
    hasBookings: false,
    hasFirstTeamBooked: false,
    hasFirstHalfBookings: false,
    hasEarlyTimeSegments: false
  };
}

export function isKnockoutMatch(leagueId = '', roundStr = '') {
  const id = String(leagueId).toLowerCase();
  const rnd = String(roundStr).toLowerCase();
  if (/cup|fa_cup|dfb_pokal|coupe_de_france|copa_de_la_reina/.test(id)) return true;
  if (/quarter|semi|final|knockout|round of|play-?off|eliminat|tiebreak|leg/.test(rnd)) return true;
  if (/(ucl|uel|uecl|uwcl|caf_cl|caf_cc|afc_cl|libertadores|sudamericana)/.test(id) && /knockout|round|16|quarter|semi|final|play/.test(rnd)) return true;
  return false;
}

/**
 * Cross-Border League Quality Tier Coefficients (Used for UCL/UEL/UECL/Cups)
 * Ensures strong domestic clubs in elite top-5 leagues (e.g. Serie A's Como 1907)
 * are calibrated fairly against top clubs in smaller domestic coefficients (e.g. Greece's AEK Athens).
 */
export const LEAGUE_TIER_COEFFICIENT = {
  epl: 5.5,
  laliga: 4.5,
  bundesliga: 4.0,
  seriea: 4.5,
  ligue1: 3.0,
  brasileirao: 1.5,
  ligaportugal: 1.5,
  eredivisie: 1.5,
  jupiler: 0.5,
  championship: -0.5,
  superlig: 0.0,
  argliga: 0.5,
  saudi: 0.0,
  mls: -1.0,
  ligamx: -0.5,
  austria: -0.5,
  czech: -0.5,
  russia: -0.5,
  greece: -2.0,
  scotprem: -1.5,
  swiss: -1.5,
  superliga: -1.5,
  croatia: -2.0,
  serbia: -2.5,
  ukraine: -2.0,
  ekstraklasa: -2.0,
  egypt: -1.5,
  botola: -2.0,
  psl: -2.5,
  eliteserien: -2.5,
  allsvenskan: -2.5,
  romania: -3.0,
  hungary: -3.0,
  israel: -3.0,
  cyprus: -4.0,
  bulgaria: -4.5,
  slovakia: -4.0,
  slovenia: -4.5,
  bosnia: -5.5,
  kazakhstan: -5.5,
  azerbaijan: -4.5,
  armenia: -6.0,
  finland: -5.0
};

export function getCrossLeagueRatingOffset(domesticLeagueId = '') {
  const key = String(domesticLeagueId || '').toLowerCase();
  return LEAGUE_TIER_COEFFICIENT[key] ?? -2.0;
}

/**
 * Strict Market Gatekeeper Check:
 * 1. NEVER allow Bookings/Cards OVER markets (ONLY Unders + Most Bookings + First Team Booked).
 * 2. NEVER allow Corners in leagues without bookmaker corner coverage.
 * 3. NEVER allow Total Match Shots, Goalscorers, Matchflow, Bookings, or 10m/15m micro-props in leagues where sportsbooks don't offer them.
 * 4. NEVER allow Match Goal Overs below 1.5 (e.g. Match Over 0.5 Goals is forbidden; ONLY Team Total Goal Overs can start from Over 0.5).
 * 5. Disallow unsupported player/micro markets outside the 35 Approved Sportsbook Markets (Player Tackles, Shots on Target, Shot-Creating Actions, Goalkeeper Saves, 1UP/2UP/3UP, 12).
 */
export function isBannedOrDisallowedMarket(market = '', selection = '', leagueId = null) {
  const m = String(market || '').trim();
  const s = String(selection || '').trim();
  const mLow = m.toLowerCase();
  const sLow = s.toLowerCase();
  const combined = `${mLow} ${sLow}`;

  // Rule 0: Strictly disallow ALL Goal Handicaps and Corner Handicaps
  if (/handicap/i.test(combined)) {
    return { banned: true, reason: 'HANDICAPS_REMOVED' };
  }

  // Rule 1: Disallow ALL Bookings / Cards Over picks (Yellow = 1pt, Red = 2pt -> Unders only)
  if (/booking|card/i.test(combined)) {
    const isNonOverSidePick = /most\s+bookings|first\s+team\s+booked/i.test(combined);
    if (!isNonOverSidePick && (/\bover\b/i.test(s) || /\d+\+/.test(s))) {
      return { banned: true, reason: 'BOOKINGS_OVER_FORBIDDEN_UNDERS_ONLY' };
    }
  }

  // Rule 2: Strict Corner Market Discipline
  // - NEVER allow Corners on leagues without bookmaker corner offerings
  // - NEVER allow 2nd-Half Corners (strictly 1st-half & full-match corners only)
  // - NEVER allow 1st-Half Corners O/U lines below 3.5 (e.g. Over/Under 2.5; lines start strictly at 3.5+)
  // - NEVER allow Individual Team Corner Overs/Unders (Team Corner Ranges remain allowed)
  if (/corner/i.test(combined)) {
    if (/2nd[- ]?half.*corner|second[- ]?half.*corner|\b2h\b.*corner|corner.*(?:2nd|second)[- ]?half/i.test(combined)) {
      return { banned: true, reason: 'SECOND_HALF_CORNERS_REMOVED' };
    }
    const isRangeMarket = /range/i.test(mLow);
    const isFirstHalfCorner = /1st[- ]?half|first[- ]?half|\b1h\b/i.test(combined);
    if (isFirstHalfCorner && !isRangeMarket && /\b(over|under)\s+(0\.5|1\.5|2\.5)\b/i.test(combined)) {
      return { banned: true, reason: 'FIRST_HALF_CORNERS_BELOW_3_5_REMOVED' };
    }
    const isTeamCornerOU =
      (!isRangeMarket && /team\s+total\s+corners|(home|away)\s+team.*corner/i.test(mLow)) ||
      (!isRangeMarket &&
        !/match|total\s+match|1st[- ]?half|first[- ]?half|winner/i.test(mLow) &&
        /(home|away|team)/i.test(combined) &&
        (/\b(over|under)\b|[5678]\+/i.test(sLow)));
    if (isTeamCornerOU) {
      return { banned: true, reason: 'INDIVIDUAL_TEAM_CORNER_OU_REMOVED' };
    }
    if (leagueId && !isCornerMarketAvailable(leagueId)) {
      return { banned: true, reason: 'CORNERS_UNAVAILABLE_IN_LEAGUE' };
    }
  }

  // Rule 3: Strictly gate league-specific sportsbook availability (never predict unavailable props)
  if (leagueId) {
    if (isWinnerAndDoubleChanceOnlyLeague(leagueId)) {
      const isOutrightWinner = /^match\s+winner|^full\s+time\s*\/\s*match\s+result/i.test(mLow) && !/^x\s*·|^\s*draw\s*$/i.test(sLow);
      const isWinnerOrDraw = /^double\s+chance/i.test(mLow) && /^(1x|x2)\b/i.test(sLow);
      if (!isOutrightWinner && !isWinnerOrDraw) {
        return { banned: true, reason: 'SPORTSBOOK_WINNER_DC_ONLY_LEAGUE' };
      }
    }
    const cov = getLeagueMarketCoverage(leagueId);
    if (!cov.hasTotalShots && (/match\s+total\s+shots|total\s+match\s+shots/i.test(mLow) || /\btotal\s+shots\b/i.test(sLow))) {
      return { banned: true, reason: 'SPORTSBOOK_MARKET_UNAVAILABLE_IN_LEAGUE' };
    }
    if (!cov.hasGoalscorersAndMatchflow && (/goalscorer|matchflow/i.test(combined))) {
      return { banned: true, reason: 'SPORTSBOOK_MARKET_UNAVAILABLE_IN_LEAGUE' };
    }
    if (!cov.hasFirstTeamBooked && /first\s+team\s+booked/i.test(combined)) {
      return { banned: true, reason: 'SPORTSBOOK_MARKET_UNAVAILABLE_IN_LEAGUE' };
    }
    if (!cov.hasFirstHalfBookings && /1st[- ]?half\s+bookings/i.test(combined)) {
      return { banned: true, reason: 'SPORTSBOOK_MARKET_UNAVAILABLE_IN_LEAGUE' };
    }
    if (!cov.hasBookings && /booking|card/i.test(combined)) {
      return { banned: true, reason: 'SPORTSBOOK_MARKET_UNAVAILABLE_IN_LEAGUE' };
    }
    if (!cov.hasEarlyTimeSegments && (/first\s*10\s*min|first\s*15\s*min|first\s*goal\s*interval|0-10m|0-15m/i.test(combined))) {
      return { banned: true, reason: 'SPORTSBOOK_MARKET_UNAVAILABLE_IN_LEAGUE' };
    }
  }

  // Rule 4: Goal Over Discipline — Match/Half goal overs must NOT be Over 0.5; ONLY Team Total Goals can start from Over 0.5
  const isTeamGoalMarket = /team\s+total\s+goals|team\s+goal\s+totals/i.test(mLow);
  const isGoalOverZeroFive = /\bover\s+0\.5\b/i.test(sLow) && !/corner|card|booking|shot/i.test(combined);
  if (isGoalOverZeroFive && !isTeamGoalMarket) {
    return { banned: true, reason: 'GOAL_OVER_0_5_ONLY_ALLOWED_FOR_TEAM_TOTALS' };
  }

  // Rule 5: Disallow unsupported player micro-props, early payouts & 12 draw traps
  if (/player\s+tackles|tackles\s+over/i.test(combined)) {
    return { banned: true, reason: 'PLAYER_TACKLES_REMOVED' };
  }
  if (/shots\s+on\s+target|shot-creating\s+actions|player\s+chance\s+creation|goalkeeper\s+saves/i.test(combined)) {
    return { banned: true, reason: 'UNSUPPORTED_PLAYER_MICROPROP_REMOVED' };
  }
  if (/early\s+payout|[123]up/i.test(combined)) {
    return { banned: true, reason: 'EARLY_PAYOUT_NOT_IN_APPROVED_MARKETS' };
  }
  if (/^12\s*·|either\s+to\s+win/i.test(s)) {
    return { banned: true, reason: '12_DRAW_TRAP_DISALLOWED' };
  }

  return { banned: false, reason: null };
}

export function isLowOrMediumProbability(probability, minProbability = MIN_HIGH_PROBABILITY_PCT) {
  if (probability === undefined || probability === null) return false;
  const num = Number(probability);
  if (Number.isNaN(num)) return true;
  const pct = num <= 1.0 && num > 0 ? num * 100 : num;
  return pct < minProbability;
}

export function isGoalOrComboOverMarket(market = '') {
  return /goals\s+over\/under|totals|matchbet\s*\+\s*totals|btts\s+and\s+totals/i.test(String(market || ''));
}

export function filterPredictionsByMarketRules(predictions = [], leagueId = null, minProbability = MIN_HIGH_PROBABILITY_PCT) {
  if (!Array.isArray(predictions)) return [];
  return predictions.filter(p => {
    if (!p) return false;
    if (isBannedOrDisallowedMarket(p?.market, p?.selection, leagueId).banned) return false;
    const rawProb = p?.probability !== undefined ? p.probability : p?.prob;
    if (rawProb !== undefined && isLowOrMediumProbability(rawProb, minProbability)) return false;
    return true;
  });
}

/**
 * Passive high-ceiling Under tails that naturally clear 90-97% by Poisson math
 * even on competitive matches. They remain valid >= 85% fallbacks when no stronger
 * directional/actionable market exists, but must not drown out 1X, X2, DNB,
 * Team Goals, Over 1.5, Corners, Shots, Multigoals, or Early Time Segments.
 */
export function isPassiveTailUnderMarket(market = '', selection = '') {
  const mLow = String(market || '').toLowerCase();
  const sLow = String(selection || '').toLowerCase();
  if (/1st[- ]?half\s+totals/i.test(mLow) && /under\s+(2\.5|3\.5)/i.test(sLow)) return true;
  if (/2nd[- ]?half\s+totals/i.test(mLow) && /under\s+(2\.5|3\.5)/i.test(sLow)) return true;
  if (/goals\s+over\/under|totals\s*\(over\/under/i.test(mLow) && /under\s+4\.5/i.test(sLow)) return true;
  return false;
}

export function getMarketDiversityBucket(prediction = {}) {
  const m = String(prediction?.market || '').toLowerCase();
  const s = String(prediction?.selection || '').toLowerCase();
  if (m === 'match winner' || /full\s+time.*1x2/i.test(m)) return 'MATCH_WINNER';
  if (m === 'double chance') return s.includes('x2') ? 'DOUBLE_CHANCE_X2' : 'DOUBLE_CHANCE_1X';
  if (m === '1st-half double chance') return 'HT_DOUBLE_CHANCE';
  if (m === 'draw no bet' || m === '1st half draw no bet') return 'DNB';
  if (/matchbet|btts\s+and\s+totals/i.test(m)) return 'COMBO';
  if (/home\s+team\s+total\s+goals|away\s+team\s+total\s+goals/i.test(m)) return 'TEAM_GOALS';
  if (/goals\s+over\/under|totals\s*\(over\/under/i.test(m)) {
    if (/over\s+1\.5/i.test(s)) return 'GOALS_OVER_15';
    if (/under\s+3\.5/i.test(s)) return 'GOALS_UNDER_35';
    if (/under\s+4\.5/i.test(s)) return 'PASSIVE_GOALS_U45';
    return 'GOALS_OTHER';
  }
  if (/1st[- ]?half\s+totals/i.test(m)) return /under\s+(2\.5|3\.5)/i.test(s) ? 'PASSIVE_1H_U25' : 'HALF_1H_TOTALS';
  if (/2nd[- ]?half\s+totals/i.test(m)) return /under\s+(2\.5|3\.5)/i.test(s) ? 'PASSIVE_2H_U25' : 'HALF_2H_TOTALS';
  if (/match\s+total\s+corners/i.test(m)) {
    if (/under\s+12\.5/i.test(s)) return 'CORNERS_UNDER_125';
    if (/over\s+8\.5|over\s+9\.5/i.test(s)) return 'CORNERS_OVER_85';
    if (/over/i.test(s)) return 'CORNERS_OVER_75';
    return 'CORNERS_UNDER';
  }
  if (/1st[- ]?half\s+corners/i.test(m)) return 'CORNERS_1H';
  if (/corner\s+winner/i.test(m)) return 'CORNER_WINNER';
  if (/match\s+total\s+shots/i.test(m)) return 'SHOTS';
  if (/first\s*10\s*min|first\s*15\s*min/i.test(m)) return 'EARLY_TIME';
  if (/multigoals/i.test(m)) return 'MULTIGOALS';
  if (/win\s+either\s+half|clean\s+sheet|win\s+to\s+nil/i.test(m)) return 'TEAM_PERF';
  if (/penalty\s+shootout|to\s+qualify|extra\s+time/i.test(m)) return 'CUP';
  return m.toUpperCase().replace(/[^A-Z0-9]+/g, '_') || 'OTHER';
}

function extractNumericOdds(odds) {
  if (typeof odds === 'number' && !Number.isNaN(odds)) return odds;
  if (odds && typeof odds === 'object') {
    const v = Number(odds.betway || odds.hollywoodbets || odds.easybet || 1.12);
    return Number.isNaN(v) ? 1.12 : v;
  }
  const parsed = parseFloat(odds);
  return Number.isNaN(parsed) ? 1.12 : parsed;
}

/**
 * Computes a versatility-aware ranking score for a prediction that has already
 * passed the >= 85.0% probability gate. Higher-signal directional and varied
 * markets rank ahead of passive high-ceiling Under tails (e.g. 1H Under 2.5).
 */
export function getMarketVersatilityScore(prediction = {}) {
  const prob = Number(prediction?.probability ?? prediction?.prob ?? 0);
  const market = String(prediction?.market || '');
  const selection = String(prediction?.selection || '');
  const oddsVal = extractNumericOdds(prediction?.odds);
  const mLow = market.toLowerCase();
  const sLow = selection.toLowerCase();

  let actionabilityBonus = 4;
  if (isPassiveTailUnderMarket(market, selection)) {
    actionabilityBonus = -8;
  } else if (mLow === 'match winner' || /full\s+time.*1x2/i.test(mLow)) {
    actionabilityBonus = 20;
  } else if (mLow === 'double chance' && (sLow.startsWith('1x') || sLow.startsWith('x2'))) {
    actionabilityBonus = 18;
  } else if (/matchbet|btts\s+and\s+totals/i.test(mLow)) {
    actionabilityBonus = 18;
  } else if (mLow === 'draw no bet' || mLow === '1st half draw no bet') {
    actionabilityBonus = 16;
  } else if (/home\s+team\s+total\s+goals|away\s+team\s+total\s+goals/i.test(mLow)) {
    actionabilityBonus = 15;
  } else if (mLow === '1st-half double chance') {
    actionabilityBonus = 14;
  } else if (/goals\s+over\/under|totals\s*\(over\/under/i.test(mLow)) {
    actionabilityBonus = /over\s+1\.5/i.test(sLow) ? 14 : /under\s+3\.5/i.test(sLow) ? 13 : 6;
  } else if (/win\s+either\s+half|clean\s+sheet|win\s+to\s+nil|winning\s+margins/i.test(mLow)) {
    actionabilityBonus = 13;
  } else if (/multigoals/i.test(mLow)) {
    actionabilityBonus = 12;
  } else if (/corner\s+winner|1st[- ]?half\s+corners/i.test(mLow)) {
    actionabilityBonus = 12;
  } else if (/match\s+total\s+corners/i.test(mLow)) {
    actionabilityBonus = /under\s+12\.5/i.test(sLow) ? 6 : 11;
  } else if (/match\s+total\s+shots/i.test(mLow)) {
    actionabilityBonus = 11;
  } else if (/first\s*10\s*min|first\s*15\s*min/i.test(mLow)) {
    actionabilityBonus = 11;
  } else if (/penalty\s+shootout|to\s+qualify|extra\s+time/i.test(mLow)) {
    actionabilityBonus = 9;
  } else if (/1st[- ]?half\s+totals|2nd[- ]?half\s+totals/i.test(mLow)) {
    actionabilityBonus = 8;
  }

  // Reward healthier fair odds slightly over @1.04 micro-odds tails
  const oddsUtilityBonus = Math.min(4.0, Math.max(0, (oddsVal - 1.05) * 8.0));
  return +(prob + actionabilityBonus + oddsUtilityBonus).toFixed(2);
}

/**
 * Selects up to `limit` top predictions while capping repetitive market buckets
 * and passive tail Unders on the first pass, then backfilling if needed so the
 * slate stays complete without weakening any probability threshold.
 */
export function diversifyTopSelections(items = [], { limit = 20, maxPerBucket = 3, maxPassiveTotal = 2 } = {}) {
  if (!Array.isArray(items) || items.length === 0) return [];
  const chosen = [];
  const deferred = [];
  const bucketCounts = new Map();
  let passiveCount = 0;

  for (const item of items) {
    if (chosen.length >= limit) break;
    const bucket = getMarketDiversityBucket(item);
    const isPassive = isPassiveTailUnderMarket(item?.market, item?.selection);
    const used = bucketCounts.get(bucket) || 0;

    if (used < maxPerBucket && (!isPassive || passiveCount < maxPassiveTotal)) {
      chosen.push(item);
      bucketCounts.set(bucket, used + 1);
      if (isPassive) passiveCount++;
    } else {
      deferred.push(item);
    }
  }

  for (const item of deferred) {
    if (chosen.length >= limit) break;
    chosen.push(item);
  }
  return chosen;
}

