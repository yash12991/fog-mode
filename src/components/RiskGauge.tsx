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
  const radius = 56;
  const stroke = 10;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, probabilityPct));
  const offset = circumference - (clamped / 100) * circumference;

  const palette =
    status === 'missed'
      ? {
          color: '#f43f5e',
          bg: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
          label: 'LIKELY MISSED',
          glow: 'drop-shadow-[0_0_12px_rgba(244,63,94,0.45)]',
        }
      : status === 'at_risk'
        ? {
            color: '#f59e0b',
            bg: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
            label: 'AT RISK',
            glow: 'drop-shadow-[0_0_12px_rgba(245,158,11,0.45)]',
          }
        : {
            color: '#10b981',
            bg: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
            label: 'SAFE BUFFER',
            glow: 'drop-shadow-[0_0_12px_rgba(16,185,129,0.45)]',
          };

  return (
    <div className="flex flex-col items-center justify-center">
      <div className="relative h-36 w-36">
        <svg className="h-full w-full -rotate-90" viewBox="0 0 140 140">
          <circle
            cx="70"
            cy="70"
            r={radius}
            fill="none"
            stroke="rgba(148,163,184,0.16)"
            strokeWidth={stroke}
          />
          <circle
            cx="70"
            cy="70"
            r={radius}
            fill="none"
            stroke={palette.color}
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            className={`transition-all duration-500 ease-out ${palette.glow}`}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="font-mono-tech text-3xl font-bold tracking-tight text-white">
            {clamped}%
          </span>
          <span className="text-[10px] uppercase tracking-widest text-slate-400">
            miss risk
          </span>
        </div>
      </div>

      <span
        className={`mt-2 rounded-full border px-3 py-0.5 text-[11px] font-semibold tracking-wider ${palette.bg}`}
      >
        {palette.label}
      </span>

      <p className="mt-1.5 text-xs text-slate-400">
        Effective slack:{' '}
        <span
          className={`font-mono-tech font-semibold ${
            effectiveSlackMin < 0
              ? 'text-rose-400'
              : effectiveSlackMin <= 25
                ? 'text-amber-300'
                : 'text-emerald-300'
          }`}
        >
          {effectiveSlackMin > 0 ? `+${effectiveSlackMin}` : effectiveSlackMin} min
        </span>
      </p>
    </div>
  );
}
