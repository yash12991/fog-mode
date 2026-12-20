'use client';

import { CORRIDOR_PATHS, STATION_NODES } from '@/lib/data';
import type { Corridor, FogSeverity, Journey } from '@/lib/types';

interface CorridorMapProps {
  corridors: Corridor[];
  journeys: Journey[];
  selectedCorridorId: string;
  onSelectCorridor: (corridorId: string) => void;
}

const SEVERITY_COLORS: Record<FogSeverity, string> = {
  clear: '#10b981',
  light: '#38bdf8',
  moderate: '#eab308',
  dense: '#f97316',
  extreme: '#f43f5e',
};

export function CorridorMap({
  corridors,
  journeys,
  selectedCorridorId,
  onSelectCorridor,
}: CorridorMapProps) {
  const stationByCode = new Map(STATION_NODES.map((s) => [s.code, s]));
  const corridorById = new Map(corridors.map((c) => [c.corridorId, c]));

  const alertedJunctions = new Set(
    journeys.filter((j) => j.risk.status !== 'safe').map((j) => j.junctionCode),
  );

  return (
    <div className="relative overflow-hidden rounded-2xl border border-slate-800/80 bg-[#070e1a]/90 p-3">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_35%_42%,rgba(56,189,248,0.08),transparent_55%)]" />
      <svg
        viewBox="0 0 660 325"
        className="relative z-10 h-auto w-full select-none"
        role="img"
        aria-label="Northern India winter fog rail corridor map"
      >
        {/* Subtle coordinate grid */}
        <defs>
          <pattern id="grid" width="44" height="44" patternUnits="userSpaceOnUse">
            <path
              d="M 44 0 L 0 0 0 44"
              fill="none"
              stroke="rgba(148,163,184,0.06)"
              strokeWidth="1"
            />
          </pattern>
        </defs>
        <rect width="660" height="325" fill="url(#grid)" />

        {/* Subtle fog veil clouds on dense/extreme corridors */}
        {CORRIDOR_PATHS.map((cp) => {
          const corridor = corridorById.get(cp.corridorId);
          if (!corridor || (corridor.fogSeverity !== 'dense' && corridor.fogSeverity !== 'extreme')) {
            return null;
          }
          const midCode = cp.stops[Math.floor(cp.stops.length / 2)];
          const mid = stationByCode.get(midCode);
          if (!mid) return null;
          return (
            <ellipse
              key={`fog-${cp.corridorId}`}
              cx={mid.x}
              cy={mid.y}
              rx={corridor.fogSeverity === 'extreme' ? 88 : 68}
              ry={corridor.fogSeverity === 'extreme' ? 38 : 28}
              fill={corridor.fogSeverity === 'extreme' ? 'rgba(244,63,94,0.14)' : 'rgba(249,115,22,0.12)'}
            />
          );
        })}

        {/* Corridor Lines */}
        {CORRIDOR_PATHS.map((cp) => {
          const corridor = corridorById.get(cp.corridorId);
          if (!corridor) return null;
          const color = SEVERITY_COLORS[corridor.fogSeverity];
          const isSelected = cp.corridorId === selectedCorridorId;
          const d = cp.stops
            .map((code, i) => {
              const s = stationByCode.get(code)!;
              return `${i === 0 ? 'M' : 'L'} ${s.x} ${s.y}`;
            })
            .join(' ');

          return (
            <g
              key={cp.corridorId}
              className="cursor-pointer"
              onClick={() => onSelectCorridor(cp.corridorId)}
            >
              {/* Wide hit target */}
              <path d={d} fill="none" stroke="transparent" strokeWidth={18} />
              {/* Outer glow */}
              <path
                d={d}
                fill="none"
                stroke={color}
                strokeWidth={isSelected ? 10 : 6}
                strokeOpacity={isSelected ? 0.28 : 0.14}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              {/* Core track line */}
              <path
                d={d}
                fill="none"
                stroke={color}
                strokeWidth={isSelected ? 4 : 2.5}
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeDasharray={corridor.fogSeverity === 'extreme' ? '8 5' : undefined}
              />
            </g>
          );
        })}

        {/* Station Nodes */}
        {STATION_NODES.map((station) => {
          const isAlert = alertedJunctions.has(station.code);
          return (
            <g key={station.code}>
              {isAlert && (
                <circle
                  cx={station.x}
                  cy={station.y}
                  r={11}
                  fill="rgba(244,63,94,0.28)"
                  className="animate-fog-pulse"
                />
              )}
              <circle
                cx={station.x}
                cy={station.y}
                r={station.major ? 5.5 : 4}
                fill={isAlert ? '#f43f5e' : '#0f172a'}
                stroke={isAlert ? '#fda4af' : '#94a3b8'}
                strokeWidth={2}
              />
              <text
                x={station.x}
                y={station.y - 10}
                textAnchor="middle"
                style={{ paintOrder: 'stroke', stroke: '#070e1a', strokeWidth: 3.5 }}
                className="font-mono-tech fill-slate-100 text-[10px] font-semibold"
              >
                {station.code}
              </text>
              {station.major && (
                <text
                  x={station.x}
                  y={station.y + 18}
                  textAnchor="middle"
                  style={{ paintOrder: 'stroke', stroke: '#070e1a', strokeWidth: 3.5 }}
                  className="fill-slate-300 text-[9px] font-medium"
                >
                  {station.name}
                </text>
              )}
            </g>
          );
        })}
      </svg>

      {/* Legend */}
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/80 pt-2 text-[11px] text-slate-400">
        <div className="flex flex-wrap items-center gap-3">
          {(['clear', 'light', 'moderate', 'dense', 'extreme'] as FogSeverity[]).map(
            (sev) => (
              <span key={sev} className="flex items-center gap-1.5 capitalize">
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: SEVERITY_COLORS[sev] }}
                />
                {sev}
              </span>
            ),
          )}
        </div>
        <span className="text-[10px] text-slate-500">
          Click any corridor to simulate fog
        </span>
      </div>
    </div>
  );
}
