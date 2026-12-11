export interface HgtAttentionRow {
  relation: string;
  source_type: string;
  attention_share: number;
  edge_share: number;
  lift: number;
}

export function HgtAttentionChart({ rows }: { rows: HgtAttentionRow[] }) {
  const sorted = [...rows].sort((a, b) => b.lift - a.lift);
  const rowH = 30;
  const padTop = 26;
  const padBottom = 26;
  const labelW = 132;
  const chartW = 360;
  const valW = 84;
  const totalW = labelW + chartW + valW;
  const totalH = padTop + sorted.length * rowH + padBottom;

  const maxLift = 1.55;
  const xFor = (v: number) => labelW + (v / maxLift) * chartW;
  const baseX = xFor(1.0);

  return (
    <svg
      viewBox={`0 0 ${totalW} ${totalH}`}
      className="chart-svg"
      role="img"
      aria-label="HGT relation-level attention lift relative to uniform 1.00x edge share baseline"
    >
      <text
        x={labelW}
        y={14}
        fill="var(--color-muted)"
        fontSize="11"
        fontFamily="var(--font-body)"
      >
        HGT attention lift (attention share divided by edge share)
      </text>

      {[0, 0.5, 1.0, 1.5].map((tick) => {
        const tx = xFor(tick);
        const isBase = tick === 1.0;
        return (
          <g key={tick}>
            <line
              x1={tx}
              y1={padTop - 4}
              x2={tx}
              y2={totalH - padBottom}
              stroke={isBase ? "var(--color-ink)" : "var(--color-rule)"}
              strokeWidth={isBase ? 1.5 : 1}
              strokeDasharray={isBase ? "4 3" : "2 3"}
            />
            <text
              x={tx}
              y={totalH - 6}
              textAnchor="middle"
              fill="var(--color-muted)"
              fontSize="10"
              fontFamily="var(--font-outlier)"
            >
              {tick.toFixed(1)}x
            </text>
          </g>
        );
      })}

      {sorted.map((row, idx) => {
        const y = padTop + idx * rowH;
        const barH = 16;
        const barY = y + (rowH - barH) / 2;
        const bw = Math.max(4, xFor(row.lift) - labelW);
        const isAttr = row.source_type !== "fighter";

        return (
          <g key={row.relation}>
            <text
              x={labelW - 10}
              y={y + rowH / 2 + 4}
              textAnchor="end"
              fill="var(--color-ink)"
              fontSize="11"
              fontFamily="var(--font-outlier)"
            >
              {row.relation}
            </text>
            <rect
              x={labelW}
              y={barY}
              width={bw}
              height={barH}
              rx={2}
              fill={isAttr ? "var(--color-accent)" : row.lift >= 0.9 ? "var(--color-sub)" : "var(--color-dec)"}
            />
            <text
              x={labelW + chartW + 8}
              y={y + rowH / 2 + 4}
              fill="var(--color-ink)"
              fontSize="11"
              fontFamily="var(--font-outlier)"
            >
              {row.lift.toFixed(2)}x
            </text>
          </g>
        );
      })}
      <text
        x={baseX + 4}
        y={padTop + 8}
        fill="var(--color-ink)"
        fontSize="10"
        fontFamily="var(--font-body)"
      >
        Uniform 1.0x
      </text>
    </svg>
  );
}
