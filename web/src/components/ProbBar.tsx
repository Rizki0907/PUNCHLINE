"use client";

import type { ProbTriple } from "@/lib/types";
import { usePrefs } from "./PreferencesProvider";

export function ProbBar({
  probs,
  label,
  showLegend = false,
  multipliers,
  hideSummary = false,
}: {
  probs: ProbTriple;
  label?: string;
  showLegend?: boolean;
  multipliers?: [number, number, number];
  hideSummary?: boolean;
}) {
  const { t } = usePrefs();
  const koOrigPct = (probs.ko * 100).toFixed(1);
  const subOrigPct = (probs.sub * 100).toFixed(1);
  const decOrigPct = (probs.dec * 100).toFixed(1);

  const s0 = multipliers ? probs.ko * multipliers[0] : probs.ko;
  const s1 = multipliers ? probs.sub * multipliers[1] : probs.sub;
  const s2 = multipliers ? probs.dec * multipliers[2] : probs.dec;
  const tot = s0 + s1 + s2 || 1;
  const wKo = s0 / tot;
  const wSub = s1 / tot;
  const wDec = s2 / tot;

  const koOutPct = (wKo * 100).toFixed(1);
  const subOutPct = (wSub * 100).toFixed(1);
  const decOutPct = (wDec * 100).toFixed(1);

  return (
    <div className="stack-xs">
      {label ? (
        <div className="row-between">
          <span style={{ fontWeight: 600, fontSize: "var(--text-sm)" }}>{label}</span>
          {!hideSummary ? (
            <span className="num" style={{ fontSize: "var(--text-xs)", color: "var(--color-muted)" }}>
              KO {koOrigPct}% / SUB {subOrigPct}% / DEC {decOrigPct}% ({probs.call})
            </span>
          ) : null}
        </div>
      ) : null}
      <div
        className="prob-bar-track"
        style={{
          gridTemplateColumns: `${Math.max(wKo, 0.005)}fr ${Math.max(wSub, 0.005)}fr ${Math.max(wDec, 0.005)}fr`,
        }}
        role="img"
        aria-label={`${t.common.ko} ${koOutPct}%, ${t.common.sub} ${subOutPct}%, ${t.common.dec} ${decOutPct}%`}
      >
        <div className="prob-seg-ko" />
        <div className="prob-seg-sub" />
        <div className="prob-seg-dec" />
      </div>
      {showLegend ? (
        <div
          className="prob-legend"
          style={
            multipliers
              ? {
                  flexWrap: "nowrap",
                  justifyContent: "space-between",
                  gap: "8px",
                  fontSize: "0.75rem",
                  whiteSpace: "nowrap",
                }
              : undefined
          }
        >
          <span
            className="legend-item"
            style={
              probs.call === "KO/TKO"
                ? {
                    fontWeight: 800,
                    color: "var(--color-ink)",
                    backgroundColor: "var(--color-paper-3)",
                    padding: "2px 6px",
                    borderRadius: "4px",
                  }
                : undefined
            }
          >
            <span className="swatch swatch-ko" />
            <span style={probs.call === "KO/TKO" ? { fontWeight: 800 } : undefined}>
              {multipliers ? "KO" : t.common.ko}
            </span>
            <span className="num" style={probs.call === "KO/TKO" ? { fontWeight: 800 } : undefined}>
              {multipliers ? `${koOrigPct}% → ${koOutPct}%` : `${koOrigPct}%`}
            </span>
          </span>
          <span
            className="legend-item"
            style={
              probs.call === "SUB"
                ? {
                    fontWeight: 800,
                    color: "var(--color-ink)",
                    backgroundColor: "var(--color-paper-3)",
                    padding: "2px 6px",
                    borderRadius: "4px",
                  }
                : undefined
            }
          >
            <span className="swatch swatch-sub" />
            <span style={probs.call === "SUB" ? { fontWeight: 800 } : undefined}>
              {multipliers ? "SUB" : t.common.sub}
            </span>
            <span className="num" style={probs.call === "SUB" ? { fontWeight: 800 } : undefined}>
              {multipliers ? `${subOrigPct}% → ${subOutPct}%` : `${subOrigPct}%`}
            </span>
          </span>
          <span
            className="legend-item"
            style={
              probs.call === "DEC"
                ? {
                    fontWeight: 800,
                    color: "var(--color-ink)",
                    backgroundColor: "var(--color-paper-3)",
                    padding: "2px 6px",
                    borderRadius: "4px",
                  }
                : undefined
            }
          >
            <span className="swatch swatch-dec" />
            <span style={probs.call === "DEC" ? { fontWeight: 800 } : undefined}>
              {multipliers ? "DEC" : t.common.dec}
            </span>
            <span className="num" style={probs.call === "DEC" ? { fontWeight: 800 } : undefined}>
              {multipliers ? `${decOrigPct}% → ${decOutPct}%` : `${decOrigPct}%`}
            </span>
          </span>
        </div>
      ) : null}
    </div>
  );
}
