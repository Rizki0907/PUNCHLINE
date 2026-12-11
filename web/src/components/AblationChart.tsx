export interface AblationRow {
  variant: string;
  test_macroF1_mean: number;
  test_macroF1_sd: number;
  test_bal_NLL: number;
  delta_vs_A0: number;
}

export function AblationChart({ rows }: { rows: AblationRow[] }) {
  const filtered = rows.filter((r) => !r.variant.startsWith("A0 "));
  const rowH = 26;
  const padTop = 26;
  const padBottom = 24;
  const labelW = 245;
  const chartW = 340;
  const valW = 75;
  const totalW = labelW + chartW + valW;
  const totalH = padTop + filtered.length * rowH + padBottom;

  const minD = -0.036;
  const maxD = 0.008;
  const xFor = (v: number) => labelW + ((v - minD) / (maxD - minD)) * chartW;
  const zeroX = xFor(0);

  return (
    <svg
      viewBox={`0 0 ${totalW} ${totalH}`}
      className="chart-svg"
      role="img"
      aria-label="Ablation study delta macro-F1 relative to full R-GCN A0 baseline across variants A1 through A16"
    >
      <text
        x={labelW}
        y={14}
        fill="var(--color-muted)"
        fontSize="11"
        fontFamily="var(--font-body)"
      >
        Macro-F1 delta vs A0 Full R-GCN (0.4380)
      </text>

      {[-0.03, -0.02, -0.01, 0].map((tick) => {
        const tx = xFor(tick);
        return (
          <g key={tick}>
            <line
              x1={tx}
              y1={padTop - 4}
              x2={tx}
              y2={totalH - padBottom}
              stroke={tick === 0 ? "var(--color-ink)" : "var(--color-rule)"}
              strokeWidth={tick === 0 ? 1.5 : 1}
              strokeDasharray={tick === 0 ? undefined : "3 3"}
            />
            <text
              x={tx}
              y={totalH - 6}
              textAnchor="middle"
              fill="var(--color-muted)"
              fontSize="10"
              fontFamily="var(--font-outlier)"
            >
              {tick === 0 ? "0.000" : tick.toFixed(2)}
            </text>
          </g>
        );
      })}

      {filtered.map((row, idx) => {
        const y = padTop + idx * rowH;
        const barH = 14;
        const barY = y + (rowH - barH) / 2;
        const xVal = xFor(row.delta_vs_A0);
        const bx = Math.min(zeroX, xVal);
        const bw = Math.max(2, Math.abs(xVal - zeroX));
        const shortName = row.variant.length > 34 ? `${row.variant.slice(0, 33)}...` : row.variant;
        const pos = row.delta_vs_A0 >= 0;

        return (
          <g key={row.variant}>
            <text
              x={labelW - 10}
              y={y + rowH / 2 + 4}
              textAnchor="end"
              fill="var(--color-ink-2)"
              fontSize="11"
              fontFamily="var(--font-body)"
            >
              {shortName}
            </text>
            <rect
              x={bx}
              y={barY}
              width={bw}
              height={barH}
              rx={2}
              fill={pos ? "var(--color-sub)" : "var(--color-accent)"}
            />
            <text
              x={labelW + chartW + 8}
              y={y + rowH / 2 + 4}
              fill="var(--color-ink)"
              fontSize="11"
              fontFamily="var(--font-outlier)"
            >
              {row.delta_vs_A0 >= 0 ? "+" : ""}
              {row.delta_vs_A0.toFixed(4)}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
