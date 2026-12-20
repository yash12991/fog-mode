export type FogSeverity = 'clear' | 'light' | 'moderate' | 'dense' | 'extreme';
export type ConnectionStatus = 'safe' | 'at_risk' | 'missed';

export interface Corridor {
  corridorId: string;
  name: string;
  shortName: string;
  visibilityMeters: number;
  fogSeverity: FogSeverity;
  baseDelayMin: number;
  windKmph: number;
  tempC: number;
  updatedAt: string;
}

export interface TrainLeg {
  trainNo: string;
  trainName: string;
  fromCode: string;
  fromName: string;
  toCode: string;
  toName: string;
  scheduledDep: string; // HH:MM IST
  scheduledArr: string; // HH:MM IST
  distanceKm: number;
  platform: string;
}

export interface RiskAssessment {
  visibilityMeters: number;
  fogSeverity: FogSeverity;
  expectedDelayMin: number;
  delayRangeMin: [number, number];
  transferPenaltyMin: number;
  effectiveSlackMin: number;
  missProbabilityPct: number;
  status: ConnectionStatus;
  confidenceLabel: string;
  evaluatedAt: string;
}

export interface FallbackTrain {
  trainNo: string;
  trainName: string;
  depTime: string;
  arrTime: string;
  junctionCode: string;
  toCode: string;
  bufferAfterAdjustedArrMin: number;
  extraArrivalDelayMin: number;
  comfortTag: string;
  seatOutlook: 'High' | 'Limited' | 'RAC Likely';
  recommended: boolean;
}

export interface Journey {
  journeyId: string;
  passengerName: string;
  pnrHint: string;
  corridorId: string;
  junctionCode: string;
  junctionName: string;
  bufferMin: number;
  platformChangeMin: number;
  manualExtraDelayMin: number;
  leg1: TrainLeg;
  leg2: TrainLeg;
  risk: RiskAssessment;
  fallbacks: FallbackTrain[];
  createdAt: string;
  updatedAt: string;
}

export interface AlertRecord {
  alertId: string;
  journeyId: string;
  passengerName: string;
  junctionCode: string;
  severity: 'warning' | 'critical';
  status: ConnectionStatus;
  missProbabilityPct: number;
  expectedDelayMin: number;
  message: string;
  triggerSource: string;
  snsMessageId: string;
  createdAt: string;
}

export interface TelemetryEvent {
  id: string;
  service: 'EventBridge' | 'Lambda' | 'DynamoDB' | 'SNS' | 'API Gateway';
  action: string;
  detail: string;
  latencyMs: number;
  status: 'ok' | 'alert';
  timestamp: string;
}

export interface AppStateResponse {
  mode: 'aws-live' | 'local-sim';
  region: string;
  awsApiUrl?: string;
  corridors: Corridor[];
  journeys: Journey[];
  alerts: AlertRecord[];
  telemetry: TelemetryEvent[];
}
