"use client";

import type { ProbTriple } from "@/lib/types";
import { usePrefs } from "./PreferencesProvider";

export function ProbBar({
  probs,
  label,
  showLegend = false,
}: {
  probs: ProbTriple;
  label?: string;
  showLegend?: boolean;
}) {
  const { t } = usePrefs();
  const koPct = (probs.ko * 100).toFixed(1);
  const subPct = (probs.sub * 100).toFixed(1);
  const decPct = (probs.dec * 100).toFixed(1);

  return (
    <div className="stack-xs">
      {label ? (
        <div className="row-between">
          <span style={{ fontWeight: 600, fontSize: "var(--text-sm)" }}>{label}</span>
          <span className="num" style={{ fontSize: "var(--text-xs)", color: "var(--color-muted)" }}>
            KO {koPct}% / SUB {subPct}% / DEC {decPct}% ({probs.call})
          </span>
        </div>
      ) : null}
      <div
        className="prob-bar-track"
        style={{
          gridTemplateColumns: `${Math.max(probs.ko, 0.005)}fr ${Math.max(probs.sub, 0.005)}fr ${Math.max(probs.dec, 0.005)}fr`,
        }}
        role="img"
        aria-label={`${t.common.ko} ${koPct}%, ${t.common.sub} ${subPct}%, ${t.common.dec} ${decPct}%`}
      >
        <div className="prob-seg-ko" />
        <div className="prob-seg-sub" />
        <div className="prob-seg-dec" />
      </div>
      {showLegend ? (
        <div className="prob-legend">
          <span className="legend-item">
            <span className="swatch swatch-ko" />
            <span>{t.common.ko}</span>
            <span className="num">{koPct}%</span>
          </span>
          <span className="legend-item">
            <span className="swatch swatch-sub" />
            <span>{t.common.sub}</span>
            <span className="num">{subPct}%</span>
          </span>
          <span className="legend-item">
            <span className="swatch swatch-dec" />
            <span>{t.common.dec}</span>
            <span className="num">{decPct}%</span>
          </span>
        </div>
      ) : null}
    </div>
  );
}
