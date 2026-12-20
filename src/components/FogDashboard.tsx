'use client';

import { useCallback, useEffect, useState } from 'react';
import { ArrowRight, Plus, RefreshCw, RotateCcw, Trash2 } from 'lucide-react';
import type { AppStateResponse, ConnectionStatus, TrainLeg } from '@/lib/types';
import { AddJourneyModal } from './AddJourneyModal';
import { CorridorMap } from './CorridorMap';
import { RiskGauge } from './RiskGauge';

interface FogDashboardProps {
  initialState: AppStateResponse;
}

const STATUS_DOT: Record<ConnectionStatus, string> = {
  safe: 'bg-emerald-600',
  at_risk: 'bg-amber-600',
  missed: 'bg-red-700',
};

const STATUS_LABEL: Record<ConnectionStatus, string> = {
  safe: 'Safe',
  at_risk: 'At risk',
  missed: 'Missed',
};

const STATUS_TEXT: Record<ConnectionStatus, string> = {
  safe: 'text-emerald-700',
  at_risk: 'text-amber-700',
  missed: 'text-red-700',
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

  const applyVisibility = useCallback(async (corridorId: string, visibilityMeters: number) => {
    setBusyAction('fog');
    try {
      const res = await fetch(`/api/corridors/${encodeURIComponent(corridorId)}/fog`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ visibilityMeters }),
      });
      if (res.ok) setState((await res.json()) as AppStateResponse);
    } finally {
      setBusyAction(null);
    }
  }, []);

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

  return (
    <div className="min-h-screen bg-[#f6f6f3] text-[#141416]">
      {/* Clean single-row top bar */}
      <header className="border-b border-[#e2e2dc] bg-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <span className="text-base font-bold tracking-tight text-zinc-950">
              Fog Mode
            </span>
            <span className="hidden h-4 w-px bg-zinc-200 sm:inline-block" />
            <span className="hidden text-xs text-zinc-500 sm:inline-block">
              {missedCount} missed · {atRiskCount} at risk · {safeCount} safe
            </span>
            <span className="rounded border border-zinc-200 bg-zinc-50 px-2 py-0.5 font-mono-tech text-[10px] font-medium text-zinc-600">
              {state.mode === 'aws-live' ? `AWS LIVE · ${state.region}` : 'LOCAL SAM · ap-south-1'}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleManualEvaluate}
              disabled={busyAction !== null}
              className="flex items-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-xs font-medium text-zinc-800 transition hover:bg-zinc-50 disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${busyAction === 'eval' ? 'animate-spin' : ''}`} />
              Run check
            </button>
            <button
              type="button"
              onClick={() => setModalOpen(true)}
              className="flex items-center gap-1.5 rounded-lg bg-zinc-900 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-zinc-800"
            >
              <Plus className="h-3.5 w-3.5" />
              Track journey
            </button>
            <button
              type="button"
              onClick={handleReset}
              disabled={busyAction !== null}
              title="Reset sample journeys"
              className="rounded-lg border border-zinc-200 bg-white p-1.5 text-zinc-500 transition hover:bg-zinc-50 hover:text-zinc-900"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left rail: Tracked Journeys + Fog Control */}
          <aside className="space-y-5 lg:col-span-4">
            <section className="overflow-hidden rounded-xl border border-[#e2e2dc] bg-white">
              <div className="flex items-center justify-between border-b border-[#e2e2dc] px-4 py-3">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
                  Tracked connections ({state.journeys.length})
                </h2>
              </div>
              <div className="divide-y divide-[#eeeee9]">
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
                      className={`flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition ${
                        isSelected ? 'bg-[#f4f4f0]' : 'bg-white hover:bg-[#fafaf8]'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className={`h-2 w-2 shrink-0 rounded-full ${STATUS_DOT[j.risk.status]}`} />
                          <span className="truncate text-sm font-medium text-zinc-900">
                            {j.passengerName}
                          </span>
                        </div>
                        <p className="font-mono-tech mt-0.5 pl-4 text-[11px] text-zinc-500">
                          {j.leg1.fromCode} → {j.junctionCode} → {j.leg2.toCode}
                        </p>
                      </div>
                      <div className="shrink-0 text-right">
                        <p className={`font-mono-tech text-xs font-semibold ${STATUS_TEXT[j.risk.status]}`}>
                          {j.risk.missProbabilityPct}%
                        </p>
                        <p className="font-mono-tech text-[11px] text-zinc-500">
                          +{j.risk.expectedDelayMin}m
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>

            {selectedCorridor && (
              <section className="rounded-xl border border-[#e2e2dc] bg-white p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
                      Fog simulator
                    </h2>
                    <p className="mt-1 text-sm font-medium text-zinc-900">
                      {selectedCorridor.shortName}
                    </p>
                  </div>
                  <span className="font-mono-tech text-sm font-semibold text-zinc-900">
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
                  className="fog-slider mt-4 w-full cursor-pointer"
                />
                <div className="mt-1 flex justify-between text-[10px] text-zinc-400">
                  <span>40m dense</span>
                  <span>600m light</span>
                  <span>1400m clear</span>
                </div>

                <div className="mt-3 grid grid-cols-2 gap-1.5">
                  {[
                    { label: 'Extreme · 70m', v: 70 },
                    { label: 'Dense · 170m', v: 170 },
                    { label: 'Moderate · 380m', v: 380 },
                    { label: 'Clear · 1200m', v: 1200 },
                  ].map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      disabled={busyAction === 'fog'}
                      onClick={() => {
                        setSliderVisibility(preset.v);
                        applyVisibility(selectedCorridor.corridorId, preset.v);
                      }}
                      className="rounded-md border border-zinc-200 bg-zinc-50 px-2 py-1.5 text-[11px] font-medium text-zinc-700 transition hover:border-zinc-400 hover:bg-white disabled:opacity-50"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
                <p className="mt-2.5 text-[11px] leading-relaxed text-zinc-500">
                  Sliding visibility updates the corridor in DynamoDB, recalculates miss risk in Lambda, and emits threshold alerts via SNS.
                </p>
              </section>
            )}
          </aside>

          {/* Main stage: Selected Journey + Backups + Map */}
          <section className="space-y-5 lg:col-span-8">
            {selectedJourney && (
              <div className="rounded-xl border border-[#e2e2dc] bg-white">
                {/* Header */}
                <div className="flex flex-col justify-between gap-4 border-b border-[#e2e2dc] p-5 md:flex-row md:items-center">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h1 className="text-xl font-semibold tracking-tight text-zinc-950">
                        {selectedJourney.passengerName}
                      </h1>
                      <span className={`text-xs font-semibold ${STATUS_TEXT[selectedJourney.risk.status]}`}>
                        {STATUS_LABEL[selectedJourney.risk.status]}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleDeleteJourney(selectedJourney.journeyId)}
                        className="ml-1 rounded p-1 text-zinc-400 transition hover:bg-zinc-100 hover:text-red-700"
                        title="Remove journey"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <p className="mt-1 text-xs text-zinc-500">
                      PNR <span className="font-mono-tech text-zinc-700">{selectedJourney.pnrHint}</span> · Transfer at{' '}
                      <span className="font-medium text-zinc-800">
                        {selectedJourney.junctionName} ({selectedJourney.junctionCode})
                      </span>{' '}
                      · Buffer <span className="font-mono-tech">{selectedJourney.bufferMin}m</span> · Walk{' '}
                      <span className="font-mono-tech">{selectedJourney.platformChangeMin}m</span>
                    </p>
                  </div>

                  <RiskGauge
                    probabilityPct={selectedJourney.risk.missProbabilityPct}
                    status={selectedJourney.risk.status}
                    effectiveSlackMin={selectedJourney.risk.effectiveSlackMin}
                  />
                </div>

                {/* Two-leg timeline */}
                <div className="grid grid-cols-1 divide-y divide-[#e2e2dc] border-b border-[#e2e2dc] sm:grid-cols-2 sm:divide-x sm:divide-y-0">
                  <div className="p-4">
                    <div className="flex items-center justify-between text-[11px] text-zinc-500">
                      <span className="font-semibold uppercase tracking-wider">Leg 1 · Inbound</span>
                      <span className="font-mono-tech">
                        {selectedJourney.leg1.trainNo} · {selectedJourney.leg1.platform}
                      </span>
                    </div>
                    <p className="mt-1 text-sm font-semibold text-zinc-900">
                      {selectedJourney.leg1.trainName}
                    </p>
                    <div className="mt-2 flex items-center gap-2 font-mono-tech text-xs text-zinc-700">
                      <span>{selectedJourney.leg1.fromCode} {selectedJourney.leg1.scheduledDep}</span>
                      <ArrowRight className="h-3 w-3 text-zinc-400" />
                      <span>{selectedJourney.leg1.toCode} {selectedJourney.leg1.scheduledArr}</span>
                      <span className="ml-auto font-semibold text-red-700">
                        +{selectedJourney.risk.expectedDelayMin}m
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] text-zinc-500">
                      Est. delay range {selectedJourney.risk.delayRangeMin[0]}–{selectedJourney.risk.delayRangeMin[1]}m
                    </p>
                  </div>

                  <div className="p-4">
                    <div className="flex items-center justify-between text-[11px] text-zinc-500">
                      <span className="font-semibold uppercase tracking-wider">Leg 2 · Onward</span>
                      <span className="font-mono-tech">
                        {selectedJourney.leg2.trainNo} · {selectedJourney.leg2.platform}
                      </span>
                    </div>
                    <p className="mt-1 text-sm font-semibold text-zinc-900">
                      {selectedJourney.leg2.trainName}
                    </p>
                    <div className="mt-2 flex items-center gap-2 font-mono-tech text-xs text-zinc-700">
                      <span>{selectedJourney.leg2.fromCode} {selectedJourney.leg2.scheduledDep}</span>
                      <ArrowRight className="h-3 w-3 text-zinc-400" />
                      <span>{selectedJourney.leg2.toCode} {selectedJourney.leg2.scheduledArr}</span>
                      <span className="ml-auto text-zinc-500">{selectedJourney.leg2.distanceKm} km</span>
                    </div>
                    <p className="mt-1 text-[11px] text-zinc-500">
                      {selectedJourney.risk.confidenceLabel}
                    </p>
                  </div>
                </div>

                {/* Backup trains table */}
                <div className="p-4">
                  <h3 className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-zinc-500">
                    Backup trains from {selectedJourney.junctionCode}
                  </h3>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-[#e2e2dc] text-[11px] font-medium text-zinc-500">
                          <th className="pb-2 pr-3">Train</th>
                          <th className="pb-2 pr-3">Schedule</th>
                          <th className="pb-2 pr-3">Seats</th>
                          <th className="pb-2 text-right">Buffer</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#eeeee9]">
                        {selectedJourney.fallbacks.map((fb) => (
                          <tr key={`${fb.trainNo}-${fb.depTime}`}>
                            <td className="py-2.5 pr-3">
                              <div className="flex items-center gap-2">
                                <span className="font-mono-tech text-[11px] text-zinc-500">{fb.trainNo}</span>
                                <span className="font-medium text-zinc-900">{fb.trainName}</span>
                                {fb.recommended && (
                                  <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700">
                                    Best
                                  </span>
                                )}
                              </div>
                              <p className="mt-0.5 text-[11px] text-zinc-500">{fb.comfortTag}</p>
                            </td>
                            <td className="font-mono-tech whitespace-nowrap py-2.5 pr-3 text-zinc-700">
                              {fb.depTime} → {fb.toCode} {fb.arrTime}
                            </td>
                            <td className="whitespace-nowrap py-2.5 pr-3 text-zinc-600">
                              {fb.seatOutlook}
                            </td>
                            <td
                              className={`font-mono-tech whitespace-nowrap py-2.5 text-right font-semibold ${
                                fb.bufferAfterAdjustedArrMin >= 20 ? 'text-emerald-700' : 'text-amber-700'
                              }`}
                            >
                              {fb.bufferAfterAdjustedArrMin >= 0 ? `+${fb.bufferAfterAdjustedArrMin}` : fb.bufferAfterAdjustedArrMin}m
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {/* Corridor Map */}
            <div className="rounded-xl border border-[#e2e2dc] bg-white p-4">
              <div className="mb-2.5 flex items-center justify-between">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
                  Corridor visibility map
                </h2>
                <span className="font-mono-tech text-[11px] text-zinc-500">
                  {selectedCorridor?.name}
                </span>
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
          </section>
        </div>

        {/* Bottom flat ledgers: SNS alerts + AWS pipeline log */}
        <section className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="rounded-xl border border-[#e2e2dc] bg-white">
            <div className="flex items-center justify-between border-b border-[#e2e2dc] px-4 py-3">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
                SNS alert log
              </h2>
              <span className="font-mono-tech text-[11px] text-zinc-500">
                {state.alerts.length} sent
              </span>
            </div>
            <div className="max-h-60 divide-y divide-[#eeeee9] overflow-y-auto">
              {state.alerts.length === 0 ? (
                <p className="p-4 text-xs text-zinc-500">
                  No alerts emitted yet. Drop corridor visibility to trigger SNS dispatch.
                </p>
              ) : (
                state.alerts.map((alert) => (
                  <div key={alert.alertId} className="px-4 py-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-xs font-medium text-zinc-900">{alert.message}</p>
                      <span
                        suppressHydrationWarning
                        className="font-mono-tech shrink-0 text-[10px] text-zinc-400"
                      >
                        {new Date(alert.createdAt).toLocaleTimeString('en-IN', {
                          hour: '2-digit',
                          minute: '2-digit',
                          timeZone: 'Asia/Kolkata',
                        })}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11px] text-zinc-500">
                      {alert.passengerName} · {alert.triggerSource} ·{' '}
                      <span className="font-mono-tech text-zinc-400">{alert.snsMessageId}</span>
                    </p>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="rounded-xl border border-[#e2e2dc] bg-white">
            <div className="flex items-center justify-between border-b border-[#e2e2dc] px-4 py-3">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
                AWS pipeline log
              </h2>
              <span className="text-[11px] text-zinc-500">
                EventBridge · Lambda · DynamoDB · SNS
              </span>
            </div>
            <div className="max-h-60 divide-y divide-[#eeeee9] overflow-y-auto">
              {state.telemetry.map((evt) => (
                <div
                  key={evt.id}
                  className="flex items-center justify-between gap-3 px-4 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="truncate text-xs text-zinc-900">
                      <span className="font-mono-tech mr-2 font-semibold text-zinc-700">
                        {evt.service}
                      </span>
                      <span className="text-zinc-600">{evt.action}</span>
                    </p>
                    <p className="mt-0.5 truncate text-[11px] text-zinc-500">{evt.detail}</p>
                  </div>
                  <span className="font-mono-tech shrink-0 text-[11px] text-zinc-500">
                    {evt.latencyMs}ms
                  </span>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>

      <AddJourneyModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        onSubmit={handleCreateJourney}
      />
    </div>
  );
}
