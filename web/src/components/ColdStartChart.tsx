export interface ColdStartRow {
  min_experience: string;
  n_test: number;
  "macroF1_Division prior": number;
  macroF1_XGBoost: number;
  macroF1_HGT: number;
  "macroF1_Graph Ensemble": number;
}

const SERIES = [
  { key: "macroF1_HGT" as const, label: "HGT", color: "var(--color-accent)" },
  { key: "macroF1_Graph Ensemble" as const, label: "Graph Ensemble", color: "var(--color-sub)" },
  { key: "macroF1_XGBoost" as const, label: "XGBoost", color: "var(--color-ink)" },
  { key: "macroF1_Division prior" as const, label: "Division prior", color: "var(--color-muted)" },
];

export function ColdStartChart({ rows }: { rows: ColdStartRow[] }) {
  const padLeft = 46;
  const padRight = 18;
  const padTop = 34;
  const padBottom = 46;
  const totalW = 580;
  const totalH = 260;
  const plotW = totalW - padLeft - padRight;
  const plotH = totalH - padTop - padBottom;

  const minY = 0.25;
  const maxY = 0.54;
  const yFor = (v: number) => padTop + plotH - ((v - minY) / (maxY - minY)) * plotH;
  const groupW = plotW / rows.length;
  const barW = 18;
  const barGap = 4;

  return (
    <svg
      viewBox={`0 0 ${totalW} ${totalH}`}
      className="chart-svg"
      role="img"
      aria-label="Macro-F1 across fighter experience tiers comparing HGT, Graph Ensemble, XGBoost, and Division prior"
    >
      <g transform={`translate(${padLeft}, 14)`}>
        {SERIES.map((s, idx) => (
          <g key={s.label} transform={`translate(${idx * 130}, 0)`}>
            <rect x={0} y={-8} width={10} height={10} rx={2} fill={s.color} />
            <text x={14} y={1} fill="var(--color-ink-2)" fontSize="11" fontFamily="var(--font-body)">
              {s.label}
            </text>
          </g>
        ))}
      </g>

      {[0.3, 0.35, 0.4, 0.45, 0.5].map((tick) => {
        const ty = yFor(tick);
        return (
          <g key={tick}>
            <line
              x1={padLeft}
              y1={ty}
              x2={totalW - padRight}
              y2={ty}
              stroke="var(--color-rule)"
              strokeWidth={1}
            />
            <text
              x={padLeft - 8}
              y={ty + 4}
              textAnchor="end"
              fill="var(--color-muted)"
              fontSize="10"
              fontFamily="var(--font-outlier)"
            >
              {tick.toFixed(2)}
            </text>
          </g>
        );
      })}

      {rows.map((row, gIdx) => {
        const gCenter = padLeft + gIdx * groupW + groupW / 2;
        const startX = gCenter - (SERIES.length * barW + (SERIES.length - 1) * barGap) / 2;
        return (
          <g key={row.min_experience}>
            {SERIES.map((s, sIdx) => {
              const val = row[s.key];
              const x = startX + sIdx * (barW + barGap);
              const y = yFor(val);
              const h = Math.max(2, padTop + plotH - y);
              return (
                <g key={s.key}>
                  <rect x={x} y={y} width={barW} height={h} rx={2} fill={s.color} />
                  {sIdx === 0 || sIdx === 2 ? (
                    <text
                      x={x + barW / 2}
                      y={y - 4}
                      textAnchor="middle"
                      fill="var(--color-ink-2)"
                      fontSize="9"
                      fontFamily="var(--font-outlier)"
                    >
                      {val.toFixed(3)}
                    </text>
                  ) : null}
                </g>
              );
            })}
            <text
              x={gCenter}
              y={totalH - 22}
              textAnchor="middle"
              fill="var(--color-ink)"
              fontSize="11"
              fontFamily="var(--font-body)"
            >
              {row.min_experience}
            </text>
            <text
              x={gCenter}
              y={totalH - 8}
              textAnchor="middle"
              fill="var(--color-muted)"
              fontSize="10"
              fontFamily="var(--font-outlier)"
            >
              n = {row.n_test}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
