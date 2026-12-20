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
  clear: '#15803d',
  light: '#0369a1',
  moderate: '#a16207',
  dense: '#c2410c',
  extreme: '#b91c1c',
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
    <div className="rounded-lg border border-[#e2e2dc] bg-[#fafaf8] p-3">
      <svg
        viewBox="0 0 660 325"
        className="h-auto w-full select-none"
        role="img"
        aria-label="Northern India winter fog rail corridor map"
      >
        <defs>
          <pattern id="map-dots" width="24" height="24" patternUnits="userSpaceOnUse">
            <circle cx="1" cy="1" r="0.8" fill="#d4d4cc" />
          </pattern>
        </defs>
        <rect width="660" height="325" fill="url(#map-dots)" />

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
              <path d={d} fill="none" stroke="transparent" strokeWidth={18} />
              <path
                d={d}
                fill="none"
                stroke={color}
                strokeWidth={isSelected ? 4 : 2.25}
                strokeOpacity={isSelected ? 1 : 0.65}
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeDasharray={corridor.fogSeverity === 'extreme' ? '7 4' : undefined}
              />
            </g>
          );
        })}

        {STATION_NODES.map((station) => {
          const isAlert = alertedJunctions.has(station.code);
          return (
            <g key={station.code}>
              <circle
                cx={station.x}
                cy={station.y}
                r={station.major ? 5 : 3.5}
                fill={isAlert ? '#b91c1c' : '#ffffff'}
                stroke={isAlert ? '#b91c1c' : '#141416'}
                strokeWidth={2}
              />
              <text
                x={station.x}
                y={station.y - 10}
                textAnchor="middle"
                style={{ paintOrder: 'stroke', stroke: '#fafaf8', strokeWidth: 4 }}
                className="font-mono-tech fill-[#141416] text-[10px] font-semibold"
              >
                {station.code}
              </text>
              {station.major && (
                <text
                  x={station.x}
                  y={station.y + 18}
                  textAnchor="middle"
                  style={{ paintOrder: 'stroke', stroke: '#fafaf8', strokeWidth: 4 }}
                  className="fill-[#626269] text-[9px] font-medium"
                >
                  {station.name}
                </text>
              )}
            </g>
          );
        })}
      </svg>

      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-[#e2e2dc] pt-2 text-[11px] text-zinc-600">
        <div className="flex flex-wrap items-center gap-3">
          {(['clear', 'light', 'moderate', 'dense', 'extreme'] as FogSeverity[]).map((sev) => (
            <span key={sev} className="flex items-center gap-1.5 capitalize">
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: SEVERITY_COLORS[sev] }}
              />
              {sev}
            </span>
          ))}
        </div>
        <span className="text-[11px] text-zinc-400">Select a line to inspect fog</span>
      </div>
    </div>
  );
}
