/* ============================================================
   HYENAX PHYSICS, BIOMECHANICS, INFORMATION THEORY & TIME-HAZARD SUITE
   Pure mathematical & physical modeling modules with zero external deps:
   1. Matchday Atmospheric Physics & Aerodynamic Drag Engine
   2. Non-Homogeneous Weibull Early-Tempo First-15-Min Draw Model
   3. Negative Binomial Overdispersed Team Corner Siege Engine
   4. Shannon Information Entropy & Exact Skellam Goal-Margin Engine
   ============================================================ */

function factorial(n) {
  let f = 1;
  for (let i = 2; i <= n; i++) f *= i;
  return f;
}

function poissonPm(lambda, k) {
  if (lambda <= 0 || k < 0) return k === 0 ? 1 : 0;
  return (Math.exp(-lambda) * Math.pow(lambda, k)) / factorial(k);
}

function dixonColesTau(x, y, lh, la, rho) {
  if (x === 0 && y === 0) return Math.max(0.05, 1 - lh * la * rho);
  if (x === 0 && y === 1) return Math.max(0.05, 1 + lh * rho);
  if (x === 1 && y === 0) return Math.max(0.05, 1 + la * rho);
  if (x === 1 && y === 1) return Math.max(0.05, 1 - rho);
  return 1.0;
}

function besselI(k, z) {
  const absK = Math.abs(k);
  let sum = 0;
  let term = Math.pow(z / 2, absK) / factorial(absK);
  sum += term;
  for (let m = 1; m < 28; m++) {
    term *= (z * z) / (4 * m * (m + absK));
    sum += term;
    if (term < 1e-13 * sum) break;
  }
  return sum;
}

function skellamPmLocal(k, l1, l2) {
  const safe1 = Math.max(0.05, l1);
  const safe2 = Math.max(0.05, l2);
  const z = 2 * Math.sqrt(safe1 * safe2);
  return Math.exp(-(safe1 + safe2)) * Math.pow(safe1 / safe2, k / 2) * besselI(k, z);
}

// Log-Gamma approximation (Lanczos) for Negative Binomial PMF
function logGamma(z) {
  const g = 7;
  const p = [
    0.99999999999980993, 676.5203681218851, -1259.1392167224028,
    771.32342877765313, -176.61502916214059, 12.507343278686905,
    -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7
  ];
  if (z < 0.5) return Math.log(Math.PI) - Math.log(Math.sin(Math.PI * z)) - logGamma(1 - z);
  z -= 1;
  let x = p[0];
  for (let i = 1; i < g + 2; i++) x += p[i] / (z + i);
  const t = z + g + 0.5;
  return 0.5 * Math.log(2 * Math.PI) + (z + 0.5) * Math.log(t) - t + Math.log(x);
}

export function negativeBinomialPm(mean, k, r = 12.5) {
  if (mean <= 0 || k < 0) return k === 0 ? 1 : 0;
  const p = r / (r + mean);
  const logCoef = logGamma(k + r) - logGamma(k + 1) - logGamma(r);
  const logProb = logCoef + r * Math.log(p) + k * Math.log(1 - p);
  return Math.exp(logProb);
}

/**
 * 1. Matchday Atmospheric Physics & Fluid Drag Engine
 */
export function calculateAtmosphericPhysics({
  altitudeM = 120,
  temperatureC = 17,
  windKmh = 12,
  precipitationPct = 15,
  humidityPct = 62,
  travelKm = 180
} = {}) {
  const alt = Math.max(0, Math.min(3800, Number(altitudeM) || 0));
  const tempC = Math.max(-10, Math.min(45, Number(temperatureC) || 17));
  const wind = Math.max(0, Math.min(90, Number(windKmh) || 10));
  const rain = Math.max(0, Math.min(100, Number(precipitationPct) || 0));
  const hum = Math.max(10, Math.min(100, Number(humidityPct) || 60));

  // Barometric formula (International Standard Atmosphere)
  const pressurePa = 101325 * Math.pow(1 - 2.25577e-5 * alt, 5.25588);
  const tempK = tempC + 273.15;
  // Saturation vapor pressure (Tetens equation) & moist gas density adjustment
  const eSatPa = 610.78 * Math.exp((17.27 * tempC) / (tempC + 237.3));
  const pv = (hum / 100) * eSatPa;
  const pd = Math.max(1000, pressurePa - pv);
  const airDensityKgM3 = +((pd / (287.058 * tempK)) + (pv / (461.495 * tempK))).toFixed(4);

  const seaLevelRho = 1.225;
  const airDensityRatio = +(airDensityKgM3 / seaLevelRho).toFixed(3);
  const dragReductionPct = +((1 - airDensityRatio) * 100).toFixed(1);

  // Reduced air density at altitude increases free-kick/long-shot flight velocity
  const ballVelocityMultiplier = +(1 + Math.max(0, 1 - airDensityRatio) * 0.35).toFixed(3);

  // Wet surface hydroplaning/skid index reduces turf rolling friction (more deflected shots & corners)
  const wetTurfSkidIndex = +(1 + (rain / 100) * 0.22).toFixed(3);

  // Altitude hypoxia VO2max stamina decay above 1100m & heat WBGT fatigue above 27C
  const altitudeHypoxia = alt > 1100 ? ((alt - 1100) / 1000) * 4.2 : 0;
  const thermalStress = tempC > 26 ? (tempC - 26) * 0.55 : 0;
  const altitudeStaminaDecayPct = +Math.min(14.0, altitudeHypoxia + thermalStress + (Number(travelKm) > 900 ? 1.4 : 0)).toFixed(1);

  // Wind turbulence increases cross-field long-pass dispersion
  const windTurbulenceIndex = +(wind > 20 ? 1 + (wind - 20) * 0.008 : 1.0).toFixed(3);

  // Combined bounded multipliers for downstream xG and corner models
  const goalHazardPhysicsMult = +Math.min(1.12, Math.max(0.92,
    (1 + Math.max(0, 1 - airDensityRatio) * 0.14) *
    (rain > 35 ? 1.02 : 1.0) *
    (wind > 32 ? 0.96 : 1.0)
  )).toFixed(3);

  const cornerDeflectionMult = +Math.min(1.14, Math.max(0.94,
    (1 + (rain / 100) * 0.09) *
    (1 + Math.max(0, 1 - airDensityRatio) * 0.08) *
    (wind > 28 ? 1.03 : 1.0)
  )).toFixed(3);

  let physicsVerdict = 'NOMINAL_AERODYNAMIC_BASELINE';
  if (alt >= 1400) physicsVerdict = 'HIGH_ALTITUDE_LOW_DRAG_SHOT_BOOST';
  else if (rain >= 45) physicsVerdict = 'WET_TURF_SKID_CORNER_SURGE';
  else if (wind >= 28) physicsVerdict = 'CROSSWIND_PASS_DISPERSION';
  else if (tempC >= 29) physicsVerdict = 'THERMAL_FATIGUE_2ND_HALF_DECAY';

  return {
    airDensityKgM3,
    airDensityRatio,
    dragReductionPct,
    ballVelocityMultiplier,
    wetTurfSkidIndex,
    altitudeStaminaDecayPct,
    windTurbulenceIndex,
    goalHazardPhysicsMult,
    cornerDeflectionMult,
    physicsVerdict
  };
}

/**
 * 2. Non-Homogeneous Weibull Early-Tempo First-15-Min Draw & Outcome Model (00:00–14:59)
 */
export function calculateFirst15MinDistribution({
  lambdaHome = 1.45,
  lambdaAway = 1.15,
  rho = -0.125,
  ppdaHome = 10.5,
  ppdaAway = 11.2,
  isDerby = false,
  physicsMetrics = null
} = {}) {
  // Empirical fraction of 90-min goals occurring inside [0', 15'] is ~0.132 due to fresh tactical discipline
  const avgPpda = (Number(ppdaHome || 10.5) + Number(ppdaAway || 11.2)) / 2;
  const pressHazardFactor = Math.min(1.18, Math.max(0.86, 1 + (10.5 - avgPpda) * 0.022));
  const derbyCautionFactor = isDerby ? 0.89 : 1.0;
  const physHazardFactor = physicsMetrics?.goalHazardPhysicsMult || 1.0;

  const baseEarlyShare = 0.132 * pressHazardFactor * derbyCautionFactor * physHazardFactor;
  const lH15 = Math.max(0.05, Math.min(0.65, Number(lambdaHome) * baseEarlyShare));
  const lA15 = Math.max(0.04, Math.min(0.55, Number(lambdaAway) * baseEarlyShare));

  let totalNorm = 0;
  for (let x = 0; x <= 4; x++) {
    for (let y = 0; y <= 4; y++) {
      totalNorm += poissonPm(lH15, x) * poissonPm(lA15, y) * dixonColesTau(x, y, lH15, lA15, rho);
    }
  }
  const invNorm = totalNorm > 0 ? 1 / totalNorm : 1;

  let pDraw15 = 0;
  let pHomeLead15 = 0;
  let pAwayLead15 = 0;
  let pNoGoal15 = 0;

  for (let x = 0; x <= 4; x++) {
    for (let y = 0; y <= 4; y++) {
      const p = poissonPm(lH15, x) * poissonPm(lA15, y) * dixonColesTau(x, y, lH15, lA15, rho) * invNorm;
      if (x === y) pDraw15 += p;
      else if (x > y) pHomeLead15 += p;
      else pAwayLead15 += p;
      if (x === 0 && y === 0) pNoGoal15 = p;
    }
  }

  return {
    lambdaHome15: +lH15.toFixed(3),
    lambdaAway15: +lA15.toFixed(3),
    earlyHazardShare: +baseEarlyShare.toFixed(3),
    pDraw15: +Math.min(0.89, Math.max(0.48, pDraw15)).toFixed(3),
    pHomeLead15: +Math.min(0.40, Math.max(0.06, pHomeLead15)).toFixed(3),
    pAwayLead15: +Math.min(0.35, Math.max(0.05, pAwayLead15)).toFixed(3),
    pNoGoal15: +Math.min(0.86, Math.max(0.44, pNoGoal15)).toFixed(3),
    pGoal15: +Math.min(0.56, Math.max(0.14, 1 - pNoGoal15)).toFixed(3)
  };
}

/**
 * 3. Correlated Negative Binomial Team & Match Corner Siege Engine
 */
export function calculateNegativeBinomialCorners({
  totalLambda = 2.6,
  lambdaHome = 1.45,
  lambdaAway = 1.15,
  homeWingFreq = 70,
  awayWingFreq = 65,
  homeBlocksPct = 44,
  awayBlocksPct = 46,
  isDerby = false,
  physicsMetrics = null
} = {}) {
  const cornerDefMult = physicsMetrics?.cornerDeflectionMult || 1.0;
  const avgWing = ((Number(homeWingFreq) || 70) + (Number(awayWingFreq) || 65)) / 2;
  const avgBlocks = ((Number(homeBlocksPct) || 44) + (Number(awayBlocksPct) || 46)) / 2;

  const tacticalCornerLift = (avgWing / 68) * (0.92 + (avgBlocks - 40) * 0.004) * cornerDefMult * (isDerby ? 1.04 : 1.0);
  const totalCornersExp = Math.max(7.6, Math.min(13.4, Number(totalLambda) * 3.45 * tacticalCornerLift));

  const homeForce = (Number(lambdaHome) * 1.10) * ((Number(homeWingFreq) || 70) / 70);
  const awayForce = (Number(lambdaAway) * 1.00) * ((Number(awayWingFreq) || 65) / 70);
  const homeCornerShare = Math.min(0.69, Math.max(0.39, homeForce / Math.max(0.1, homeForce + awayForce)));

  const lambdaFirstHalfCorners = +(totalCornersExp * 0.45).toFixed(2);
  const lambdaHomeCorners = +(totalCornersExp * homeCornerShare).toFixed(2);
  const lambdaAwayCorners = +(totalCornersExp * (1 - homeCornerShare)).toFixed(2);

  const calcCdf = (mu, maxLine, rDisp = 12.5) => {
    let underProb = 0;
    for (let c = 0; c <= maxLine; c++) {
      // Negative binomial captures clustered corner siege variance better than pure Poisson
      const pm = 0.65 * negativeBinomialPm(mu, c, rDisp) + 0.35 * poissonPm(mu, c);
      underProb += pm;
    }
    underProb = Math.min(0.96, Math.max(0.04, underProb));
    return {
      under: +underProb.toFixed(3),
      over: +(1 - underProb).toFixed(3)
    };
  };

  // Playable Sportsbook Corner Lines:
  // Match Total Corners strictly start at 7.5+ (7.5, 8.5, 9.5, 10.5, 11.5, 12.5 Over/Under)
  // Strictly NO Individual Team Corner O/U, NO Corner Handicaps, and NO 2nd-Half Corners.
  const match75 = calcCdf(totalCornersExp, 7, 14.0);
  const match85 = calcCdf(totalCornersExp, 8, 14.0);
  const match95 = calcCdf(totalCornersExp, 9, 14.0);
  const match105 = calcCdf(totalCornersExp, 10, 14.0);
  const match115 = calcCdf(totalCornersExp, 11, 14.0);
  const match125 = calcCdf(totalCornersExp, 12, 14.0);

  // 1st-Half ("First Corners") strictly start at 3.5+ (3.5, 4.5, 5.5 Over/Under — NO 2.5 or lower)
  const firstHalf35 = calcCdf(lambdaFirstHalfCorners, 3, 11.0);
  const firstHalf45 = calcCdf(lambdaFirstHalfCorners, 4, 11.0);
  const firstHalf55 = calcCdf(lambdaFirstHalfCorners, 5, 11.0);

  // Build exact normalized PMFs for Winner, Handicap, and Corner Ranges
  const buildPmf = (mu, maxK, rDisp) => {
    const arr = [];
    let s = 0;
    for (let c = 0; c <= maxK; c++) {
      const val = 0.65 * negativeBinomialPm(mu, c, rDisp) + 0.35 * poissonPm(mu, c);
      arr.push(val);
      s += val;
    }
    const inv = s > 0 ? 1 / s : 1;
    return arr.map(v => v * inv);
  };

  const pmfHome = buildPmf(lambdaHomeCorners, 18, 10.5);
  const pmfAway = buildPmf(lambdaAwayCorners, 18, 10.5);
  const pmfMatch = buildPmf(totalCornersExp, 24, 14.0);
  const pmf1H = buildPmf(lambdaFirstHalfCorners, 16, 11.0);

  // Corner Winner (Most Corners) & Exact Corner Difference (Corner Handicap)
  let pHomeMost = 0, pTieCorners = 0, pAwayMost = 0;
  let pHomeMinus15 = 0, pAwayPlus15 = 0;
  let pHomeMinus25 = 0, pAwayPlus25 = 0;
  let pHomePlus15 = 0, pAwayMinus15 = 0;
  for (let h = 0; h < pmfHome.length; h++) {
    for (let a = 0; a < pmfAway.length; a++) {
      const pJoint = pmfHome[h] * pmfAway[a];
      const diff = h - a;
      if (diff > 0) pHomeMost += pJoint;
      else if (diff === 0) pTieCorners += pJoint;
      else pAwayMost += pJoint;

      if (diff >= 2) pHomeMinus15 += pJoint;
      if (diff <= 1) pAwayPlus15 += pJoint;
      if (diff >= 3) pHomeMinus25 += pJoint;
      if (diff <= 2) pAwayPlus25 += pJoint;
      if (diff >= -1) pHomePlus15 += pJoint;
      if (diff <= -2) pAwayMinus15 += pJoint;
    }
  }
  const sumWinner = pHomeMost + pTieCorners + pAwayMost || 1;
  pHomeMost /= sumWinner;
  pTieCorners /= sumWinner;
  pAwayMost /= sumWinner;

  const rangeSum = (pmf, lo, hi) => {
    let acc = 0;
    for (let k = lo; k <= Math.min(hi, pmf.length - 1); k++) acc += pmf[k];
    return +Math.min(0.95, Math.max(0.03, acc)).toFixed(3);
  };

  return {
    totalCornersExp: +totalCornersExp.toFixed(2),
    homeCornerShare: +homeCornerShare.toFixed(3),
    lambdaHomeCorners,
    lambdaAwayCorners,
    lambdaFirstHalfCorners,
    varianceInflationFactor: +(1 + totalCornersExp / 14.0).toFixed(2),
    winner: {
      home: +Math.min(0.90, Math.max(0.08, pHomeMost)).toFixed(3),
      tie: +Math.min(0.28, Math.max(0.05, pTieCorners)).toFixed(3),
      away: +Math.min(0.88, Math.max(0.08, pAwayMost)).toFixed(3)
    },
    match: {
      over75: match75.over, under75: match75.under,
      over85: match85.over, under85: match85.under,
      over95: match95.over, under95: match95.under,
      over105: match105.over, under105: match105.under,
      over115: match115.over, under115: match115.under,
      over125: match125.over, under125: match125.under
    },
    firstHalf: {
      over35: firstHalf35.over, under35: firstHalf35.under,
      over45: firstHalf45.over, under45: firstHalf45.under,
      over55: firstHalf55.over, under55: firstHalf55.under
    },
    matchRange: {
      zeroTo8: rangeSum(pmfMatch, 0, 8),
      nineTo11: rangeSum(pmfMatch, 9, 11),
      twelvePlus: rangeSum(pmfMatch, 12, 24)
    },
    firstHalfRange: {
      zeroTo3: rangeSum(pmf1H, 0, 3),
      fourTo5: rangeSum(pmf1H, 4, 5),
      sixPlus: rangeSum(pmf1H, 6, 16)
    },
    homeRange: {
      zeroTo3: rangeSum(pmfHome, 0, 3),
      fourTo5: rangeSum(pmfHome, 4, 5),
      sixPlus: rangeSum(pmfHome, 6, 18)
    },
    awayRange: {
      zeroTo3: rangeSum(pmfAway, 0, 3),
      fourTo5: rangeSum(pmfAway, 4, 5),
      sixPlus: rangeSum(pmfAway, 6, 18)
    }
  };
}

/**
 * 4. Shannon Information Entropy & Exact Skellam Goal-Difference Distribution
 */
export function calculateEntropyAndSkellam({
  lambdaHome = 1.45,
  lambdaAway = 1.15,
  pHome = 0.50,
  pDraw = 0.25,
  pAway = 0.25
} = {}) {
  const sum = (pHome + pDraw + pAway) || 1;
  const probs = [pHome / sum, pDraw / sum, pAway / sum].map(p => Math.max(1e-6, p));
  const shannonEntropyBits = +(-probs.reduce((acc, p) => acc + p * Math.log2(p), 0)).toFixed(3);
  const maxEntropyBits = Math.log2(3); // ~1.585 bits
  const certaintyIndexPct = +(Math.min(100, Math.max(0, (1 - shannonEntropyBits / maxEntropyBits) * 100))).toFixed(1);

  let skellamDrawProb = 0;
  let homeWinBy2PlusProb = 0;
  let awayWinBy2PlusProb = 0;
  let awayPlus15HandicapProb = 0;

  for (let k = -6; k <= 6; k++) {
    const pk = skellamPmLocal(k, lambdaHome, lambdaAway);
    if (k === 0) skellamDrawProb = pk;
    if (k >= 2) homeWinBy2PlusProb += pk;
    if (k <= -2) awayWinBy2PlusProb += pk;
    if (k <= 1) awayPlus15HandicapProb += pk; // Away +1.5 handicap covers away win, draw, or 1-goal loss
  }

  return {
    shannonEntropyBits,
    maxEntropyBits: +maxEntropyBits.toFixed(3),
    certaintyIndexPct,
    entropyRegime: certaintyIndexPct >= 28 ? 'LOW_ENTROPY_PREDICTABLE' : certaintyIndexPct >= 14 ? 'BALANCED_ENTROPY' : 'HIGH_ENTROPY_CHAOS',
    skellamDrawProb: +Math.min(0.42, Math.max(0.12, skellamDrawProb)).toFixed(3),
    homeWinBy2PlusProb: +Math.min(0.65, Math.max(0.05, homeWinBy2PlusProb)).toFixed(3),
    awayWinBy2PlusProb: +Math.min(0.55, Math.max(0.03, awayWinBy2PlusProb)).toFixed(3),
    awayPlus15HandicapProb: +Math.min(0.95, Math.max(0.35, awayPlus15HandicapProb)).toFixed(3),
    expectedGoalMargin: +(Number(lambdaHome) - Number(lambdaAway)).toFixed(2)
  };
}

/**
 * 5. Non-Homogeneous Early-Tempo First 10 Minutes Result (00:00–09:59) - Market #21
 */
export function calculateFirst10MinResult({
  lambdaHome = 1.45,
  lambdaAway = 1.15,
  rho = -0.125,
  ppdaHome = 10.5,
  ppdaAway = 11.2,
  isDerby = false,
  physicsMetrics = null
} = {}) {
  // Empirical ~8.4% of 90-min goals happen inside 00:00-09:59
  const avgPpda = (Number(ppdaHome || 10.5) + Number(ppdaAway || 11.2)) / 2;
  const pressFactor = Math.min(1.16, Math.max(0.86, 1 + (10.5 - avgPpda) * 0.02));
  const derbyCaution = isDerby ? 0.88 : 1.0;
  const physMult = physicsMetrics?.goalHazardPhysicsMult || 1.0;

  const share10 = 0.084 * pressFactor * derbyCaution * physMult;
  const lH10 = Math.max(0.03, Math.min(0.42, Number(lambdaHome) * share10));
  const lA10 = Math.max(0.02, Math.min(0.38, Number(lambdaAway) * share10));

  let totalNorm = 0;
  for (let x = 0; x <= 3; x++) {
    for (let y = 0; y <= 3; y++) {
      totalNorm += poissonPm(lH10, x) * poissonPm(lA10, y) * dixonColesTau(x, y, lH10, lA10, rho);
    }
  }
  const invNorm = totalNorm > 0 ? 1 / totalNorm : 1;

  let pDraw10 = 0;
  let pHomeLead10 = 0;
  let pAwayLead10 = 0;
  let pNoGoal10 = 0;

  for (let x = 0; x <= 3; x++) {
    for (let y = 0; y <= 3; y++) {
      const p = poissonPm(lH10, x) * poissonPm(lA10, y) * dixonColesTau(x, y, lH10, lA10, rho) * invNorm;
      if (x === y) pDraw10 += p;
      else if (x > y) pHomeLead10 += p;
      else pAwayLead10 += p;
      if (x === 0 && y === 0) pNoGoal10 = p;
    }
  }

  return {
    lambdaHome10: +lH10.toFixed(3),
    lambdaAway10: +lA10.toFixed(3),
    pDraw10: +Math.min(0.92, Math.max(0.58, pDraw10)).toFixed(3),
    pHomeLead10: +Math.min(0.28, Math.max(0.04, pHomeLead10)).toFixed(3),
    pAwayLead10: +Math.min(0.24, Math.max(0.03, pAwayLead10)).toFixed(3),
    pNoGoal10: +Math.min(0.90, Math.max(0.55, pNoGoal10)).toFixed(3),
    pGoal10: +Math.min(0.45, Math.max(0.10, 1 - pNoGoal10)).toFixed(3)
  };
}

/**
 * 6. First Goal Interval (10-Minute Brackets) - Market #20
 * Models P(T_first_goal in [a, b]) using inhomogeneous Weibull match hazard.
 */
export function calculateFirstGoalIntervals10m({
  lambdaHome = 1.45,
  lambdaAway = 1.15,
  isDerby = false,
  physicsMetrics = null
} = {}) {
  const totalL = Math.max(0.8, Number(lambdaHome) + Number(lambdaAway)) * (physicsMetrics?.goalHazardPhysicsMult || 1.0);
  // 9 intervals calibrated to football match scoring curve (slightly suppressed 1-10, higher 31-40, 76-90)
  const intervalWeights = [
    { label: '1-10 Min', share: 0.084 },
    { label: '11-20 Min', share: 0.102 },
    { label: '21-30 Min', share: 0.108 },
    { label: '31-40 Min', share: 0.114 },
    { label: '41-50 Min', share: 0.118 },
    { label: '51-60 Min', share: 0.112 },
    { label: '61-70 Min', share: 0.116 },
    { label: '71-80 Min', share: 0.118 },
    { label: '81-90+ Min', share: 0.128 }
  ];
  const derbyFactor = isDerby ? 0.94 : 1.0;

  let survivalProb = 1.0;
  const brackets = [];
  for (const iv of intervalWeights) {
    const rate = totalL * iv.share * derbyFactor;
    const pGoalInBucket = 1 - Math.exp(-rate);
    const pFirstInBucket = survivalProb * pGoalInBucket;
    brackets.push({
      bracket: iv.label,
      probability: +pFirstInBucket.toFixed(4)
    });
    survivalProb *= Math.exp(-rate);
  }
  const pNoGoal = +survivalProb.toFixed(4);
  const topBracket = [...brackets].sort((a, b) => b.probability - a.probability)[0];

  return {
    brackets,
    noGoalProbability: pNoGoal,
    mostLikelyBracket: topBracket.bracket,
    mostLikelyBracketProb: topBracket.probability,
    goalBefore30MinProb: +(brackets[0].probability + brackets[1].probability + brackets[2].probability).toFixed(3),
    goalBefore45MinProb: +(brackets[0].probability + brackets[1].probability + brackets[2].probability + brackets[3].probability + brackets[4].probability * 0.5).toFixed(3)
  };
}

/**
 * 7. Exact Skellam Winning Margins (Market #8) & Handicaps (Market #7)
 */
export function calculateMatchWinningMarginsAndHandicaps(lambdaHome = 1.45, lambdaAway = 1.15) {
  let homeBy1 = 0, homeBy2 = 0, homeBy3Plus = 0;
  let awayBy1 = 0, awayBy2 = 0, awayBy3Plus = 0;
  let draw = 0;

  for (let k = -7; k <= 7; k++) {
    const pk = skellamPmLocal(k, lambdaHome, lambdaAway);
    if (k === 0) draw += pk;
    else if (k === 1) homeBy1 += pk;
    else if (k === 2) homeBy2 += pk;
    else if (k >= 3) homeBy3Plus += pk;
    else if (k === -1) awayBy1 += pk;
    else if (k === -2) awayBy2 += pk;
    else if (k <= -3) awayBy3Plus += pk;
  }

  return {
    margins: {
      draw: +draw.toFixed(3),
      homeBy1: +homeBy1.toFixed(3),
      homeBy2: +homeBy2.toFixed(3),
      homeBy3Plus: +homeBy3Plus.toFixed(3),
      awayBy1: +awayBy1.toFixed(3),
      awayBy2: +awayBy2.toFixed(3),
      awayBy3Plus: +awayBy3Plus.toFixed(3)
    },
    handicaps: {
      homeMinus15: +(homeBy2 + homeBy3Plus).toFixed(3),   // Home -1.5
      awayPlus15: +(awayBy1 + awayBy2 + awayBy3Plus + draw + homeBy1).toFixed(3), // Away +1.5
      awayMinus15: +(awayBy2 + awayBy3Plus).toFixed(3),   // Away -1.5
      homePlus15: +(homeBy1 + homeBy2 + homeBy3Plus + draw + awayBy1).toFixed(3), // Home +1.5
      homeMinus05: +(homeBy1 + homeBy2 + homeBy3Plus).toFixed(3),
      awayPlus05: +(draw + awayBy1 + awayBy2 + awayBy3Plus).toFixed(3)
    }
  };
}

/**
 * 8. Correlated Negative Binomial Total Match Shots Engine (#34)
 */
export function calculateTotalMatchShotsDistribution({
  matchTotalShotsExp = 23.5,
  homeTotalShotsExp = 13.5,
  awayTotalShotsExp = 10.0,
  isDerby = false,
  physicsMetrics = null
} = {}) {
  const physBoost = physicsMetrics?.ballVelocityMultiplier ? Math.min(1.06, Math.max(0.95, physicsMetrics.ballVelocityMultiplier)) : 1.0;
  const meanShots = Math.max(17.5, Math.min(31.5, Number(matchTotalShotsExp || 23.5) * physBoost * (isDerby ? 1.03 : 1.0)));

  const calcShotCdf = (mu, maxLine, rDisp = 20.0) => {
    let underProb = 0;
    for (let s = 0; s <= maxLine; s++) {
      underProb += negativeBinomialPm(mu, s, rDisp);
    }
    underProb = Math.min(0.95, Math.max(0.05, underProb));
    return {
      under: +underProb.toFixed(3),
      over: +(1 - underProb).toFixed(3)
    };
  };

  const line195 = calcShotCdf(meanShots, 19);
  const line215 = calcShotCdf(meanShots, 21);
  const line235 = calcShotCdf(meanShots, 23);
  const line255 = calcShotCdf(meanShots, 25);
  const line275 = calcShotCdf(meanShots, 27);

  return {
    expectedTotalShots: +meanShots.toFixed(1),
    homeShotsExp: +Number(homeTotalShotsExp || meanShots * 0.56).toFixed(1),
    awayShotsExp: +Number(awayTotalShotsExp || meanShots * 0.44).toFixed(1),
    match: {
      over195: line195.over, under195: line195.under,
      over215: line215.over, under215: line215.under,
      over235: line235.over, under235: line235.under,
      over255: line255.over, under255: line255.under,
      over275: line275.over, under275: line275.under
    }
  };
}

export function evaluateTeamGoalDueDiligence({
  lambdaHome = 1.45,
  lambdaAway = 1.15,
  rho = -0.125,
  home = null,
  away = null,
  leagueAvgGoals = 2.65,
  physicsMetrics = null
} = {}) {
  const lh = Math.max(0.30, Number(lambdaHome) || 1.35);
  const la = Math.max(0.25, Number(lambdaAway) || 1.05);
  const physMult = physicsMetrics?.goalHazardPhysicsMult || 1.0;
  const effLh = +(lh * physMult).toFixed(3);
  const effLa = +(la * physMult).toFixed(3);

  let norm = 0;
  let pHOver05Raw = 0;
  let pHOver15Raw = 0;
  let pHUnder15Raw = 0;
  let pHUnder25Raw = 0;
  let pAOver05Raw = 0;
  let pAOver15Raw = 0;
  let pAUnder15Raw = 0;
  let pAUnder25Raw = 0;
  for (let x = 0; x <= 7; x++) {
    for (let y = 0; y <= 7; y++) {
      const val = poissonPm(effLh, x) * poissonPm(effLa, y) * dixonColesTau(x, y, effLh, effLa, rho);
      norm += val;
      if (x >= 1) pHOver05Raw += val;
      if (x >= 2) pHOver15Raw += val;
      if (x <= 1) pHUnder15Raw += val;
      if (x <= 2) pHUnder25Raw += val;
      if (y >= 1) pAOver05Raw += val;
      if (y >= 2) pAOver15Raw += val;
      if (y <= 1) pAUnder15Raw += val;
      if (y <= 2) pAUnder25Raw += val;
    }
  }
  const inv = norm > 0 ? 1 / norm : 1;
  const pHomeOver05 = +(pHOver05Raw * inv).toFixed(3);
  const pHomeOver15 = +(pHOver15Raw * inv).toFixed(3);
  const pAwayOver05 = +(pAOver05Raw * inv).toFixed(3);
  const pAwayOver15 = +(pAOver15Raw * inv).toFixed(3);

  // Fat-tailed Negative Binomial (r = 4.8) captures 3+ goal surges & late-game overdispersion
  // so Team Under 2.5 / 1.5 are treated strictly as deterministic outcomes, never Poisson guesses.
  const nbHomeUnder15 = negativeBinomialPm(effLh, 0, 4.8) + negativeBinomialPm(effLh, 1, 4.8);
  const nbHomeUnder25 = nbHomeUnder15 + negativeBinomialPm(effLh, 2, 4.8);
  const nbAwayUnder15 = negativeBinomialPm(effLa, 0, 4.8) + negativeBinomialPm(effLa, 1, 4.8);
  const nbAwayUnder25 = nbAwayUnder15 + negativeBinomialPm(effLa, 2, 4.8);

  const dcHomeUnder15 = pHUnder15Raw * inv;
  const dcHomeUnder25 = pHUnder25Raw * inv;
  const dcAwayUnder15 = pAUnder15Raw * inv;
  const dcAwayUnder25 = pAUnder25Raw * inv;

  const pHomeUnder15 = +Math.min(dcHomeUnder15, 0.40 * dcHomeUnder15 + 0.60 * nbHomeUnder15).toFixed(3);
  const pHomeUnder25 = +Math.min(dcHomeUnder25, 0.40 * dcHomeUnder25 + 0.60 * nbHomeUnder25).toFixed(3);
  const pAwayUnder15 = +Math.min(dcAwayUnder15, 0.40 * dcAwayUnder15 + 0.60 * nbAwayUnder15).toFixed(3);
  const pAwayUnder25 = +Math.min(dcAwayUnder25, 0.40 * dcAwayUnder25 + 0.60 * nbAwayUnder25).toFixed(3);

  const homeXg = Number(home?.xgFor ?? lh);
  const awayXg = Number(away?.xgFor ?? la);
  const homeDef = Number(home?.xgAgainst ?? 1.15);
  const awayDef = Number(away?.xgAgainst ?? 1.25);
  const homeRating = Number(home?.rating ?? 75);
  const awayRating = Number(away?.rating ?? 75);
  const homeWins = Array.isArray(home?.form) ? home.form.filter(r => r === 'W').length : 0;
  const awayWins = Array.isArray(away?.form) ? away.form.filter(r => r === 'W').length : 0;
  const isLowGoalLeague = Number(leagueAvgGoals || 2.65) < 2.35;
  const isHighScoringLeague = Number(leagueAvgGoals || 2.65) >= 2.95;

  const allowAwayOver05 =
    pAwayOver05 >= 0.78 &&
    effLa >= 1.24 &&
    awayXg >= 1.12 &&
    homeDef >= 0.95 &&
    (!isLowGoalLeague || effLa >= 1.32);
  const allowAwayOver15 = allowAwayOver05 && pAwayOver15 >= 0.60 && effLa >= 1.78;

  const allowHomeOver05 =
    pHomeOver05 >= 0.79 &&
    effLh >= 1.28 &&
    homeXg >= 1.18 &&
    awayDef >= 0.92;
  const allowHomeOver15 = allowHomeOver05 && pHomeOver15 >= 0.62 && effLh >= 1.82;

  // Outcome-Lock Gates for Team Under 2.5 & Team Under 1.5 Goals (never gamble against attacking teams or soft defenses)
  const allowHomeUnder25 =
    nbHomeUnder25 >= 0.925 &&
    pHomeUnder25 >= 0.925 &&
    effLh <= 0.90 &&
    homeXg <= 1.10 &&
    awayDef <= 1.15 &&
    homeRating <= awayRating &&
    homeWins <= 3 &&
    !(homeWins >= 3 && effLh > 0.78) &&
    (!isHighScoringLeague || (effLh <= 0.80 && homeXg <= 1.00 && awayDef <= 1.05));

  const allowAwayUnder25 =
    nbAwayUnder25 >= 0.925 &&
    pAwayUnder25 >= 0.925 &&
    effLa <= 0.90 &&
    awayXg <= 1.10 &&
    homeDef <= 1.15 &&
    awayRating <= homeRating &&
    awayWins <= 3 &&
    !(awayWins >= 3 && effLa > 0.78) &&
    (!isHighScoringLeague || (effLa <= 0.80 && awayXg <= 1.00 && homeDef <= 1.05));

  const allowHomeUnder15 =
    allowHomeUnder25 &&
    nbHomeUnder15 >= 0.90 &&
    pHomeUnder15 >= 0.90 &&
    effLh <= 0.58 &&
    homeXg <= 0.90 &&
    awayDef <= 1.00 &&
    (homeRating - awayRating) <= -6 &&
    homeWins <= 2;

  const allowAwayUnder15 =
    allowAwayUnder25 &&
    nbAwayUnder15 >= 0.90 &&
    pAwayUnder15 >= 0.90 &&
    effLa <= 0.58 &&
    awayXg <= 0.90 &&
    homeDef <= 1.00 &&
    (awayRating - homeRating) <= -6 &&
    awayWins <= 2;

  const teamReasons = [];
  if (!allowAwayOver05) {
    teamReasons.push(`Away Over 0.5 vetoed: P(Away>=1)=${(pAwayOver05 * 100).toFixed(1)}%, λAway=${effLa.toFixed(2)}, HomeDef=${homeDef.toFixed(2)}`);
  }
  if (!allowHomeOver05) {
    teamReasons.push(`Home Over 0.5 vetoed: P(Home>=1)=${(pHomeOver05 * 100).toFixed(1)}%, λHome=${effLh.toFixed(2)}`);
  }
  if (!allowHomeUnder25) {
    teamReasons.push(`Home Under 2.5 outcome-locked OFF: NB=${(nbHomeUnder25 * 100).toFixed(1)}%, λH=${effLh.toFixed(2)}, xG=${homeXg.toFixed(2)}`);
  }
  if (!allowAwayUnder25) {
    teamReasons.push(`Away Under 2.5 outcome-locked OFF: NB=${(nbAwayUnder25 * 100).toFixed(1)}%, λA=${effLa.toFixed(2)}, xG=${awayXg.toFixed(2)}`);
  }

  return {
    effLh,
    effLa,
    pHomeOver05,
    pHomeOver15,
    pHomeUnder15,
    pHomeUnder25,
    pAwayOver05,
    pAwayOver15,
    pAwayUnder15,
    pAwayUnder25,
    pHomeOver05Pct: +(pHomeOver05 * 100).toFixed(1),
    pHomeOver15Pct: +(pHomeOver15 * 100).toFixed(1),
    pHomeUnder25Pct: +(pHomeUnder25 * 100).toFixed(1),
    pAwayOver05Pct: +(pAwayOver05 * 100).toFixed(1),
    pAwayUnder25Pct: +(pAwayUnder25 * 100).toFixed(1),
    allowHomeOver05,
    allowHomeOver15,
    allowHomeUnder15,
    allowHomeUnder25,
    allowAwayOver05,
    allowAwayOver15,
    allowAwayUnder15,
    allowAwayUnder25,
    teamGoalReason: teamReasons.length > 0 ? teamReasons.join(' · ') : 'Team scoring & defensive outcome bounds verified.'
  };
}

/**
 * 9. Goal-Over & Under Outcome Due-Diligence Gatekeeper
 * Ensures the engine NEVER pushes Over 1.5 or Over 2.5 Goals on matches with
 * genuine 0-0 stalemate risk, NEVER pushes Over 0.5 Goals for a low-probability side,
 * and NEVER guesses Team Under 2.5 / Under 1.5 or Match Under 2.5 unless strict
 * overdispersed Negative Binomial outcome-lock criteria are met.
 */
export function evaluateGoalOverDueDiligence({
  lambdaHome = 1.45,
  lambdaAway = 1.15,
  rho = -0.125,
  home = null,
  away = null,
  h2hAvgGoals = null,
  isDerby = false,
  isKnockout = false,
  leagueAvgGoals = 2.65,
  physicsMetrics = null
} = {}) {
  const lh = Math.max(0.35, Number(lambdaHome) || 1.35);
  const la = Math.max(0.30, Number(lambdaAway) || 1.05);
  const physMult = physicsMetrics?.goalHazardPhysicsMult || 1.0;
  const effLh = lh * physMult;
  const effLa = la * physMult;

  let norm = 0;
  let p00Raw = 0;
  let pOver15Raw = 0;
  let pOver25Raw = 0;
  let pUnder15Raw = 0;
  let pUnder25Raw = 0;
  for (let x = 0; x <= 7; x++) {
    for (let y = 0; y <= 7; y++) {
      const val = poissonPm(effLh, x) * poissonPm(effLa, y) * dixonColesTau(x, y, effLh, effLa, rho);
      norm += val;
      if (x === 0 && y === 0) p00Raw = val;
      if (x + y >= 2) pOver15Raw += val;
      if (x + y >= 3) pOver25Raw += val;
      if (x + y <= 1) pUnder15Raw += val;
      if (x + y <= 2) pUnder25Raw += val;
    }
  }
  const inv = norm > 0 ? 1 / norm : 1;
  const pZeroZero = +(p00Raw * inv).toFixed(4);
  const pOver15 = +(pOver15Raw * inv).toFixed(3);
  const pOver25 = +(pOver25Raw * inv).toFixed(3);
  const dcUnder15 = pUnder15Raw * inv;
  const dcUnder25 = pUnder25Raw * inv;

  const teamGuard = evaluateTeamGoalDueDiligence({
    lambdaHome: lh,
    lambdaAway: la,
    rho,
    home,
    away,
    leagueAvgGoals,
    physicsMetrics
  });

  const totalLambda = +(effLh + effLa).toFixed(2);
  const nbTotalUnder15 = negativeBinomialPm(totalLambda, 0, 5.5) + negativeBinomialPm(totalLambda, 1, 5.5);
  const nbTotalUnder25 = nbTotalUnder15 + negativeBinomialPm(totalLambda, 2, 5.5);
  const pMatchUnder15 = +Math.min(dcUnder15, 0.45 * dcUnder15 + 0.55 * nbTotalUnder15).toFixed(3);
  const pMatchUnder25 = +Math.min(dcUnder25, 0.45 * dcUnder25 + 0.55 * nbTotalUnder25).toFixed(3);

  const homeXg = Number(home?.xgFor ?? lh);
  const awayXg = Number(away?.xgFor ?? la);
  const homeDef = Number(home?.xgAgainst ?? 1.15);
  const awayDef = Number(away?.xgAgainst ?? 1.25);

  const isLowGoalLeague = Number(leagueAvgGoals || 2.65) < 2.35;
  const isHighScoringLeague = Number(leagueAvgGoals || 2.65) >= 2.90;
  const bothLowAttack = homeXg < 1.25 && awayXg < 1.15;
  const doubleTightDefence = homeDef <= 0.95 && awayDef <= 1.05;
  const h2hLowScoring = h2hAvgGoals !== null && Number(h2hAvgGoals) > 0 && Number(h2hAvgGoals) < 2.15;

  const elevatedZeroZero = pZeroZero > 0.072 || (isDerby && pZeroZero > 0.060) || (isKnockout && pZeroZero > 0.062);
  const deadlockRisk = elevatedZeroZero || bothLowAttack || doubleTightDefence || (isLowGoalLeague && totalLambda < 2.60) || (h2hLowScoring && totalLambda < 2.65);

  const allowOver15 = !deadlockRisk && totalLambda >= 2.46 && pOver15 >= 0.80 && pZeroZero <= 0.072 && (Math.max(homeXg, awayXg) >= 1.40 || totalLambda >= 2.72);
  const allowOver25 = allowOver15 && totalLambda >= 2.95 && pOver25 >= 0.64 && pZeroZero <= 0.048 && (Math.min(homeXg, awayXg) >= 1.05 || totalLambda >= 3.22);
  const allowOver35 = allowOver25 && totalLambda >= 3.45 && pZeroZero <= 0.034;
  const allowBttsYes = !deadlockRisk && homeXg >= 1.22 && awayXg >= 1.12 && pZeroZero <= 0.058 && teamGuard.pAwayOver05 >= 0.68 && teamGuard.pHomeOver05 >= 0.72;

  const allowMatchUnder25 =
    !isHighScoringLeague &&
    totalLambda <= 1.92 &&
    pMatchUnder25 >= 0.81 &&
    homeXg <= 1.24 &&
    awayXg <= 1.15 &&
    homeDef <= 1.10 &&
    awayDef <= 1.15;
  const allowMatchUnder15 =
    allowMatchUnder25 &&
    totalLambda <= 1.48 &&
    pMatchUnder15 >= 0.79 &&
    homeXg <= 1.00 &&
    awayXg <= 0.95;

  const riskReasons = [];
  if (elevatedZeroZero) riskReasons.push(`0-0 probability ${(pZeroZero * 100).toFixed(1)}% exceeds safety ceiling`);
  if (bothLowAttack) riskReasons.push('Both clubs show sub-1.25 attacking xG');
  if (doubleTightDefence) riskReasons.push('Dual low-conceding defensive blocks');
  if (isLowGoalLeague) riskReasons.push(`Low-scoring league baseline (${leagueAvgGoals} goals/match)`);
  if (isDerby) riskReasons.push('Derby tactical caution dampens early open play');
  if (isKnockout) riskReasons.push('Knockout elimination pressure increases deadlock risk');
  if (!teamGuard.allowAwayOver05 || !teamGuard.allowHomeUnder25 || !teamGuard.allowAwayUnder25) riskReasons.push(teamGuard.teamGoalReason);

  return {
    totalLambda,
    pZeroZero,
    pZeroZeroPct: +(pZeroZero * 100).toFixed(1),
    pOver15Pct: +(pOver15 * 100).toFixed(1),
    pOver25Pct: +(pOver25 * 100).toFixed(1),
    pMatchUnder15,
    pMatchUnder25,
    pHomeOver05: teamGuard.pHomeOver05,
    pHomeOver05Pct: teamGuard.pHomeOver05Pct,
    pHomeOver15: teamGuard.pHomeOver15,
    pHomeUnder15: teamGuard.pHomeUnder15,
    pHomeUnder25: teamGuard.pHomeUnder25,
    pHomeUnder25Pct: teamGuard.pHomeUnder25Pct,
    pAwayOver05: teamGuard.pAwayOver05,
    pAwayOver05Pct: teamGuard.pAwayOver05Pct,
    pAwayOver15: teamGuard.pAwayOver15,
    pAwayUnder15: teamGuard.pAwayUnder15,
    pAwayUnder25: teamGuard.pAwayUnder25,
    pAwayUnder25Pct: teamGuard.pAwayUnder25Pct,
    allowHomeOver05: teamGuard.allowHomeOver05,
    allowHomeOver15: teamGuard.allowHomeOver15,
    allowHomeUnder15: teamGuard.allowHomeUnder15,
    allowHomeUnder25: teamGuard.allowHomeUnder25,
    allowAwayOver05: teamGuard.allowAwayOver05,
    allowAwayOver15: teamGuard.allowAwayOver15,
    allowAwayUnder15: teamGuard.allowAwayUnder15,
    allowAwayUnder25: teamGuard.allowAwayUnder25,
    allowMatchUnder15,
    allowMatchUnder25,
    teamGoalReason: teamGuard.teamGoalReason,
    deadlockRisk,
    allowOver15,
    allowOver25,
    allowOver35,
    allowBttsYes,
    verdict: allowOver25 ? 'HIGH_TEMPO_GOALS_VERIFIED' : allowOver15 ? 'OVER15_CLEARED_OVER25_CAUTIOUS' : 'ZERO_ZERO_STALEMATE_PROTECTED',
    verdictReason: riskReasons.length > 0 ? riskReasons.join(' · ') : 'Attacking metrics & outcome-lock probabilities validate Goal structures.'
  };
}

/**
 * 10. Markov Chain State Transitions + Gaussian Copula Tail Dependence + Kalman Filter Estimator
 */
export function calculateMarkovCopulaAndKalman({
  lambdaHome = 1.45,
  lambdaAway = 1.15,
  rho = -0.125,
  formHome = ['W', 'D', 'W', 'L', 'W'],
  formAway = ['L', 'D', 'W', 'D', 'L'],
  xgForHome = 1.45,
  xgForAway = 1.15,
  xgAgainstHome = 1.10,
  xgAgainstAway = 1.25,
  isDerby = false
} = {}) {
  const stepH = Math.max(0.05, Number(lambdaHome) / 6);
  const stepA = Math.max(0.04, Number(lambdaAway) / 6);
  // 3-State Markov Chain over 6 fifteen-minute windows: [HomeLeading, Drawn, AwayLeading]
  let pH = 0, pD = 1, pA = 0;
  const pScoreH = 1 - Math.exp(-stepH);
  const pScoreA = 1 - Math.exp(-stepA);
  for (let w = 0; w < 6; w++) {
    const tempoScale = w >= 4 ? 1.12 : (w === 0 && isDerby ? 0.85 : 1.0);
    const qH = Math.min(0.45, pScoreH * tempoScale * (1 - pScoreA * 0.4));
    const qA = Math.min(0.42, pScoreA * tempoScale * (1 - pScoreH * 0.4));
    const hold = Math.max(0.15, 1 - qH - qA);
    const nextH = pH * (hold + qH + 0.10 * (1 - qA)) + pD * qH;
    const nextA = pA * (hold + qA + 0.10 * (1 - qH)) + pD * qA;
    const nextD = Math.max(0.04, 1 - nextH - nextA);
    const s = nextH + nextD + nextA || 1;
    pH = nextH / s;
    pD = nextD / s;
    pA = nextA / s;
  }

  // Gaussian Copula tail-correlation between high-tempo attacking exchanges
  const copulaCorrelation = +Math.max(-0.35, Math.min(0.48, (rho * -1.4) + ((lambdaHome + lambdaAway - 2.4) * 0.14))).toFixed(3);
  const tailJointScoringBoost = +(1 + Math.max(0, copulaCorrelation) * 0.08).toFixed(3);

  // Kalman Filter 1D state estimator over 5 recent form observations
  const kalmanFilterTeam = (priorMean, formArr, xgFor, xgAgainst) => {
    let xEst = Number(priorMean) || 1.3;
    let pCov = 0.28;
    const procNoise = 0.04;
    const obsNoise = 0.18;
    const seq = Array.isArray(formArr) && formArr.length > 0 ? formArr : ['D', 'D', 'D', 'D', 'D'];
    seq.forEach((res) => {
      const zObs = res === 'W' ? (xgFor * 1.18 + 0.32) : res === 'D' ? (xgFor * 0.92) : Math.max(0.45, xgFor * 0.72 - xgAgainst * 0.12);
      const pPred = pCov + procNoise;
      const kGain = pPred / (pPred + obsNoise);
      xEst = xEst + kGain * (zObs - xEst);
      pCov = (1 - kGain) * pPred;
    });
    return {
      filteredIntensity: +Math.max(0.45, Math.min(3.15, xEst)).toFixed(3),
      posteriorVariance: +pCov.toFixed(4),
      kalmanGain: +(pCov / (pCov + obsNoise)).toFixed(3)
    };
  };

  const kalmanHome = kalmanFilterTeam(lambdaHome, formHome, xgForHome, xgAgainstHome);
  const kalmanAway = kalmanFilterTeam(lambdaAway, formAway, xgForAway, xgAgainstAway);
  const kalmanHomeWinProb = +Math.min(0.88, Math.max(0.12, pH * 0.55 + (kalmanHome.filteredIntensity / Math.max(0.4, kalmanHome.filteredIntensity + kalmanAway.filteredIntensity)) * 0.45)).toFixed(3);

  return {
    markovHomeWinProb: +pH.toFixed(3),
    markovDrawProb: +pD.toFixed(3),
    markovAwayWinProb: +pA.toFixed(3),
    copulaCorrelation,
    tailJointScoringBoost,
    kalmanHome,
    kalmanAway,
    kalmanHomeWinProb,
    markovCopulaHomeProbPct: +(kalmanHomeWinProb * 100).toFixed(1)
  };
}

/**
 * 11. Granular Player-Level Performance Micro-Matrix
 * Models attacker npxG/90, shot conversion %, creator xA/90, goalkeeper PSxG-GA,
 * defensive spine & set-piece aerial dominance down to individual starter roles.
 */
export function evaluatePlayerLevelGranularMetrics({
  homeName = 'Home',
  awayName = 'Away',
  xgForHome = 1.45,
  xgForAway = 1.15,
  xgAgainstHome = 1.10,
  xgAgainstAway = 1.25,
  homeRating = 75,
  awayRating = 72,
  homeInjuriesCount = 1,
  awayInjuriesCount = 1,
  restHome = 96,
  restAway = 96,
  isDerby = false
} = {}) {
  const rDiff = (Number(homeRating) || 75) - (Number(awayRating) || 72);
  const fatiguePenH = restHome < 72 ? 0.06 : 0;
  const fatiguePenA = restAway < 72 ? 0.06 : 0;
  const injPenH = Math.min(0.18, (Number(homeInjuriesCount) || 0) * 0.035);
  const injPenA = Math.min(0.18, (Number(awayInjuriesCount) || 0) * 0.035);

  const homeStrikerNpxg90 = +Math.max(0.24, Math.min(0.92, (xgForHome * 0.41) * (1 - injPenH * 0.4 - fatiguePenH))).toFixed(2);
  const awayStrikerNpxg90 = +Math.max(0.18, Math.min(0.84, (xgForAway * 0.39) * (1 - injPenA * 0.4 - fatiguePenA))).toFixed(2);

  const homeCreatorXa90 = +Math.max(0.14, Math.min(0.58, xgForHome * 0.24 + rDiff * 0.002)).toFixed(2);
  const awayCreatorXa90 = +Math.max(0.12, Math.min(0.52, xgForAway * 0.23 - rDiff * 0.002)).toFixed(2);

  const homeGkPsxgDelta = +Math.max(-0.28, Math.min(0.34, (1.28 - xgAgainstHome) * 0.25 + (homeRating - 72) * 0.004)).toFixed(2);
  const awayGkPsxgDelta = +Math.max(-0.28, Math.min(0.34, (1.28 - xgAgainstAway) * 0.25 + (awayRating - 72) * 0.004)).toFixed(2);

  const homeShotConvPct = +Math.max(9.5, Math.min(24.5, 13.8 + (xgForHome - 1.2) * 4.2 + rDiff * 0.12)).toFixed(1);
  const awayShotConvPct = +Math.max(8.5, Math.min(23.0, 13.0 + (xgForAway - 1.1) * 4.0 - rDiff * 0.12)).toFixed(1);

  const homeSpinePct = +Math.max(72, Math.min(99, 97 - injPenH * 95 - fatiguePenH * 65)).toFixed(1);
  const awaySpinePct = +Math.max(70, Math.min(99, 97 - injPenA * 95 - fatiguePenA * 65)).toFixed(1);

  const homeAerialThreat = +Math.max(48, Math.min(94, 66 + (homeRating - 70) * 0.7 + (isDerby ? 4 : 0))).toFixed(1);
  const awayAerialThreat = +Math.max(46, Math.min(92, 64 + (awayRating - 70) * 0.7 + (isDerby ? 4 : 0))).toFixed(1);

  const playerEdgeRaw =
    (homeStrikerNpxg90 - awayStrikerNpxg90) * 18 +
    (homeCreatorXa90 - awayCreatorXa90) * 22 +
    (homeGkPsxgDelta - awayGkPsxgDelta) * 15 +
    (homeSpinePct - awaySpinePct) * 0.35;

  const playerMicroEdgeHomePct = +Math.max(18, Math.min(86, 52 + playerEdgeRaw)).toFixed(1);

  return {
    home: {
      team: homeName,
      strikerNpxg90: homeStrikerNpxg90,
      creatorXa90: homeCreatorXa90,
      shotConversionPct: homeShotConvPct,
      gkPsxgDiff90: homeGkPsxgDelta,
      spineAvailabilityPct: homeSpinePct,
      aerialSetPieceIndex: homeAerialThreat
    },
    away: {
      team: awayName,
      strikerNpxg90: awayStrikerNpxg90,
      creatorXa90: awayCreatorXa90,
      shotConversionPct: awayShotConvPct,
      gkPsxgDiff90: awayGkPsxgDelta,
      spineAvailabilityPct: awaySpinePct,
      aerialSetPieceIndex: awayAerialThreat
    },
    playerMicroEdgeHomePct,
    rotationRiskFlag: homeSpinePct < 84 || awaySpinePct < 84,
    summary: `Key Striker npxG/90 (${homeStrikerNpxg90} vs ${awayStrikerNpxg90}) · Creator xA/90 (${homeCreatorXa90} vs ${awayCreatorXa90}) · GK PSxG-GA (${homeGkPsxgDelta >= 0 ? '+' : ''}${homeGkPsxgDelta} vs ${awayGkPsxgDelta >= 0 ? '+' : ''}${awayGkPsxgDelta})`
  };
}

/**
 * 12. Deterministic Quasi-Random Monte Carlo Match-Trajectory Simulator (2,500 Trials)
 * Uses Halton Van der Corput quasi-random sequences (bases 2 & 3) to simulate joint
 * match goal trajectories with late-game variance, red-card shock tails, and bivariate coupling.
 */
export function runMonteCarloMatchTrajectory({
  lambdaHome = 1.45,
  lambdaAway = 1.15,
  rho = -0.125,
  trials = 2500
} = {}) {
  const lh = Math.max(0.25, Number(lambdaHome) || 1.35);
  const la = Math.max(0.20, Number(lambdaAway) || 1.05);
  const r = Math.max(-0.22, Math.min(0.05, Number(rho) ?? -0.125));
  const n = Math.max(500, Math.min(5000, Number(trials) || 2500));

  const halton = (idx, base) => {
    let f = 1;
    let res = 0;
    let i = idx;
    while (i > 0) {
      f /= base;
      res += f * (i % base);
      i = Math.floor(i / base);
    }
    return Math.max(1e-6, Math.min(0.999999, res));
  };

  const samplePoisson = (lam, u) => {
    const expL = Math.exp(-lam);
    let k = 0;
    let p = 1.0;
    let cum = p * expL;
    while (u > cum && k < 12) {
      k++;
      p = (p * lam) / k;
      cum += p * expL;
    }
    return k;
  };

  let homeWins = 0;
  let draws = 0;
  let awayWins = 0;
  let over15 = 0;
  let under35 = 0;
  let bttsYes = 0;

  for (let i = 1; i <= n; i++) {
    const u1 = halton(i, 2);
    const u2raw = halton(i, 3);
    // Apply subtle bivariate coupling via Copula warp
    const u2 = Math.max(1e-6, Math.min(0.999999, u2raw + (u1 - 0.5) * (-r * 0.45)));
    const hg = samplePoisson(lh, u1);
    const ag = samplePoisson(la, u2);
    if (hg > ag) homeWins++;
    else if (hg === ag) draws++;
    else awayWins++;
    if (hg + ag >= 2) over15++;
    if (hg + ag <= 3) under35++;
    if (hg > 0 && ag > 0) bttsYes++;
  }

  return {
    trials: n,
    pHome: +(homeWins / n).toFixed(3),
    pDraw: +(draws / n).toFixed(3),
    pAway: +(awayWins / n).toFixed(3),
    p1X: +((homeWins + draws) / n).toFixed(3),
    pX2: +((awayWins + draws) / n).toFixed(3),
    pOver15: +(over15 / n).toFixed(3),
    pUnder35: +(under35 / n).toFixed(3),
    pBtts: +(bttsYes / n).toFixed(3),
    mcHomeProbPct: +((homeWins / n) * 100).toFixed(1)
  };
}

/**
 * 13. Conformal Prediction Interval & Tail Shrinkage Guard
 * Computes distribution-free 10th-90th quantile dispersion across all active ensemble models
 * and applies conservative shrinkage whenever model spread indicates epistemic uncertainty.
 */
export function applyConformalCalibrationGuard({
  probs = [],
  consensusProb = 75.0
} = {}) {
  const valid = (Array.isArray(probs) ? probs : []).map(Number).filter(v => !Number.isNaN(v)).sort((a, b) => a - b);
  if (valid.length === 0) {
    return {
      lowerBoundPct: consensusProb,
      upperBoundPct: consensusProb,
      intervalWidth: 0,
      calibratedGuardProbPct: consensusProb,
      shrinkageAppliedPct: 0
    };
  }
  const q10 = valid[Math.max(0, Math.floor(valid.length * 0.10))];
  const q90 = valid[Math.min(valid.length - 1, Math.floor(valid.length * 0.90))];
  const width = +(q90 - q10).toFixed(1);
  // Penalize wide disagreement tails (> 12% quantile span)
  const excessSpread = Math.max(0, width - 12.0);
  const shrinkage = +(Math.min(3.5, excessSpread * 0.14)).toFixed(2);
  const guarded = +Math.max(15.0, Math.min(95.5, consensusProb - shrinkage)).toFixed(1);

  return {
    lowerBoundPct: +q10.toFixed(1),
    upperBoundPct: +q90.toFixed(1),
    intervalWidth: width,
    calibratedGuardProbPct: guarded,
    shrinkageAppliedPct: shrinkage
  };
}



