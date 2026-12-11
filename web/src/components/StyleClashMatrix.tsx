"use client";

import { useState } from "react";

export interface StyleClashRow {
  style_A: string;
  style_B: string;
  outcome: string;
  n_fight: number;
  rate_observed: number;
  rate_expected_null: number;
  lift: number;
  z: number;
  p: number;
  q_BH: number;
}

const STYLE_ORDER = [
  { key: "S0: sub attempts + SUB wins", short: "S0 Sub specialist" },
  { key: "S1: KO wins + knockdowns", short: "S1 KO power" },
  { key: "S2: takedowns + positional control", short: "S2 Control wrestler" },
  { key: "S3: DEC wins + striking volume", short: "S3 Point striker" },
  { key: "S4: striking volume + KO wins", short: "S4 Volume striker" },
  { key: "S5: takedowns + positional control + DEC wins", short: "S5 Grinder DEC" },
];

const OUTCOMES = [
  { id: "KO/TKO", label: "KO/TKO lift" },
  { id: "SUB", label: "Submission lift" },
  { id: "DEC", label: "Decision lift" },
];

function heatClass(lift: number): string {
  if (lift >= 1.2) return "heat-cell-pos-strong";
  if (lift >= 1.07) return "heat-cell-pos";
  if (lift <= 0.72) return "heat-cell-neg-strong";
  if (lift <= 0.92) return "heat-cell-neg";
  return "heat-cell-neutral";
}

export function StyleClashMatrix({ rows }: { rows: StyleClashRow[] }) {
  const [outcome, setOutcome] = useState<string>("SUB");
  const [selected, setSelected] = useState<StyleClashRow | null>(() => {
    return (
      rows.find(
        (r) =>
          r.outcome === "SUB" &&
          r.style_A === "S0: sub attempts + SUB wins" &&
          r.style_B === "S0: sub attempts + SUB wins"
      ) ?? null
    );
  });

  function findRow(a: string, b: string, out: string): StyleClashRow | undefined {
    return rows.find(
      (r) =>
        r.outcome === out &&
        ((r.style_A === a && r.style_B === b) || (r.style_A === b && r.style_B === a))
    );
  }

  return (
    <div className="stack-md">
      <div className="row-between">
        <div className="prompt-chips" role="group" aria-label="Finish method selector">
          {OUTCOMES.map((o) => (
            <button
              key={o.id}
              type="button"
              className="chip chip-btn"
              aria-pressed={outcome === o.id}
              onClick={() => {
                setOutcome(o.id);
                const next = rows.find((r) => r.outcome === o.id && r.q_BH < 0.05) ?? null;
                setSelected(next);
              }}
            >
              {o.label}
            </button>
          ))}
        </div>
        <span className="muted-text">Asterisk marks BH-adjusted q below 0.05 (12 of 63 tests)</span>
      </div>

      <div className="data-table-wrap">
        <table className="heatmap-table">
          <thead>
            <tr>
              <th style={{ textAlign: "left" }}>Style archetype</th>
              {STYLE_ORDER.map((s) => (
                <th key={s.key}>{s.short.split(" ")[0]}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {STYLE_ORDER.map((rowS) => (
              <tr key={rowS.key}>
                <th style={{ textAlign: "left", whiteSpace: "nowrap" }}>{rowS.short}</th>
                {STYLE_ORDER.map((colS) => {
                  const cell = findRow(rowS.key, colS.key, outcome);
                  if (!cell) {
                    return <td key={colS.key} className="heat-cell-neutral">-</td>;
                  }
                  const sig = cell.q_BH < 0.05;
                  return (
                    <td key={colS.key} className={heatClass(cell.lift)}>
                      <button
                        type="button"
                        onClick={() => setSelected(cell)}
                        style={{
                          width: "100%",
                          border: "none",
                          background: "transparent",
                          color: "inherit",
                          cursor: "pointer",
                          padding: "var(--space-2xs)",
                          fontFamily: "var(--font-outlier)",
                          fontVariantNumeric: "tabular-nums",
                        }}
                        aria-label={`${rowS.short} versus ${colS.short}, lift ${cell.lift.toFixed(2)}x`}
                      >
                        {cell.lift.toFixed(2)}x{sig ? "*" : ""}
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {selected ? (
        <div className="well row-between">
          <div className="stack-sm" style={{ gap: "var(--space-3xs)" }}>
            <strong style={{ fontSize: "var(--text-sm)" }}>
              {selected.style_A} vs {selected.style_B} ({selected.outcome})
            </strong>
            <span className="muted-text">
              Observed {(selected.rate_observed * 100).toFixed(1)}% vs division-stratified null {(selected.rate_expected_null * 100).toFixed(1)}% across {selected.n_fight} bouts
            </span>
          </div>
          <div className="row-between" style={{ gap: "var(--space-xs)" }}>
            <span className="badge badge-neutral num">Lift {selected.lift.toFixed(2)}x</span>
            <span className={selected.q_BH < 0.05 ? "badge badge-ko num" : "badge badge-neutral num"}>
              q = {selected.q_BH.toFixed(4)}
            </span>
          </div>
        </div>
      ) : null}
    </div>
  );
}
