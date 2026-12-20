'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Bell,
  CloudFog,
  Database,
  Play,
  Plus,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Trash2,
  Wind,
  Zap,
} from 'lucide-react';
import type { AppStateResponse, ConnectionStatus, TrainLeg } from '@/lib/types';
import { AddJourneyModal } from './AddJourneyModal';
import { CorridorMap } from './CorridorMap';
import { RiskGauge } from './RiskGauge';

interface FogDashboardProps {
  initialState: AppStateResponse;
}

const STATUS_BADGE: Record<ConnectionStatus, string> = {
  safe: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  at_risk: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  missed: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
};

const STATUS_TEXT: Record<ConnectionStatus, string> = {
  safe: 'SAFE',
  at_risk: 'AT RISK',
  missed: 'MISSED',
};

export function FogDashboard({ initialState }: FogDashboardProps) {
  const [state, setState] = useState<AppStateResponse>(initialState);
  const [selectedCorridorId, setSelectedCorridorId] = useState(
    initialState.corridors[0]?.corridorId || 'delhi-kanpur-pryj',
  );
  const [selectedJourneyId, setSelectedJourneyId] = useState(
    initialState.journeys[0]?.journeyId || '',
  );
  const [sliderVisibility, setSliderVisibility] = useState(
    initialState.corridors[0]?.visibilityMeters || 180,
  );
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);

  const selectedCorridor =
    state.corridors.find((c) => c.corridorId === selectedCorridorId) || state.corridors[0];
  const selectedJourney =
    state.journeys.find((j) => j.journeyId === selectedJourneyId) || state.journeys[0];

  useEffect(() => {
    if (selectedCorridor) {
      setSliderVisibility(selectedCorridor.visibilityMeters);
    }
  }, [selectedCorridor]);

  const applyVisibility = useCallback(
    async (corridorId: string, visibilityMeters: number) => {
      setBusyAction('fog');
      try {
        const res = await fetch(`/api/corridors/${encodeURIComponent(corridorId)}/fog`, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ visibilityMeters }),
        });
        if (res.ok) {
          const next = (await res.json()) as AppStateResponse;
          setState(next);
        }
      } finally {
        setBusyAction(null);
      }
    },
    [],
  );

  const handleManualEvaluate = async () => {
    setBusyAction('eval');
    try {
      const res = await fetch('/api/evaluate', { method: 'POST' });
      if (res.ok) setState((await res.json()) as AppStateResponse);
    } finally {
      setBusyAction(null);
    }
  };

  const handleReset = async () => {
    setBusyAction('reset');
    try {
      const res = await fetch('/api/reset', { method: 'POST' });
      if (res.ok) {
        const next = (await res.json()) as AppStateResponse;
        setState(next);
        setSelectedCorridorId(next.corridors[0]?.corridorId || '');
        setSelectedJourneyId(next.journeys[0]?.journeyId || '');
      }
    } finally {
      setBusyAction(null);
    }
  };

  const handleCreateJourney = async (payload: {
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
  }) => {
    const res = await fetch('/api/journeys', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      const next = (await res.json()) as AppStateResponse;
      setState(next);
      if (next.journeys[0]) {
        setSelectedJourneyId(next.journeys[0].journeyId);
        setSelectedCorridorId(next.journeys[0].corridorId);
      }
    }
  };

  const handleDeleteJourney = async (journeyId: string) => {
    setBusyAction('del');
    try {
      const res = await fetch(`/api/journeys/${encodeURIComponent(journeyId)}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        const next = (await res.json()) as AppStateResponse;
        setState(next);
        if (selectedJourneyId === journeyId) {
          setSelectedJourneyId(next.journeys[0]?.journeyId || '');
        }
      }
    } finally {
      setBusyAction(null);
    }
  };

  const missedCount = state.journeys.filter((j) => j.risk.status === 'missed').length;
  const atRiskCount = state.journeys.filter((j) => j.risk.status === 'at_risk').length;
  const safeCount = state.journeys.filter((j) => j.risk.status === 'safe').length;
  const worstVisibility = Math.min(...state.corridors.map((c) => c.visibilityMeters));

  return (
    <div className="mx-auto max-w-[1400px] px-4 py-5 sm:px-6 lg:px-8">
      {/* Header */}
      <header className="glass-panel mb-5 flex flex-col gap-4 rounded-2xl px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3.5">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-sky-400/25 to-indigo-500/25 ring-1 ring-sky-400/40">
            <CloudFog className="h-6 w-6 text-sky-300" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-bold tracking-tight text-white">Fog Mode</h1>
              <span
                className={`rounded-full border px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${
                  state.mode === 'aws-live'
                    ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                    : 'border-sky-500/40 bg-sky-500/15 text-sky-300'
                }`}
              >
                {state.mode === 'aws-live'
                  ? `● AWS LIVE · ${state.region}`
                  : '● LOCAL SAM PARITY · ap-south-1'}
              </span>
            </div>
            <p className="text-xs text-slate-400">
              Indian winter-fog two-leg connection predictor · EventBridge → Lambda → DynamoDB → SNS
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleManualEvaluate}
            disabled={busyAction !== null}
            className="flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900/80 px-3.5 py-2 text-xs font-medium text-slate-200 transition hover:border-sky-500/50 hover:text-white disabled:opacity-50"
          >
            <Play className="h-3.5 w-3.5 text-sky-400" />
            {busyAction === 'eval' ? 'Running…' : 'Run EventBridge Check'}
          </button>
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="flex items-center gap-1.5 rounded-xl bg-sky-500 px-3.5 py-2 text-xs font-semibold text-slate-950 transition hover:bg-sky-400"
          >
            <Plus className="h-3.5 w-3.5" />
            Track Journey
          </button>
          <button
            type="button"
            onClick={handleReset}
            disabled={busyAction !== null}
            title="Reset demo state"
            className="rounded-xl border border-slate-700/80 bg-slate-900/60 p-2 text-slate-400 transition hover:bg-slate-800 hover:text-white"
          >
            <RotateCcw className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* KPI Strip */}
      <section className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="glass-panel rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Tracked Connections</span>
            <Activity className="h-4 w-4 text-sky-400" />
          </div>
          <p className="font-mono-tech mt-2 text-2xl font-bold text-white">
            {state.journeys.length}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">Two-leg journeys monitored</p>
        </div>

        <div className="glass-panel rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Likely Missed</span>
            <AlertTriangle className="h-4 w-4 text-rose-400" />
          </div>
          <p className="font-mono-tech mt-2 text-2xl font-bold text-rose-400">
            {missedCount}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            {atRiskCount} additional at risk
          </p>
        </div>

        <div className="glass-panel rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Safe Buffer</span>
            <ShieldCheck className="h-4 w-4 text-emerald-400" />
          </div>
          <p className="font-mono-tech mt-2 text-2xl font-bold text-emerald-400">
            {safeCount}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">Healthy transfer margin</p>
        </div>

        <div className="glass-panel rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Worst Corridor Visibility</span>
            <Wind className="h-4 w-4 text-amber-400" />
          </div>
          <p className="font-mono-tech mt-2 text-2xl font-bold text-amber-300">
            {worstVisibility}m
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            {worstVisibility <= 120 ? 'Extreme fog advisory' : worstVisibility <= 250 ? 'Dense winter fog' : 'Moderate conditions'}
          </p>
        </div>
      </section>

      {/* Main Split Workspace */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        {/* Left: Corridor Map + Live Fog Simulator */}
        <section className="space-y-5 xl:col-span-5">
          <div className="glass-panel rounded-2xl p-4">
            <div className="mb-3 flex items-center justify-between">
              <div>
                <h2 className="text-sm font-semibold text-white">North India Fog Corridors</h2>
                <p className="text-[11px] text-slate-400">Live visibility heatmap across trunk junctions</p>
              </div>
              <span className="font-mono-tech text-[10px] text-slate-500">IST LIVE</span>
            </div>
            <CorridorMap
              corridors={state.corridors}
              journeys={state.journeys}
              selectedCorridorId={selectedCorridorId}
              onSelectCorridor={(id) => {
                setSelectedCorridorId(id);
                const matchingJourney = state.journeys.find((j) => j.corridorId === id);
                if (matchingJourney) setSelectedJourneyId(matchingJourney.journeyId);
              }}
            />
          </div>

          {/* Fog Simulator */}
          {selectedCorridor && (
            <div className="glass-panel rounded-2xl p-4">
              <div className="mb-3 flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold text-white">
                    Live Fog Spike Simulator
                  </h2>
                  <p className="text-xs text-sky-300">{selectedCorridor.name}</p>
                </div>
                <span className="font-mono-tech rounded-lg bg-slate-900 px-2.5 py-1 text-sm font-bold text-white ring-1 ring-slate-700">
                  {sliderVisibility}m
                </span>
              </div>

              <input
                type="range"
                min={40}
                max={1400}
                step={10}
                value={sliderVisibility}
                onChange={(e) => setSliderVisibility(Number(e.target.value))}
                onMouseUp={() => applyVisibility(selectedCorridor.corridorId, sliderVisibility)}
                onTouchEnd={() => applyVisibility(selectedCorridor.corridorId, sliderVisibility)}
                className="fog-slider w-full cursor-pointer"
              />

              <div className="mt-1.5 flex justify-between text-[10px] text-slate-500">
                <span>40m (Zero Vis)</span>
                <span>250m (Dense)</span>
                <span>600m (Light)</span>
                <span>1400m (Clear)</span>
              </div>

              <div className="mt-3 flex flex-wrap gap-2">
                {[
                  { label: 'Extreme (70m)', v: 70 },
                  { label: 'Dense (170m)', v: 170 },
                  { label: 'Moderate (380m)', v: 380 },
                  { label: 'Clear (1200m)', v: 1200 },
                ].map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    disabled={busyAction === 'fog'}
                    onClick={() => {
                      setSliderVisibility(preset.v);
                      applyVisibility(selectedCorridor.corridorId, preset.v);
                    }}
                    className="rounded-lg border border-slate-700/80 bg-slate-900/70 px-2.5 py-1 text-[11px] font-medium text-slate-200 transition hover:border-sky-400/50 hover:bg-slate-800 disabled:opacity-50"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
              <p className="mt-2.5 text-[11px] text-slate-400">
                Adjusting visibility immediately invokes <code className="font-mono-tech text-sky-300">Lambda</code>, recalculates every affected journey, and publishes threshold-crossing alerts to <code className="font-mono-tech text-amber-300">SNS</code>.
              </p>
            </div>
          )}
        </section>

        {/* Right: Active Journeys + Selected Deep Dive */}
        <section className="space-y-5 xl:col-span-7">
          {/* Journey Selector Pills / Cards */}
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {state.journeys.map((j) => {
              const isSelected = selectedJourney?.journeyId === j.journeyId;
              return (
                <button
                  key={j.journeyId}
                  type="button"
                  onClick={() => {
                    setSelectedJourneyId(j.journeyId);
                    setSelectedCorridorId(j.corridorId);
                  }}
                  className={`rounded-2xl border p-3.5 text-left transition ${
                    isSelected
                      ? 'border-sky-400/60 bg-sky-500/10 shadow-[0_0_24px_rgba(14,165,233,0.12)]'
                      : 'border-slate-800/80 bg-slate-900/55 hover:border-slate-700 hover:bg-slate-900/80'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-white">
                        {j.passengerName}
                      </p>
                      <p className="font-mono-tech mt-0.5 text-[11px] text-slate-400">
                        {j.leg1.fromCode} → {j.junctionCode} → {j.leg2.toCode}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-bold tracking-wider ${STATUS_BADGE[j.risk.status]}`}
                    >
                      {STATUS_TEXT[j.risk.status]}
                    </span>
                  </div>
                  <div className="mt-2.5 flex items-center justify-between text-[11px] text-slate-400">
                    <span>
                      Expected delay:{' '}
                      <strong className="font-mono-tech text-slate-200">
                        +{j.risk.expectedDelayMin}m
                      </strong>
                    </span>
                    <span className="font-mono-tech font-semibold text-slate-200">
                      {j.risk.missProbabilityPct}% risk
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Selected Journey Deep Dive */}
          {selectedJourney && (
            <div className="glass-panel rounded-2xl p-5">
              <div className="mb-4 flex flex-wrap items-start justify-between gap-3 border-b border-slate-800/80 pb-4">
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-lg font-bold text-white">
                      {selectedJourney.passengerName}
                    </h2>
                    <span className="font-mono-tech rounded-md bg-slate-800 px-2 py-0.5 text-[11px] text-slate-300">
                      PNR {selectedJourney.pnrHint}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-slate-400">
                    Transfer at <strong className="text-slate-200">{selectedJourney.junctionName} ({selectedJourney.junctionCode})</strong> · Scheduled buffer{' '}
                    <span className="font-mono-tech text-slate-200">{selectedJourney.bufferMin}m</span> · Platform transfer{' '}
                    <span className="font-mono-tech text-slate-200">{selectedJourney.platformChangeMin}m</span>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleDeleteJourney(selectedJourney.journeyId)}
                  className="flex items-center gap-1 rounded-lg border border-slate-700/80 px-2.5 py-1.5 text-[11px] text-slate-400 transition hover:border-rose-500/40 hover:bg-rose-500/10 hover:text-rose-300"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Remove
                </button>
              </div>

              <div className="grid grid-cols-1 gap-5 md:grid-cols-12">
                {/* Timeline */}
                <div className="space-y-4 md:col-span-7">
                  <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-3.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-semibold uppercase tracking-widest text-sky-400">
                        Leg 1 · Inbound Train
                      </span>
                      <span className="font-mono-tech text-[11px] text-slate-400">
                        {selectedJourney.leg1.trainNo} · {selectedJourney.leg1.platform}
                      </span>
                    </div>
                    <p className="mt-1 text-sm font-semibold text-white">
                      {selectedJourney.leg1.trainName}
                    </p>
                    <div className="mt-2 flex items-center gap-2 text-xs text-slate-300">
                      <span className="font-mono-tech">{selectedJourney.leg1.fromCode} {selectedJourney.leg1.scheduledDep}</span>
                      <ArrowRight className="h-3.5 w-3.5 text-slate-500" />
                      <span className="font-mono-tech">{selectedJourney.leg1.toCode} {selectedJourney.leg1.scheduledArr}</span>
                      <span className="ml-auto rounded-md bg-rose-500/15 px-2 py-0.5 font-mono-tech text-[11px] font-semibold text-rose-300">
                        +{selectedJourney.risk.expectedDelayMin}m est
                      </span>
                    </div>
                    <p className="mt-1.5 text-[11px] text-slate-500">
                      Delay band: {selectedJourney.risk.delayRangeMin[0]}–{selectedJourney.risk.delayRangeMin[1]} min · {selectedJourney.risk.confidenceLabel}
                    </p>
                  </div>

                  <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-3.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-semibold uppercase tracking-widest text-indigo-400">
                        Leg 2 · Connecting Train
                      </span>
                      <span className="font-mono-tech text-[11px] text-slate-400">
                        {selectedJourney.leg2.trainNo} · {selectedJourney.leg2.platform}
                      </span>
                    </div>
                    <p className="mt-1 text-sm font-semibold text-white">
                      {selectedJourney.leg2.trainName}
                    </p>
                    <div className="mt-2 flex items-center gap-2 text-xs text-slate-300">
                      <span className="font-mono-tech">{selectedJourney.leg2.fromCode} {selectedJourney.leg2.scheduledDep}</span>
                      <ArrowRight className="h-3.5 w-3.5 text-slate-500" />
                      <span className="font-mono-tech">{selectedJourney.leg2.toCode} {selectedJourney.leg2.scheduledArr}</span>
                      <span className="ml-auto text-[11px] text-slate-400">
                        {selectedJourney.leg2.distanceKm} km
                      </span>
                    </div>
                  </div>
                </div>

                {/* Gauge */}
                <div className="flex items-center justify-center rounded-xl border border-slate-800 bg-slate-900/50 p-4 md:col-span-5">
                  <RiskGauge
                    probabilityPct={selectedJourney.risk.missProbabilityPct}
                    status={selectedJourney.risk.status}
                    effectiveSlackMin={selectedJourney.risk.effectiveSlackMin}
                  />
                </div>
              </div>

              {/* Ranked Fallback Recommendations */}
              <div className="mt-5 border-t border-slate-800/80 pt-4">
                <div className="mb-3 flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-amber-300" />
                  <h3 className="text-sm font-semibold text-white">
                    Recommended Backup Connections from {selectedJourney.junctionCode}
                  </h3>
                </div>
                <div className="grid grid-cols-1 gap-2.5 md:grid-cols-3">
                  {selectedJourney.fallbacks.map((fb) => (
                    <div
                      key={`${fb.trainNo}-${fb.depTime}`}
                      className={`rounded-xl border p-3 transition ${
                        fb.recommended
                          ? 'border-emerald-500/45 bg-emerald-500/10'
                          : 'border-slate-800 bg-slate-900/55'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono-tech text-[11px] font-semibold text-slate-300">
                          {fb.trainNo}
                        </span>
                        {fb.recommended && (
                          <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-emerald-300">
                            Best Backup
                          </span>
                        )}
                      </div>
                      <p className="mt-1 truncate text-xs font-semibold text-white">
                        {fb.trainName}
                      </p>
                      <p className="font-mono-tech mt-1 text-[11px] text-slate-400">
                        Dep {fb.depTime} → {fb.toCode} {fb.arrTime}
                      </p>
                      <div className="mt-2 flex items-center justify-between text-[10px]">
                        <span className="text-slate-400">
                          Seats: <strong className="text-slate-200">{fb.seatOutlook}</strong>
                        </span>
                        <span
                          className={`font-mono-tech font-semibold ${
                            fb.bufferAfterAdjustedArrMin >= 20
                              ? 'text-emerald-300'
                              : 'text-amber-300'
                          }`}
                        >
                          {fb.bufferAfterAdjustedArrMin >= 0 ? `+${fb.bufferAfterAdjustedArrMin}` : fb.bufferAfterAdjustedArrMin}m buffer
                        </span>
                      </div>
                      <p className="mt-1 text-[10px] text-slate-500">{fb.comfortTag}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Bottom Row: SNS Alerts + AWS Pipeline Telemetry */}
      <section className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* SNS Alert Feed */}
        <div className="glass-panel rounded-2xl p-4">
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Bell className="h-4 w-4 text-amber-400" />
              <h2 className="text-sm font-semibold text-white">Amazon SNS Alert Dispatch Log</h2>
            </div>
            <span className="font-mono-tech text-[10px] text-slate-400">
              {state.alerts.length} emitted
            </span>
          </div>
          <div className="max-h-64 space-y-2 overflow-y-auto pr-1">
            {state.alerts.length === 0 ? (
              <p className="rounded-xl border border-slate-800 bg-slate-900/50 p-4 text-center text-xs text-slate-400">
                No missed-connection alerts triggered yet. Lower corridor visibility to test SNS dispatch.
              </p>
            ) : (
              state.alerts.map((alert) => (
                <div
                  key={alert.alertId}
                  className={`rounded-xl border p-3 ${
                    alert.severity === 'critical'
                      ? 'border-rose-500/30 bg-rose-500/8'
                      : 'border-amber-500/30 bg-amber-500/8'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-white">{alert.message}</span>
                    <span
                      suppressHydrationWarning
                      className="font-mono-tech shrink-0 text-[10px] text-slate-400"
                    >
                      {new Date(alert.createdAt).toLocaleTimeString('en-IN', {
                        hour: '2-digit',
                        minute: '2-digit',
                        timeZone: 'Asia/Kolkata',
                      })}
                    </span>
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[10px] text-slate-400">
                    <span>Passenger: {alert.passengerName}</span>
                    <span>Trigger: {alert.triggerSource}</span>
                    <span className="font-mono-tech text-slate-500">SNS: {alert.snsMessageId}</span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* AWS Telemetry */}
        <div className="glass-panel rounded-2xl p-4">
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Zap className="h-4 w-4 text-sky-400" />
              <h2 className="text-sm font-semibold text-white">AWS Serverless Pipeline Telemetry</h2>
            </div>
            <div className="flex items-center gap-1.5 text-[10px] text-slate-400">
              <Database className="h-3 w-3 text-sky-400" />
              SAM · Lambda · DDB · EventBridge
            </div>
          </div>
          <div className="max-h-64 space-y-2 overflow-y-auto pr-1">
            {state.telemetry.map((evt) => (
              <div
                key={evt.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-slate-800/80 bg-slate-900/60 px-3 py-2.5"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span
                      className={`rounded px-1.5 py-0.5 font-mono-tech text-[10px] font-semibold ${
                        evt.status === 'alert'
                          ? 'bg-amber-500/20 text-amber-300'
                          : 'bg-sky-500/15 text-sky-300'
                      }`}
                    >
                      {evt.service}
                    </span>
                    <span className="truncate text-xs font-medium text-slate-200">
                      {evt.action}
                    </span>
                  </div>
                  <p className="mt-0.5 truncate text-[11px] text-slate-400">{evt.detail}</p>
                </div>
                <span className="font-mono-tech shrink-0 text-[11px] text-emerald-300">
                  {evt.latencyMs}ms
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>

      <AddJourneyModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        onSubmit={handleCreateJourney}
      />
    </div>
  );
}
