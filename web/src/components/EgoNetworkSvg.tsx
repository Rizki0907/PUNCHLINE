"use client";

import type { EgoNeighborDTO } from "@/lib/fighterDetail";
import type { FighterRecord } from "@/lib/types";

function edgeColor(method: "KO/TKO" | "SUB" | "DEC"): string {
  if (method === "KO/TKO") return "var(--color-ko)";
  if (method === "SUB") return "var(--color-sub)";
  return "var(--color-dec)";
}

export function EgoNetworkSvg({
  fighter,
  neighbors,
  onSelectOpponent,
}: {
  fighter: FighterRecord;
  neighbors: EgoNeighborDTO[];
  onSelectOpponent: (u: number) => void;
}) {
  const shown = neighbors.slice(0, 12);
  const cx = 290;
  const cy = 225;
  const rx = 185;
  const ry = 152;
  const totalW = 580;
  const totalH = 450;

  return (
    <div className="ego-frame">
      <svg
        viewBox={`0 0 ${totalW} ${totalH}`}
        className="chart-svg"
        role="img"
        aria-label={`Directed fight ego-network for ${fighter.name} showing ${shown.length} most recent opponents`}
      >
        <defs>
          <marker
            id="arrow-ko"
            viewBox="0 0 10 10"
            refX="8"
            refY="5"
            markerWidth="6"
            markerHeight="6"
            orient="auto-start-reverse"
          >
            <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--color-ko)" />
          </marker>
          <marker
            id="arrow-sub"
            viewBox="0 0 10 10"
            refX="8"
            refY="5"
            markerWidth="6"
            markerHeight="6"
            orient="auto-start-reverse"
          >
            <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--color-sub)" />
          </marker>
          <marker
            id="arrow-dec"
            viewBox="0 0 10 10"
            refX="8"
            refY="5"
            markerWidth="6"
            markerHeight="6"
            orient="auto-start-reverse"
          >
            <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--color-dec)" />
          </marker>
        </defs>

        <circle
          cx={cx}
          cy={cy}
          r={156}
          fill="none"
          stroke="var(--color-rule)"
          strokeWidth={1}
          strokeDasharray="4 4"
        />

        {shown.map((nb, idx) => {
          const angle = (idx / Math.max(shown.length, 1)) * Math.PI * 2 - Math.PI / 2;
          const nx = cx + rx * Math.cos(angle);
          const ny = cy + ry * Math.sin(angle);

          const dx = nx - cx;
          const dy = ny - cy;
          const dist = Math.hypot(dx, dy) || 1;
          const ux = dx / dist;
          const uy = dy / dist;

          const cPad = 36;
          const oPad = 24;

          return (
            <g key={nb.opponentU}>
              {nb.bouts.map((b, bIdx) => {
                const startX = b.result === "WIN" ? cx + ux * cPad : nx - ux * oPad;
                const startY = b.result === "WIN" ? cy + uy * cPad : ny - uy * oPad;
                const endX = b.result === "WIN" ? nx - ux * oPad : cx + ux * cPad;
                const endY = b.result === "WIN" ? ny - uy * oPad : cy + uy * cPad;

                const offset = nb.bouts.length > 1 ? (bIdx - (nb.bouts.length - 1) / 2) * 24 : 0;
                const mx = (startX + endX) / 2 - uy * offset;
                const my = (startY + endY) / 2 + ux * offset;
                const markerId =
                  b.method === "KO/TKO" ? "url(#arrow-ko)" : b.method === "SUB" ? "url(#arrow-sub)" : "url(#arrow-dec)";

                return (
                  <path
                    key={`${nb.opponentU}-${bIdx}`}
                    d={`M ${startX.toFixed(1)} ${startY.toFixed(1)} Q ${mx.toFixed(1)} ${my.toFixed(1)} ${endX.toFixed(1)} ${endY.toFixed(1)}`}
                    fill="none"
                    stroke={edgeColor(b.method)}
                    strokeWidth={b.result === "WIN" ? 2 : 1.5}
                    strokeDasharray={b.result === "LOSS" ? "5 3" : undefined}
                    markerEnd={markerId}
                  />
                );
              })}

              <g
                onClick={() => onSelectOpponent(nb.opponentU)}
                style={{ cursor: "pointer" }}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    onSelectOpponent(nb.opponentU);
                  }
                }}
              >
                <circle
                  cx={nx}
                  cy={ny}
                  r={18}
                  fill="var(--color-paper-2)"
                  stroke="var(--color-ink)"
                  strokeWidth={1.2}
                />
                <text
                  x={nx}
                  y={ny + 3}
                  textAnchor="middle"
                  fill="var(--color-ink)"
                  fontSize="9"
                  fontFamily="var(--font-outlier)"
                >
                  {nb.opponentName
                    .split(" ")
                    .map((w) => w[0])
                    .join("")
                    .slice(0, 2)
                    .toUpperCase()}
                </text>
                <text
                  x={nx}
                  y={ny + (Math.sin(angle) >= 0 ? 31 : -24)}
                  textAnchor="middle"
                  fill="var(--color-ink)"
                  fontSize="10"
                  fontWeight={600}
                  fontFamily="var(--font-body)"
                >
                  {nb.opponentName.length > 18 ? `${nb.opponentName.slice(0, 17)}...` : nb.opponentName}
                </text>
              </g>
            </g>
          );
        })}

        <circle
          cx={cx}
          cy={cy}
          r={34}
          fill="var(--color-ink)"
          stroke="var(--color-accent)"
          strokeWidth={3}
        />
        <text
          x={cx}
          y={cy - 2}
          textAnchor="middle"
          fill="var(--color-paper-2)"
          fontSize="11"
          fontWeight={700}
          fontFamily="var(--font-display)"
        >
          {fighter.name.split(" ").slice(-1)[0]?.toUpperCase().slice(0, 11)}
        </text>
        <text
          x={cx}
          y={cy + 13}
          textAnchor="middle"
          fill="var(--color-paper-3)"
          fontSize="9"
          fontFamily="var(--font-outlier)"
        >
          {fighter.n_fights} bouts
        </text>
      </svg>

      <div className="row-between" style={{ padding: "var(--space-xs) var(--space-sm)" }}>
        <div className="prob-legend" style={{ fontSize: "var(--text-xs)" }}>
          <span className="legend-item">
            <span className="swatch swatch-ko" />
            <span>KO/TKO</span>
          </span>
          <span className="legend-item">
            <span className="swatch swatch-sub" />
            <span>Submission</span>
          </span>
          <span className="legend-item">
            <span className="swatch swatch-dec" />
            <span>Decision</span>
          </span>
        </div>
        <span className="muted-text" style={{ fontSize: "var(--text-xs)" }}>
          Solid arrow = win, dashed = loss, click node to inspect
        </span>
      </div>
    </div>
  );
}
