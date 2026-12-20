'use client';

import type { ConnectionStatus } from '@/lib/types';

interface RiskGaugeProps {
  probabilityPct: number;
  status: ConnectionStatus;
  effectiveSlackMin: number;
}

export function RiskGauge({
  probabilityPct,
  status,
  effectiveSlackMin,
}: RiskGaugeProps) {
  const clamped = Math.max(0, Math.min(100, probabilityPct));

  const tone =
    status === 'missed'
      ? { bar: 'bg-red-700', text: 'text-red-700', label: 'Likely missed' }
      : status === 'at_risk'
        ? { bar: 'bg-amber-600', text: 'text-amber-700', label: 'Connection at risk' }
        : { bar: 'bg-emerald-700', text: 'text-emerald-700', label: 'Safe buffer' };

  return (
    <div className="min-w-[180px] text-left md:text-right">
      <div className="flex items-baseline gap-1.5 md:justify-end">
        <span className={`font-mono-tech text-4xl font-semibold tracking-tight ${tone.text}`}>
          {clamped}%
        </span>
        <span className="text-xs font-medium text-zinc-500">miss risk</span>
      </div>
      <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-zinc-200">
        <div
          className={`h-full rounded-full transition-all duration-300 ${tone.bar}`}
          style={{ width: `${clamped}%` }}
        />
      </div>
      <div className="mt-1.5 flex items-center justify-between text-xs text-zinc-600 md:justify-end md:gap-2">
        <span className="font-medium text-zinc-800">{tone.label}</span>
        <span className="text-zinc-300">·</span>
        <span className="font-mono-tech">
          {effectiveSlackMin > 0 ? `+${effectiveSlackMin}` : effectiveSlackMin}m slack
        </span>
      </div>
    </div>
  );
}
