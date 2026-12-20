'use client';

import { useState } from 'react';
import { X, TrainFront } from 'lucide-react';
import { PRESET_ROUTES } from '@/lib/data';
import type { TrainLeg } from '@/lib/types';

interface AddJourneyModalProps {
  open: boolean;
  onClose: () => void;
  onSubmit: (payload: {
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
  }) => Promise<void>;
}

export function AddJourneyModal({ open, onClose, onSubmit }: AddJourneyModalProps) {
  const [presetIdx, setPresetIdx] = useState(0);
  const [passengerName, setPassengerName] = useState('Priya Deshmukh');
  const [pnrHint, setPnrHint] = useState('841-9203412');
  const [bufferMin, setBufferMin] = useState(PRESET_ROUTES[0].bufferMin);
  const [platformChangeMin, setPlatformChangeMin] = useState(PRESET_ROUTES[0].platformChangeMin);
  const [saving, setSaving] = useState(false);

  if (!open) return null;

  const selected = PRESET_ROUTES[presetIdx];

  const handlePresetChange = (idx: number) => {
    setPresetIdx(idx);
    setBufferMin(PRESET_ROUTES[idx].bufferMin);
    setPlatformChangeMin(PRESET_ROUTES[idx].platformChangeMin);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSubmit({
        passengerName: passengerName.trim() || 'Guest Traveller',
        pnrHint: pnrHint.trim() || '240-0001234',
        corridorId: selected.corridorId,
        junctionCode: selected.junctionCode,
        junctionName: selected.junctionName,
        bufferMin,
        platformChangeMin,
        manualExtraDelayMin: 0,
        leg1: selected.leg1,
        leg2: selected.leg2,
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm">
      <div className="glass-panel-strong w-full max-w-lg rounded-2xl p-6 shadow-2xl">
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-500/20 text-sky-300">
              <TrainFront className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-base font-semibold text-white">Track Two-Leg Journey</h2>
              <p className="text-xs text-slate-400">
                Persists to DynamoDB (or local SAM parity store) & evaluates fog risk
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-800 hover:text-white"
            aria-label="Close modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="fog-passenger" className="mb-1 block text-xs font-medium text-slate-300">
                Passenger / Group
              </label>
              <input
                id="fog-passenger"
                type="text"
                required
                value={passengerName}
                onChange={(e) => setPassengerName(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-900/90 px-3 py-2 text-sm text-white outline-none focus:border-sky-400"
                placeholder="e.g., Aarav Sharma"
              />
            </div>
            <div>
              <label htmlFor="fog-pnr" className="mb-1 block text-xs font-medium text-slate-300">
                PNR Reference
              </label>
              <input
                id="fog-pnr"
                type="text"
                value={pnrHint}
                onChange={(e) => setPnrHint(e.target.value)}
                className="font-mono-tech w-full rounded-xl border border-slate-700 bg-slate-900/90 px-3 py-2 text-sm text-white outline-none focus:border-sky-400"
                placeholder="241-8891204"
              />
            </div>
          </div>

          <div>
            <label htmlFor="fog-route" className="mb-1 block text-xs font-medium text-slate-300">
              Winter Connecting Route
            </label>
            <select
              id="fog-route"
              value={presetIdx}
              onChange={(e) => handlePresetChange(Number(e.target.value))}
              className="w-full rounded-xl border border-slate-700 bg-slate-900/90 px-3 py-2 text-sm text-white outline-none focus:border-sky-400"
            >
              {PRESET_ROUTES.map((route, idx) => (
                <option key={route.label} value={idx}>
                  {route.label}
                </option>
              ))}
            </select>
            <p className="mt-1.5 text-[11px] text-slate-400">
              Leg 1: <span className="text-slate-200">{selected.leg1.trainNo} {selected.leg1.trainName}</span> ({selected.leg1.scheduledDep} → {selected.leg1.scheduledArr}) ·
              Leg 2: <span className="text-slate-200">{selected.leg2.trainNo} {selected.leg2.trainName}</span> ({selected.leg2.scheduledDep})
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="fog-buffer" className="mb-1 block text-xs font-medium text-slate-300">
                Scheduled Transfer Buffer (min)
              </label>
              <input
                id="fog-buffer"
                type="number"
                min={15}
                max={480}
                value={bufferMin}
                onChange={(e) => setBufferMin(Number(e.target.value))}
                className="font-mono-tech w-full rounded-xl border border-slate-700 bg-slate-900/90 px-3 py-2 text-sm text-white outline-none focus:border-sky-400"
              />
            </div>
            <div>
              <label htmlFor="fog-platform" className="mb-1 block text-xs font-medium text-slate-300">
                Platform Change Time (min)
              </label>
              <input
                id="fog-platform"
                type="number"
                min={5}
                max={60}
                value={platformChangeMin}
                onChange={(e) => setPlatformChangeMin(Number(e.target.value))}
                className="font-mono-tech w-full rounded-xl border border-slate-700 bg-slate-900/90 px-3 py-2 text-sm text-white outline-none focus:border-sky-400"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-700 px-4 py-2 text-sm text-slate-300 transition hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-sky-500 px-4 py-2 text-sm font-semibold text-slate-950 transition hover:bg-sky-400 disabled:opacity-50"
            >
              {saving ? 'Tracking…' : 'Start Tracking'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
