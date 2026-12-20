import assert from 'node:assert/strict';
import test from 'node:test';
import {
  estimateDelayMinutes,
  evaluateJourneyRisk,
  recommendFallbacks,
  severityFromVisibility,
} from '../engine.ts';

test('severityFromVisibility maps Indian fog thresholds accurately', () => {
  assert.equal(severityFromVisibility(80), 'extreme');
  assert.equal(severityFromVisibility(180), 'dense');
  assert.equal(severityFromVisibility(400), 'moderate');
  assert.equal(severityFromVisibility(750), 'light');
  assert.equal(severityFromVisibility(1200), 'clear');
});

test('delay rises monotonically as fog visibility drops', () => {
  const clear = estimateDelayMinutes(1200, 500);
  const light = estimateDelayMinutes(700, 500);
  const mod = estimateDelayMinutes(400, 500);
  const dense = estimateDelayMinutes(180, 500);
  const extreme = estimateDelayMinutes(60, 500);

  assert.ok(clear < light);
  assert.ok(light < mod);
  assert.ok(mod < dense);
  assert.ok(dense < extreme);
});

test('evaluateJourneyRisk flips safe -> at_risk -> missed as fog worsens', () => {
  const baseJourney = {
    bufferMin: 80,
    platformChangeMin: 15,
    manualExtraDelayMin: 0,
    leg1: {
      trainNo: '12418',
      trainName: 'Prayagraj Express',
      fromCode: 'NDLS',
      fromName: 'New Delhi',
      toCode: 'PRYJ',
      toName: 'Prayagraj Jn',
      scheduledDep: '22:10',
      scheduledArr: '07:00',
      distanceKm: 500,
      platform: 'PF 14',
    },
  };

  const clearRisk = evaluateJourneyRisk(baseJourney, { visibilityMeters: 1200 });
  const modRisk = evaluateJourneyRisk(baseJourney, { visibilityMeters: 360 });
  const extremeRisk = evaluateJourneyRisk(baseJourney, { visibilityMeters: 90 });

  assert.equal(clearRisk.status, 'safe');
  assert.ok(clearRisk.missProbabilityPct < 15);
  assert.ok(modRisk.missProbabilityPct > clearRisk.missProbabilityPct);
  assert.equal(extremeRisk.status, 'missed');
  assert.ok(extremeRisk.missProbabilityPct >= 75);
});

test('recommendFallbacks ranks top 3 services and marks best as recommended', () => {
  const risk = {
    visibilityMeters: 150,
    fogSeverity: 'dense' as const,
    expectedDelayMin: 120,
    delayRangeMin: [90, 160] as [number, number],
    transferPenaltyMin: 15,
    effectiveSlackMin: -60,
    missProbabilityPct: 92,
    status: 'missed' as const,
    confidenceLabel: 'High fog volatility',
    evaluatedAt: new Date().toISOString(),
  };

  const recs = recommendFallbacks(
    {
      junctionCode: 'PRYJ',
      platformChangeMin: 15,
      leg1: {
        trainNo: '12418',
        trainName: 'Prayagraj Express',
        fromCode: 'NDLS',
        fromName: 'New Delhi',
        toCode: 'PRYJ',
        toName: 'Prayagraj Jn',
        scheduledDep: '22:10',
        scheduledArr: '07:00',
        distanceKm: 634,
        platform: 'PF 14',
      },
      leg2: {
        trainNo: '12394',
        trainName: 'Sampoorna Kranti SF',
        fromCode: 'PRYJ',
        fromName: 'Prayagraj Jn',
        toCode: 'PNBE',
        toName: 'Patna Jn',
        scheduledDep: '08:15',
        scheduledArr: '13:05',
        distanceKm: 367,
        platform: 'PF 3',
      },
    },
    risk,
  );

  assert.equal(recs.length, 3);
  assert.equal(recs[0].recommended, true);
  assert.equal(recs[1].recommended, false);
});
