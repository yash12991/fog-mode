'use client';

import { useState } from 'react';
import { X } from 'lucide-react';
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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/35 p-4">
      <div className="w-full max-w-md rounded-xl border border-[#e2e2dc] bg-white p-6 shadow-xl">
        <div className="mb-5 flex items-start justify-between">
          <div>
            <h2 className="text-base font-semibold text-zinc-900">Track journey</h2>
            <p className="mt-0.5 text-xs text-zinc-500">
              Monitor a two-leg winter connection for fog delay risk.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1 text-zinc-400 transition hover:bg-zinc-100 hover:text-zinc-800"
            aria-label="Close modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="fog-passenger" className="mb-1 block text-xs font-medium text-zinc-700">
                Passenger
              </label>
              <input
                id="fog-passenger"
                type="text"
                required
                value={passengerName}
                onChange={(e) => setPassengerName(e.target.value)}
                className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:border-zinc-900"
                placeholder="e.g., Aarav Sharma"
              />
            </div>
            <div>
              <label htmlFor="fog-pnr" className="mb-1 block text-xs font-medium text-zinc-700">
                PNR reference
              </label>
              <input
                id="fog-pnr"
                type="text"
                value={pnrHint}
                onChange={(e) => setPnrHint(e.target.value)}
                className="font-mono-tech w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:border-zinc-900"
                placeholder="241-8891204"
              />
            </div>
          </div>

          <div>
            <label htmlFor="fog-route" className="mb-1 block text-xs font-medium text-zinc-700">
              Connecting route
            </label>
            <select
              id="fog-route"
              value={presetIdx}
              onChange={(e) => handlePresetChange(Number(e.target.value))}
              className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:border-zinc-900"
            >
              {PRESET_ROUTES.map((route, idx) => (
                <option key={route.label} value={idx}>
                  {route.label}
                </option>
              ))}
            </select>
            <p className="mt-1.5 text-[11px] text-zinc-500">
              {selected.leg1.trainNo} ({selected.leg1.scheduledDep}–{selected.leg1.scheduledArr}) →{' '}
              {selected.leg2.trainNo} (dep {selected.leg2.scheduledDep})
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="fog-buffer" className="mb-1 block text-xs font-medium text-zinc-700">
                Transfer buffer (min)
              </label>
              <input
                id="fog-buffer"
                type="number"
                min={15}
                max={480}
                value={bufferMin}
                onChange={(e) => setBufferMin(Number(e.target.value))}
                className="font-mono-tech w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:border-zinc-900"
              />
            </div>
            <div>
              <label htmlFor="fog-platform" className="mb-1 block text-xs font-medium text-zinc-700">
                Platform walk (min)
              </label>
              <input
                id="fog-platform"
                type="number"
                min={5}
                max={60}
                value={platformChangeMin}
                onChange={(e) => setPlatformChangeMin(Number(e.target.value))}
                className="font-mono-tech w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:border-zinc-900"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-zinc-300 px-3.5 py-2 text-sm font-medium text-zinc-700 transition hover:bg-zinc-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white transition hover:bg-zinc-800 disabled:opacity-50"
            >
              {saving ? 'Adding…' : 'Track journey'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
