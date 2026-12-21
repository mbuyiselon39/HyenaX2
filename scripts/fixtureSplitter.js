/**
 * Splits full fixtures.json into:
 *   1. summary: lean payload for initial mobile startup (Top 20, Fixtures, Beast Board, Bankroll, Performance, Discovery, Validation)
 *   2. detailsById: full drawer-only heavy fields keyed by match.id, fetched lazily when MatchDrawer opens
 * Keeps data/fixtures.json untouched for fullSiteAudit.js and backwards compatibility.
 */
export function splitFixturesData(parsed) {
  const matches = Array.isArray(parsed?.matches) ? parsed.matches : [];
  const detailsById = {};

  const summaryMatches = matches.map((m) => {
    const id = m.id;
    const fullDetail = {};

    // Store heavy drawer-only fields in detailsById
    const heavyKeys = [
      'h2h',
      'engineVerifier',
      'playerGranular',
      'tacticalFeeds',
      'refereeReport',
      'disciplinaryProfile',
      'playerPropAnalytics',
      'adapterEnrichment'
    ];
    for (const k of heavyKeys) {
      if (m[k] !== undefined) fullDetail[k] = m[k];
    }

    // Build lean summary copy
    const s = { ...m };
    for (const k of heavyKeys) {
      delete s[k];
    }

    // Strip heavy sub-objects while keeping exact fields read by list views
    if (m.situationalFactors) {
      fullDetail.situationalFactors = m.situationalFactors;
      const leanSit = {};
      if (m.situationalFactors.weatherConditions) {
        leanSit.weatherConditions = m.situationalFactors.weatherConditions;
      }
      s.situationalFactors = Object.keys(leanSit).length ? leanSit : undefined;
      if (!s.situationalFactors) delete s.situationalFactors;
    }

    if (m.timeSegmentProfile) {
      fullDetail.timeSegmentProfile = m.timeSegmentProfile;
      const leanTs = {};
      if (m.timeSegmentProfile.first10MinModel?.drawProbPct !== undefined) {
        leanTs.first10MinModel = { drawProbPct: m.timeSegmentProfile.first10MinModel.drawProbPct };
      }
      if (m.timeSegmentProfile.first15MinModel?.drawProbPct !== undefined) {
        leanTs.first15MinModel = { drawProbPct: m.timeSegmentProfile.first15MinModel.drawProbPct };
      }
      if (Object.keys(leanTs).length) s.timeSegmentProfile = leanTs;
      else delete s.timeSegmentProfile;
    }

    if (m.shootingMetricsProfile) {
      fullDetail.shootingMetricsProfile = m.shootingMetricsProfile;
      if (m.shootingMetricsProfile.matchTotalShotsExp !== undefined) {
        s.shootingMetricsProfile = { matchTotalShotsExp: m.shootingMetricsProfile.matchTotalShotsExp };
      } else {
        delete s.shootingMetricsProfile;
      }
    }

    if (m.cornerVolatilityProfile) {
      fullDetail.cornerVolatilityProfile = m.cornerVolatilityProfile;
      const tcp = m.cornerVolatilityProfile.teamCornerProjections;
      s.cornerVolatilityProfile = {
        cornersSupported: m.cornerVolatilityProfile.cornersSupported,
        ...(tcp ? {
          teamCornerProjections: {
            homeExp: tcp.homeExp,
            awayExp: tcp.awayExp,
            firstHalfExp: tcp.firstHalfExp,
            totalExp: tcp.totalExp
          }
        } : {})
      };
    }

    if (m.beastMeta) {
      fullDetail.beastMeta = m.beastMeta;
      const leanBm = { ...m.beastMeta };
      delete leanBm.bayesianDynamicUpdate;
      delete leanBm.layer18;
      if (leanBm.ensemble) {
        const leanEns = { ...leanBm.ensemble };
        delete leanEns.breakdown;
        leanBm.ensemble = leanEns;
      }
      s.beastMeta = leanBm;
    }

    if (m.marketPsychology) {
      fullDetail.marketPsychology = m.marketPsychology;
      if (m.marketPsychology.steamMoveRadar) {
        s.marketPsychology = { steamMoveRadar: m.marketPsychology.steamMoveRadar };
      } else {
        delete s.marketPsychology;
      }
    }

    if (m.thirdPartySyndicate) {
      fullDetail.thirdPartySyndicate = m.thirdPartySyndicate;
      const leanSyn = { ...m.thirdPartySyndicate };
      delete leanSyn.predictions;
      s.thirdPartySyndicate = leanSyn;
    }

    // Keep summary ultra-lean by removing heavy nested objects already copied
    delete s.strictVetting;
    if (m.strictVetting !== undefined) fullDetail.strictVetting = m.strictVetting;
    delete s.multiLayerVerification;
    if (m.multiLayerVerification !== undefined) fullDetail.multiLayerVerification = m.multiLayerVerification;
    delete s.contextAudit;
    if (m.contextAudit !== undefined) fullDetail.contextAudit = m.contextAudit;
    delete s.tacticalProfiles;
    if (m.tacticalProfiles !== undefined) fullDetail.tacticalProfiles = m.tacticalProfiles;
    delete s.antePostProfile;
    if (m.antePostProfile !== undefined) fullDetail.antePostProfile = m.antePostProfile;
    delete s.hybridLayer;
    if (m.hybridLayer !== undefined) fullDetail.hybridLayer = m.hybridLayer;

    detailsById[id] = fullDetail;
    return s;
  });

  return {
    summary: {
      meta: {
        ...(parsed?.meta || {}),
        payload_mode: 'summary',
        full_count: matches.length
      },
      matches: summaryMatches
    },
    detailsById
  };
}
