// Fog Mode AWS Lambda — Core Risk Evaluation Engine (Node.js 20 ESM)
// Zero external dependencies; matches src/lib/engine.ts for parity.

export const DEFAULT_CORRIDORS = [
  {
    corridorId: 'delhi-kanpur-pryj',
    name: 'Delhi – Kanpur – Prayagraj (NCR Trunk)',
    visibilityMeters: 180,
    fogSeverity: 'dense',
    baseDelayMin: 115,
    windKmph: 6,
    tempC: 7,
    updatedAt: new Date().toISOString(),
  },
  {
    corridorId: 'pryj-ddu-howrah',
    name: 'Prayagraj – DDU – Patna – Howrah',
    visibilityMeters: 310,
    fogSeverity: 'moderate',
    baseDelayMin: 68,
    windKmph: 9,
    tempC: 9,
    updatedAt: new Date().toISOString(),
  },
  {
    corridorId: 'delhi-lucknow-varanasi',
    name: 'Delhi – Moradabad – Lucknow – Varanasi',
    visibilityMeters: 120,
    fogSeverity: 'extreme',
    baseDelayMin: 158,
    windKmph: 4,
    tempC: 6,
    updatedAt: new Date().toISOString(),
  },
  {
    corridorId: 'delhi-agra-jhansi',
    name: 'Delhi – Agra Cantt – Gwalior – Jhansi',
    visibilityMeters: 620,
    fogSeverity: 'light',
    baseDelayMin: 24,
    windKmph: 13,
    tempC: 11,
    updatedAt: new Date().toISOString(),
  },
  {
    corridorId: 'delhi-jaipur-ahmedabad',
    name: 'Delhi – Gurugram – Jaipur – Ahmedabad',
    visibilityMeters: 1200,
    fogSeverity: 'clear',
    baseDelayMin: 5,
    windKmph: 15,
    tempC: 14,
    updatedAt: new Date().toISOString(),
  },
];

export function severityFromVisibility(visibilityMeters) {
  if (visibilityMeters <= 120) return 'extreme';
  if (visibilityMeters <= 250) return 'dense';
  if (visibilityMeters <= 500) return 'moderate';
  if (visibilityMeters <= 900) return 'light';
  return 'clear';
}

export function estimateDelayMinutes(visibilityMeters, legDistanceKm = 440) {
  const distanceFactor = Math.max(0.55, Math.min(1.6, legDistanceKm / 440));
  if (visibilityMeters >= 1000) return Math.round(4 * distanceFactor);
  if (visibilityMeters >= 600) return Math.round((12 + ((1000 - visibilityMeters) / 400) * 20) * distanceFactor);
  if (visibilityMeters >= 300) return Math.round((32 + ((600 - visibilityMeters) / 300) * 42) * distanceFactor);
  if (visibilityMeters >= 120) return Math.round((74 + ((300 - visibilityMeters) / 180) * 72) * distanceFactor);
  return Math.round((146 + ((120 - Math.max(20, visibilityMeters)) / 100) * 95) * distanceFactor);
}

// Normal CDF approximation (Abramowitz & Stegun)
function normalCdf(z) {
  const t = 1 / (1 + 0.2316419 * Math.abs(z));
  const d = 0.3989423 * Math.exp((-z * z) / 2);
  const p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))));
  return z > 0 ? 1 - p : p;
}

export function evaluateJourneyRisk(journey, corridor) {
  const visibility = corridor ? corridor.visibilityMeters : 500;
  const expectedDelayMin = estimateDelayMinutes(visibility, journey.leg1?.distanceKm || 440) + (journey.manualExtraDelayMin || 0);
  const scheduledBufferMin = journey.bufferMin ?? 60;
  const transferPenaltyMin = journey.platformChangeMin ?? 15;
  const effectiveSlackMin = scheduledBufferMin - transferPenaltyMin - expectedDelayMin;

  // Delay variance grows as fog deepens
  const sigmaMin = Math.max(12, Math.round(expectedDelayMin * 0.28 + 10));
  const z = effectiveSlackMin / sigmaMin;
  const missProb = Math.round(Math.max(1, Math.min(99, (1 - normalCdf(z)) * 100)));

  let status = 'safe';
  if (missProb >= 70 || effectiveSlackMin < 0) status = 'missed';
  else if (missProb >= 35 || effectiveSlackMin <= 25) status = 'at_risk';

  return {
    visibilityMeters: visibility,
    fogSeverity: severityFromVisibility(visibility),
    expectedDelayMin,
    transferPenaltyMin,
    effectiveSlackMin,
    missProbabilityPct: missProb,
    status,
    evaluatedAt: new Date().toISOString(),
  };
}
