import { FALLBACK_CATALOG } from './data.ts';
import type {
  ConnectionStatus,
  Corridor,
  FallbackTrain,
  FogSeverity,
  Journey,
  RiskAssessment,
} from './types';

export function severityFromVisibility(visibilityMeters: number): FogSeverity {
  if (visibilityMeters <= 120) return 'extreme';
  if (visibilityMeters <= 250) return 'dense';
  if (visibilityMeters <= 500) return 'moderate';
  if (visibilityMeters <= 900) return 'light';
  return 'clear';
}

export function estimateDelayMinutes(visibilityMeters: number, legDistanceKm = 440): number {
  const distanceFactor = Math.max(0.55, Math.min(1.6, legDistanceKm / 440));
  if (visibilityMeters >= 1000) return Math.round(4 * distanceFactor);
  if (visibilityMeters >= 600) {
    return Math.round((12 + ((1000 - visibilityMeters) / 400) * 20) * distanceFactor);
  }
  if (visibilityMeters >= 300) {
    return Math.round((32 + ((600 - visibilityMeters) / 300) * 42) * distanceFactor);
  }
  if (visibilityMeters >= 120) {
    return Math.round((74 + ((300 - visibilityMeters) / 180) * 72) * distanceFactor);
  }
  return Math.round((146 + ((120 - Math.max(20, visibilityMeters)) / 100) * 95) * distanceFactor);
}

// Normal CDF approximation (Abramowitz & Stegun 26.2.17)
export function normalCdf(z: number): number {
  const t = 1 / (1 + 0.2316419 * Math.abs(z));
  const d = 0.3989423 * Math.exp((-z * z) / 2);
  const p =
    d *
    t *
    (0.3193815 +
      t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))));
  return z > 0 ? 1 - p : p;
}

export function parseTimeToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map((n) => parseInt(n, 10) || 0);
  return h * 60 + m;
}

export function formatMinutesAsTime(totalMin: number): string {
  const wrapped = ((totalMin % 1440) + 1440) % 1440;
  const h = Math.floor(wrapped / 60);
  const m = Math.round(wrapped % 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function evaluateJourneyRisk(
  journey: Pick<
    Journey,
    'bufferMin' | 'platformChangeMin' | 'manualExtraDelayMin' | 'leg1'
  >,
  corridor: Pick<Corridor, 'visibilityMeters'> | undefined,
): RiskAssessment {
  const visibilityMeters = corridor ? corridor.visibilityMeters : 500;
  const expectedDelayMin =
    estimateDelayMinutes(visibilityMeters, journey.leg1.distanceKm) +
    (journey.manualExtraDelayMin || 0);

  const sigmaMin = Math.max(12, Math.round(expectedDelayMin * 0.28 + 10));
  const lowDelay = Math.max(0, Math.round(expectedDelayMin - sigmaMin * 0.85));
  const highDelay = Math.round(expectedDelayMin + sigmaMin * 1.15);

  const transferPenaltyMin = journey.platformChangeMin ?? 15;
  const effectiveSlackMin = journey.bufferMin - transferPenaltyMin - expectedDelayMin;

  const z = effectiveSlackMin / sigmaMin;
  const missProbabilityPct = Math.round(
    Math.max(1, Math.min(99, (1 - normalCdf(z)) * 100)),
  );

  let status: ConnectionStatus = 'safe';
  if (missProbabilityPct >= 70 || effectiveSlackMin < 0) status = 'missed';
  else if (missProbabilityPct >= 35 || effectiveSlackMin <= 25) status = 'at_risk';

  const confidenceLabel =
    visibilityMeters <= 200
      ? 'High fog volatility (±' + sigmaMin + 'm)'
      : visibilityMeters <= 550
        ? 'Moderate telemetry confidence (±' + sigmaMin + 'm)'
        : 'Stable corridor (±' + sigmaMin + 'm)';

  return {
    visibilityMeters,
    fogSeverity: severityFromVisibility(visibilityMeters),
    expectedDelayMin,
    delayRangeMin: [lowDelay, highDelay],
    transferPenaltyMin,
    effectiveSlackMin,
    missProbabilityPct,
    status,
    confidenceLabel,
    evaluatedAt: new Date().toISOString(),
  };
}

export function recommendFallbacks(
  journey: Pick<Journey, 'junctionCode' | 'platformChangeMin' | 'leg1' | 'leg2'>,
  risk: RiskAssessment,
): FallbackTrain[] {
  const adjustedArrMin =
    parseTimeToMinutes(journey.leg1.scheduledArr) + risk.expectedDelayMin;
  const minReadyMin = adjustedArrMin + (journey.platformChangeMin ?? 15);
  const origLeg2Arr = parseTimeToMinutes(journey.leg2.scheduledArr);

  const matches = FALLBACK_CATALOG.filter(
    (svc) =>
      svc.junctionCode === journey.junctionCode &&
      svc.trainNo !== journey.leg2.trainNo &&
      (svc.toCode === journey.leg2.toCode || true),
  );

  const scored = matches.map((svc) => {
    const depMin = parseTimeToMinutes(svc.depTime);
    let waitAfterReady = depMin - minReadyMin;
    while (waitAfterReady < -60) waitAfterReady += 1440;
    const isExactDest = svc.toCode === journey.leg2.toCode;
    const depAfterOrig = parseTimeToMinutes(svc.arrTime) - origLeg2Arr;
    const normalizedExtraDelay = depAfterOrig < -240 ? depAfterOrig + 1440 : depAfterOrig;
    const bufferAfterAdjustedArrMin = Math.round(waitAfterReady + (journey.platformChangeMin ?? 15));

    const score =
      (isExactDest ? 0 : 120) +
      (bufferAfterAdjustedArrMin >= 20 && bufferAfterAdjustedArrMin <= 240 ? 0 : 180) +
      Math.max(0, bufferAfterAdjustedArrMin) +
      (svc.seatOutlook === 'High' ? -35 : svc.seatOutlook === 'Limited' ? 10 : 25);

    return {
      trainNo: svc.trainNo,
      trainName: svc.trainName,
      depTime: svc.depTime,
      arrTime: svc.arrTime,
      junctionCode: svc.junctionCode,
      toCode: svc.toCode,
      bufferAfterAdjustedArrMin,
      extraArrivalDelayMin: Math.max(0, Math.round(normalizedExtraDelay)),
      comfortTag: isExactDest ? svc.comfortTag : `To ${svc.toCode} · ${svc.comfortTag}`,
      seatOutlook: svc.seatOutlook,
      recommended: false,
      _score: score,
    };
  });

  scored.sort((a, b) => a._score - b._score);
  return scored.slice(0, 3).map(({ _score: _ignore, ...item }, idx) => ({
    ...item,
    recommended: idx === 0,
  }));
}

export function hydrateJourney(
  seed: Omit<Journey, 'risk' | 'fallbacks'>,
  corridor: Corridor | undefined,
): Journey {
  const risk = evaluateJourneyRisk(seed, corridor);
  const fallbacks = recommendFallbacks(seed, risk);
  return {
    ...seed,
    risk,
    fallbacks,
  };
}
