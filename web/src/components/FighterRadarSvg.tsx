"use client";

import type { FighterRecord } from "@/lib/types";

const AXES = [
  { label: "Strike vol", fn: (f: FighterRecord) => Math.min(1, f.stats.sig_pm / 6.5) },
  { label: "KO power", fn: (f: FighterRecord) => Math.min(1, f.stats.ko_win_rate / 0.65) },
  { label: "TD pressure", fn: (f: FighterRecord) => Math.min(1, (f.stats.td_pm * 15) / 5.0) },
  { label: "Control", fn: (f: FighterRecord) => Math.min(1, f.stats.ctrl_share / 0.52) },
  { label: "Sub threat", fn: (f: FighterRecord) => Math.min(1, f.stats.sub_win_rate / 0.5) },
  { label: "Strike def", fn: (f: FighterRecord) => Math.min(1, f.stats.str_def / 0.72) },
];

function buildPolygon(fighter: FighterRecord, cx: number, cy: number, rMax: number): string {
  return AXES.map((ax, i) => {
    const angle = (i / AXES.length) * Math.PI * 2 - Math.PI / 2;
    const r = Math.max(0.1, ax.fn(fighter)) * rMax;
    return `${(cx + r * Math.cos(angle)).toFixed(1)},${(cy + r * Math.sin(angle)).toFixed(1)}`;
  }).join(" ");
}

export function FighterRadarSvg({
  primary,
  secondary,
}: {
  primary: FighterRecord;
  secondary?: FighterRecord | null;
}) {
  const cx = 160;
  const cy = 128;
  const rMax = 88;

  return (
    <svg
      viewBox="0 0 320 256"
      className="chart-svg"
      role="img"
      aria-label={
        secondary
          ? `6-axis tactical radar comparing ${primary.name} and ${secondary.name}`
          : `6-axis tactical radar profile for ${primary.name}`
      }
    >
      {[0.33, 0.66, 1].map((ring) => (
        <polygon
          key={ring}
          points={AXES.map((_, i) => {
            const angle = (i / AXES.length) * Math.PI * 2 - Math.PI / 2;
            const r = ring * rMax;
            return `${(cx + r * Math.cos(angle)).toFixed(1)},${(cy + r * Math.sin(angle)).toFixed(1)}`;
          }).join(" ")}
          fill="none"
          stroke="var(--color-rule)"
          strokeWidth={1}
        />
      ))}

      {AXES.map((ax, i) => {
        const angle = (i / AXES.length) * Math.PI * 2 - Math.PI / 2;
        const x2 = cx + rMax * Math.cos(angle);
        const y2 = cy + rMax * Math.sin(angle);
        const lx = cx + (rMax + 24) * Math.cos(angle);
        const ly = cy + (rMax + 18) * Math.sin(angle);
        return (
          <g key={ax.label}>
            <line x1={cx} y1={cy} x2={x2} y2={y2} stroke="var(--color-rule)" strokeWidth={1} />
            <text
              x={lx}
              y={ly + 3}
              textAnchor="middle"
              fill="var(--color-ink-2)"
              fontSize="10"
              fontFamily="var(--font-body)"
            >
              {ax.label}
            </text>
          </g>
        );
      })}

      <polygon
        points={buildPolygon(primary, cx, cy, rMax)}
        fill="color-mix(in oklab, var(--color-ko) 24%, transparent)"
        stroke="var(--color-ko)"
        strokeWidth={2}
      />

      {secondary ? (
        <polygon
          points={buildPolygon(secondary, cx, cy, rMax)}
          fill="color-mix(in oklab, var(--color-sub) 22%, transparent)"
          stroke="var(--color-sub)"
          strokeWidth={2}
          strokeDasharray="4 2"
        />
      ) : null}
    </svg>
  );
}
