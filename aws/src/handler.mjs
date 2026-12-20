// Fog Mode AWS Lambda Handlers
// Uses built-in AWS SDK v3 in Node.js 20 runtime: DynamoDB + SNS + EventBridge

import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import {
  DynamoDBDocumentClient,
  ScanCommand,
  PutCommand,
  UpdateCommand,
  DeleteCommand,
  GetCommand,
} from '@aws-sdk/lib-dynamodb';
import { SNSClient, PublishCommand } from '@aws-sdk/client-sns';
import { randomUUID } from 'node:crypto';
import {
  DEFAULT_CORRIDORS,
  evaluateJourneyRisk,
  severityFromVisibility,
  estimateDelayMinutes,
} from './engine.mjs';

const ddb = DynamoDBDocumentClient.from(new DynamoDBClient({}));
const sns = new SNSClient({});

const JOURNEYS_TABLE = process.env.JOURNEYS_TABLE;
const CORRIDORS_TABLE = process.env.CORRIDORS_TABLE;
const ALERTS_TABLE = process.env.ALERTS_TABLE;
const ALERTS_TOPIC_ARN = process.env.ALERTS_TOPIC_ARN;

const CORS_HEADERS = {
  'content-type': 'application/json',
  'access-control-allow-origin': '*',
  'access-control-allow-headers': 'content-type,authorization',
  'access-control-allow-methods': 'GET,POST,PATCH,DELETE,OPTIONS',
};

function respond(statusCode, body) {
  return {
    statusCode,
    headers: CORS_HEADERS,
    body: JSON.stringify(body),
  };
}

async function ensureSeededCorridors() {
  const existing = await ddb.send(new ScanCommand({ TableName: CORRIDORS_TABLE }));
  if (existing.Items && existing.Items.length > 0) return existing.Items;
  for (const c of DEFAULT_CORRIDORS) {
    await ddb.send(new PutCommand({ TableName: CORRIDORS_TABLE, Item: c }));
  }
  return DEFAULT_CORRIDORS;
}

async function dispatchAlert(journey, risk, triggerSource) {
  const alertId = `alt_${randomUUID().slice(0, 8)}`;
  const severity = risk.status === 'missed' ? 'critical' : 'warning';
  const subject =
    risk.status === 'missed'
      ? `[Fog Mode CRITICAL] Likely missed connection at ${journey.junctionCode} (${risk.missProbabilityPct}%)`
      : `[Fog Mode WARNING] Connection at risk at ${journey.junctionCode} (${risk.missProbabilityPct}%)`;

  const message =
    `Journey: ${journey.passengerName} (${journey.leg1?.trainNo} -> ${journey.leg2?.trainNo})\n` +
    `Junction: ${journey.junctionName} (${journey.junctionCode})\n` +
    `Expected Leg 1 Delay: +${risk.expectedDelayMin} min (visibility ${risk.visibilityMeters}m, ${risk.fogSeverity} fog)\n` +
    `Effective Transfer Slack: ${risk.effectiveSlackMin} min\n` +
    `Missed-Connection Probability: ${risk.missProbabilityPct}%\n` +
    `Trigger: ${triggerSource}`;

  let snsMessageId = 'skipped-no-topic';
  if (ALERTS_TOPIC_ARN) {
    const pub = await sns.send(
      new PublishCommand({
        TopicArn: ALERTS_TOPIC_ARN,
        Subject: subject.slice(0, 100),
        Message: message,
      }),
    );
    snsMessageId = pub.MessageId || 'published';
  }

  const alertRecord = {
    alertId,
    journeyId: journey.journeyId,
    passengerName: journey.passengerName,
    junctionCode: journey.junctionCode,
    severity,
    status: risk.status,
    missProbabilityPct: risk.missProbabilityPct,
    expectedDelayMin: risk.expectedDelayMin,
    message: subject,
    triggerSource,
    snsMessageId,
    createdAt: new Date().toISOString(),
  };

  await ddb.send(new PutCommand({ TableName: ALERTS_TABLE, Item: alertRecord }));
  return alertRecord;
}

async function runEvaluationPass(triggerSource) {
  const start = Date.now();
  const corridors = await ensureSeededCorridors();
  const corridorMap = new Map(corridors.map((c) => [c.corridorId, c]));
  const journeysRes = await ddb.send(new ScanCommand({ TableName: JOURNEYS_TABLE }));
  const journeys = journeysRes.Items || [];
  const emittedAlerts = [];

  for (const journey of journeys) {
    const corridor = corridorMap.get(journey.corridorId);
    const risk = evaluateJourneyRisk(journey, corridor);
    const previousStatus = journey.risk?.status || 'safe';

    await ddb.send(
      new UpdateCommand({
        TableName: JOURNEYS_TABLE,
        Key: { journeyId: journey.journeyId },
        UpdateExpression: 'SET risk = :r, updatedAt = :u',
        ExpressionAttributeValues: {
          ':r': risk,
          ':u': new Date().toISOString(),
        },
      }),
    );

    if ((risk.status === 'at_risk' || risk.status === 'missed') && risk.status !== previousStatus) {
      const alert = await dispatchAlert(journey, risk, triggerSource);
      emittedAlerts.push(alert);
    }
  }

  return {
    evaluatedCount: journeys.length,
    alertsDispatched: emittedAlerts.length,
    alerts: emittedAlerts,
    latencyMs: Date.now() - start,
    triggerSource,
    timestamp: new Date().toISOString(),
  };
}

export async function apiHandler(event) {
  const method = event.requestContext?.http?.method || 'GET';
  const rawPath = event.rawPath || '/';
  const startedAt = Date.now();

  try {
    if (method === 'OPTIONS') return respond(200, { ok: true });

    if (method === 'GET' && rawPath === '/state') {
      const corridors = await ensureSeededCorridors();
      const [journeysRes, alertsRes] = await Promise.all([
        ddb.send(new ScanCommand({ TableName: JOURNEYS_TABLE })),
        ddb.send(new ScanCommand({ TableName: ALERTS_TABLE })),
      ]);
      const alerts = (alertsRes.Items || []).sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 25);
      return respond(200, {
        mode: 'aws-live',
        region: process.env.AWS_REGION || 'ap-south-1',
        corridors,
        journeys: journeysRes.Items || [],
        alerts,
        telemetry: {
          service: 'AWS Lambda + DynamoDB + API Gateway',
          latencyMs: Date.now() - startedAt,
          timestamp: new Date().toISOString(),
        },
      });
    }

    if (method === 'GET' && rawPath === '/journeys') {
      const res = await ddb.send(new ScanCommand({ TableName: JOURNEYS_TABLE }));
      return respond(200, { journeys: res.Items || [], latencyMs: Date.now() - startedAt });
    }

    if (method === 'POST' && rawPath === '/journeys') {
      const payload = JSON.parse(event.body || '{}');
      const corridors = await ensureSeededCorridors();
      const corridor = corridors.find((c) => c.corridorId === payload.corridorId) || corridors[0];
      const journeyId = payload.journeyId || `jrn_${randomUUID().slice(0, 8)}`;
      const journey = {
        ...payload,
        journeyId,
        corridorId: corridor.corridorId,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      journey.risk = evaluateJourneyRisk(journey, corridor);

      await ddb.send(new PutCommand({ TableName: JOURNEYS_TABLE, Item: journey }));
      let alert = null;
      if (journey.risk.status !== 'safe') {
        alert = await dispatchAlert(journey, journey.risk, 'API Create Journey');
      }
      return respond(201, { journey, alert, latencyMs: Date.now() - startedAt });
    }

    if (method === 'DELETE' && rawPath.startsWith('/journeys/')) {
      const journeyId = rawPath.split('/')[2];
      await ddb.send(new DeleteCommand({ TableName: JOURNEYS_TABLE, Key: { journeyId } }));
      return respond(200, { deleted: journeyId, latencyMs: Date.now() - startedAt });
    }

    if (method === 'POST' && rawPath.startsWith('/corridors/') && rawPath.endsWith('/fog')) {
      const corridorId = rawPath.split('/')[2];
      const payload = JSON.parse(event.body || '{}');
      const visibilityMeters = Math.max(25, Math.min(2000, Number(payload.visibilityMeters ?? 200)));
      const existing = await ddb.send(new GetCommand({ TableName: CORRIDORS_TABLE, Key: { corridorId } }));
      const base = existing.Item || DEFAULT_CORRIDORS.find((c) => c.corridorId === corridorId);
      if (!base) return respond(404, { error: 'Corridor not found' });

      const updated = {
        ...base,
        visibilityMeters,
        fogSeverity: severityFromVisibility(visibilityMeters),
        baseDelayMin: estimateDelayMinutes(visibilityMeters, 440),
        updatedAt: new Date().toISOString(),
      };
      await ddb.send(new PutCommand({ TableName: CORRIDORS_TABLE, Item: updated }));
      const evaluation = await runEvaluationPass('Corridor Fog Update -> Lambda');
      return respond(200, { corridor: updated, evaluation, latencyMs: Date.now() - startedAt });
    }

    if (method === 'POST' && rawPath === '/evaluate') {
      const evaluation = await runEvaluationPass('Manual Trigger -> Lambda + SNS');
      return respond(200, evaluation);
    }

    return respond(404, { error: `Route not found: ${method} ${rawPath}` });
  } catch (err) {
    console.error('FogMode Lambda error:', err);
    return respond(500, { error: err?.message || 'Internal Server Error' });
  }
}

export async function scheduledEvaluator() {
  const result = await runEvaluationPass('EventBridge rate(5 minutes)');
  console.log('Scheduled FogMode evaluation complete:', JSON.stringify(result));
  return result;
}
