import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { DEFAULT_CORRIDORS, INITIAL_JOURNEY_SEEDS } from './data';
import {
  estimateDelayMinutes,
  hydrateJourney,
  severityFromVisibility,
} from './engine';
import type {
  AlertRecord,
  AppStateResponse,
  Corridor,
  Journey,
  TelemetryEvent,
} from './types';

interface LocalDb {
  corridors: Corridor[];
  journeys: Journey[];
  alerts: AlertRecord[];
  telemetry: TelemetryEvent[];
}

const DATA_DIR = path.join(process.cwd(), 'data');
const DATA_FILE = path.join(DATA_DIR, 'local-state.json');

export function getAwsApiUrl(): string | undefined {
  const url = process.env.AWS_API_URL?.trim();
  return url ? url.replace(/\/+$/, '') : undefined;
}

function makeTelemetry(
  service: TelemetryEvent['service'],
  action: string,
  detail: string,
  latencyMs: number,
  status: 'ok' | 'alert' = 'ok',
): TelemetryEvent {
  return {
    id: `tel_${randomUUID().slice(0, 8)}`,
    service,
    action,
    detail,
    latencyMs,
    status,
    timestamp: new Date().toISOString(),
  };
}

function createSeedDb(): LocalDb {
  const now = new Date().toISOString();
  const corridors = DEFAULT_CORRIDORS.map((c) => ({ ...c, updatedAt: now }));
  const corridorMap = new Map(corridors.map((c) => [c.corridorId, c]));
  const journeys = INITIAL_JOURNEY_SEEDS.map((seed) =>
    hydrateJourney({ ...seed, createdAt: now, updatedAt: now }, corridorMap.get(seed.corridorId)),
  );

  const alerts: AlertRecord[] = journeys
    .filter((j) => j.risk.status !== 'safe')
    .map((j) => ({
      alertId: `alt_${randomUUID().slice(0, 8)}`,
      journeyId: j.journeyId,
      passengerName: j.passengerName,
      junctionCode: j.junctionCode,
      severity: j.risk.status === 'missed' ? 'critical' : 'warning',
      status: j.risk.status,
      missProbabilityPct: j.risk.missProbabilityPct,
      expectedDelayMin: j.risk.expectedDelayMin,
      message:
        j.risk.status === 'missed'
          ? `[Fog Mode CRITICAL] Likely missed connection at ${j.junctionCode} (${j.risk.missProbabilityPct}%)`
          : `[Fog Mode WARNING] Tight connection at ${j.junctionCode} (${j.risk.missProbabilityPct}%)`,
      triggerSource: 'EventBridge rate(5 minutes)',
      snsMessageId: `sns-sim-${randomUUID().slice(0, 10)}`,
      createdAt: now,
    }));

  const telemetry: TelemetryEvent[] = [
    makeTelemetry('EventBridge', 'fog-check.schedule', 'Triggered rate(5 minutes) corridor risk poll', 12),
    makeTelemetry('DynamoDB', 'Scan Corridors + Journeys', `Loaded ${corridors.length} corridors & ${journeys.length} active journeys`, 28),
    makeTelemetry('Lambda', 'evaluateJourneyRisk', `Evaluated ${journeys.length} two-leg connections`, 41),
    makeTelemetry('SNS', 'Publish FogAlertsTopic', `Dispatched ${alerts.length} proactive fog alerts`, 34, alerts.length > 0 ? 'alert' : 'ok'),
  ];

  return { corridors, journeys, alerts, telemetry };
}

async function readLocalDb(): Promise<LocalDb> {
  try {
    const raw = await readFile(DATA_FILE, 'utf-8');
    return JSON.parse(raw) as LocalDb;
  } catch {
    const seed = createSeedDb();
    await writeLocalDb(seed);
    return seed;
  }
}

async function writeLocalDb(db: LocalDb): Promise<void> {
  await mkdir(DATA_DIR, { recursive: true });
  await writeFile(DATA_FILE, JSON.stringify(db, null, 2), 'utf-8');
}

function pushTelemetry(db: LocalDb, event: TelemetryEvent) {
  db.telemetry = [event, ...db.telemetry].slice(0, 18);
}

export async function getAppState(): Promise<AppStateResponse> {
  const awsUrl = getAwsApiUrl();
  if (awsUrl) {
    try {
      const started = Date.now();
      const res = await fetch(`${awsUrl}/state`, { cache: 'no-store' });
      if (res.ok) {
        const remote = await res.json();
        const corridors: Corridor[] = remote.corridors || DEFAULT_CORRIDORS;
        const cMap = new Map(corridors.map((c) => [c.corridorId, c]));
        const journeys: Journey[] = (remote.journeys || []).map((j: Journey) =>
          hydrateJourney(j, cMap.get(j.corridorId)),
        );
        return {
          mode: 'aws-live',
          region: remote.region || 'ap-south-1',
          awsApiUrl: awsUrl,
          corridors,
          journeys,
          alerts: remote.alerts || [],
          telemetry: [
            makeTelemetry(
              'API Gateway',
              'GET /state (Live AWS)',
              `Synced ${journeys.length} journeys from DynamoDB (${remote.region || 'ap-south-1'})`,
              Date.now() - started,
            ),
          ],
        };
      }
    } catch (err) {
      console.error('Falling back to local state (AWS API unreachable):', err);
    }
  }

  const db = await readLocalDb();
  return {
    mode: 'local-sim',
    region: 'ap-south-1 (local SAM parity)',
    corridors: db.corridors,
    journeys: db.journeys,
    alerts: db.alerts,
    telemetry: db.telemetry,
  };
}

export async function updateCorridorFog(
  corridorId: string,
  visibilityMeters: number,
): Promise<AppStateResponse> {
  const clamped = Math.max(25, Math.min(2000, Math.round(visibilityMeters)));
  const awsUrl = getAwsApiUrl();
  if (awsUrl) {
    await fetch(`${awsUrl}/corridors/${encodeURIComponent(corridorId)}/fog`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ visibilityMeters: clamped }),
    });
    return getAppState();
  }

  const db = await readLocalDb();
  const started = Date.now();
  const target = db.corridors.find((c) => c.corridorId === corridorId);
  if (!target) throw new Error('Corridor not found');

  target.visibilityMeters = clamped;
  target.fogSeverity = severityFromVisibility(clamped);
  target.baseDelayMin = estimateDelayMinutes(clamped, 440);
  target.updatedAt = new Date().toISOString();

  let newAlerts = 0;
  const cMap = new Map(db.corridors.map((c) => [c.corridorId, c]));
  db.journeys = db.journeys.map((j) => {
    const prevStatus = j.risk.status;
    const updated = hydrateJourney(
      { ...j, updatedAt: new Date().toISOString() },
      cMap.get(j.corridorId),
    );
    if (updated.risk.status !== 'safe' && updated.risk.status !== prevStatus) {
      newAlerts += 1;
      db.alerts.unshift({
        alertId: `alt_${randomUUID().slice(0, 8)}`,
        journeyId: updated.journeyId,
        passengerName: updated.passengerName,
        junctionCode: updated.junctionCode,
        severity: updated.risk.status === 'missed' ? 'critical' : 'warning',
        status: updated.risk.status,
        missProbabilityPct: updated.risk.missProbabilityPct,
        expectedDelayMin: updated.risk.expectedDelayMin,
        message:
          updated.risk.status === 'missed'
            ? `[Fog Mode CRITICAL] Missed connection risk at ${updated.junctionCode} (${updated.risk.missProbabilityPct}%)`
            : `[Fog Mode WARNING] Connection at risk at ${updated.junctionCode} (${updated.risk.missProbabilityPct}%)`,
        triggerSource: `Fog Spike -> ${target.shortName} (${clamped}m)`,
        snsMessageId: `sns-sim-${randomUUID().slice(0, 10)}`,
        createdAt: new Date().toISOString(),
      });
    }
    return updated;
  });

  db.alerts = db.alerts.slice(0, 30);
  pushTelemetry(
    db,
    makeTelemetry(
      'Lambda',
      'POST /corridors/:id/fog',
      `Updated ${target.shortName} to ${clamped}m (${target.fogSeverity})`,
      Math.max(18, Date.now() - started),
    ),
  );
  if (newAlerts > 0) {
    pushTelemetry(
      db,
      makeTelemetry(
        'SNS',
        'Publish FogAlertsTopic',
        `Emitted ${newAlerts} threshold-crossing alert(s) to subscribers`,
        29,
        'alert',
      ),
    );
  }

  await writeLocalDb(db);
  return getAppState();
}

export async function createJourney(
  payload: Omit<Journey, 'journeyId' | 'risk' | 'fallbacks' | 'createdAt' | 'updatedAt'>,
): Promise<AppStateResponse> {
  const awsUrl = getAwsApiUrl();
  if (awsUrl) {
    await fetch(`${awsUrl}/journeys`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(payload),
    });
    return getAppState();
  }

  const db = await readLocalDb();
  const now = new Date().toISOString();
  const corridor = db.corridors.find((c) => c.corridorId === payload.corridorId) || db.corridors[0];
  const journey = hydrateJourney(
    {
      ...payload,
      journeyId: `jrn_${randomUUID().slice(0, 8)}`,
      createdAt: now,
      updatedAt: now,
    },
    corridor,
  );

  db.journeys.unshift(journey);
  pushTelemetry(
    db,
    makeTelemetry(
      'DynamoDB',
      'PutItem FogModeJourneys',
      `Tracked ${journey.passengerName}: ${journey.leg1.fromCode} → ${journey.junctionCode} → ${journey.leg2.toCode}`,
      22,
    ),
  );

  if (journey.risk.status !== 'safe') {
    db.alerts.unshift({
      alertId: `alt_${randomUUID().slice(0, 8)}`,
      journeyId: journey.journeyId,
      passengerName: journey.passengerName,
      junctionCode: journey.junctionCode,
      severity: journey.risk.status === 'missed' ? 'critical' : 'warning',
      status: journey.risk.status,
      missProbabilityPct: journey.risk.missProbabilityPct,
      expectedDelayMin: journey.risk.expectedDelayMin,
      message: `[Fog Mode ${journey.risk.status === 'missed' ? 'CRITICAL' : 'WARNING'}] Tracked trip at ${journey.junctionCode} (${journey.risk.missProbabilityPct}% risk)`,
      triggerSource: 'API Create Journey',
      snsMessageId: `sns-sim-${randomUUID().slice(0, 10)}`,
      createdAt: now,
    });
    pushTelemetry(
      db,
      makeTelemetry('SNS', 'Publish FogAlertsTopic', `Immediate alert sent for ${journey.passengerName}`, 27, 'alert'),
    );
  }

  await writeLocalDb(db);
  return getAppState();
}

export async function removeJourney(journeyId: string): Promise<AppStateResponse> {
  const awsUrl = getAwsApiUrl();
  if (awsUrl) {
    await fetch(`${awsUrl}/journeys/${encodeURIComponent(journeyId)}`, {
      method: 'DELETE',
    });
    return getAppState();
  }

  const db = await readLocalDb();
  db.journeys = db.journeys.filter((j) => j.journeyId !== journeyId);
  pushTelemetry(
    db,
    makeTelemetry('DynamoDB', 'DeleteItem FogModeJourneys', `Removed journey ${journeyId}`, 19),
  );
  await writeLocalDb(db);
  return getAppState();
}

export async function runManualEvaluation(): Promise<AppStateResponse> {
  const awsUrl = getAwsApiUrl();
  if (awsUrl) {
    await fetch(`${awsUrl}/evaluate`, { method: 'POST' });
    return getAppState();
  }

  const db = await readLocalDb();
  const cMap = new Map(db.corridors.map((c) => [c.corridorId, c]));
  const now = new Date().toISOString();
  db.journeys = db.journeys.map((j) =>
    hydrateJourney({ ...j, updatedAt: now }, cMap.get(j.corridorId)),
  );
  const flagged = db.journeys.filter((j) => j.risk.status !== 'safe');
  if (flagged.length > 0) {
    const top = [...flagged].sort((a, b) => b.risk.missProbabilityPct - a.risk.missProbabilityPct)[0];
    db.alerts.unshift({
      alertId: `alt_${randomUUID().slice(0, 8)}`,
      journeyId: top.journeyId,
      passengerName: top.passengerName,
      junctionCode: top.junctionCode,
      severity: top.risk.status === 'missed' ? 'critical' : 'warning',
      status: top.risk.status,
      missProbabilityPct: top.risk.missProbabilityPct,
      expectedDelayMin: top.risk.expectedDelayMin,
      message: `[Fog Mode CHECK] Highest risk: ${top.passengerName} at ${top.junctionCode} (${top.risk.missProbabilityPct}%)`,
      triggerSource: 'Manual EventBridge -> Lambda Test',
      snsMessageId: `sns-sim-${randomUUID().slice(0, 10)}`,
      createdAt: now,
    });
  }

  pushTelemetry(
    db,
    makeTelemetry('EventBridge', 'Manual fog-check trigger', `Re-evaluated ${db.journeys.length} tracked trips`, 16),
  );
  pushTelemetry(
    db,
    makeTelemetry('SNS', 'Publish FogAlertsTopic', `Verified ${flagged.length} at-risk/missed trip alerts`, 31, flagged.length > 0 ? 'alert' : 'ok'),
  );
  await writeLocalDb(db);
  return getAppState();
}

export async function resetDemoState(): Promise<AppStateResponse> {
  const seed = createSeedDb();
  await writeLocalDb(seed);
  return getAppState();
}
