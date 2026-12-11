"use client";

import { useState } from "react";
import Link from "next/link";
import type { MatchupPrediction } from "@/lib/types";
import { ProbBar } from "./ProbBar";

export interface MarqueePreset {
  label: string;
  uA: number;
  uB: number;
  divId: number;
}

function callBadgeClass(call: string): string {
  if (call === "KO/TKO") return "badge badge-ko";
  if (call === "SUB") return "badge badge-sub";
  return "badge badge-dec";
}

export function HeroMatchupWidget({
  initialPrediction,
  presets,
}: {
  initialPrediction: MatchupPrediction;
  presets: MarqueePreset[];
}) {
  const [pred, setPred] = useState<MatchupPrediction>(initialPrediction);
  const [swapped, setSwapped] = useState(false);
  const [loading, setLoading] = useState(false);
  const [swapDelta, setSwapDelta] = useState<number | null>(null);

  async function runQuery(uA: number, uB: number, divId: number, prev?: MatchupPrediction) {
    setLoading(true);
    try {
      const res = await fetch("/api/predict", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          uA,
          uB,
          divId,
          isMainEvent: true,
          isApex: false,
          isPpv: true,
          isHighAltitude: false,
        }),
      });
      if (!res.ok) return;
      const data = (await res.json()) as MatchupPrediction;
      if (prev) {
        const diff = Math.max(
          Math.abs(data.models.metaStacker.ko - prev.models.metaStacker.ko),
          Math.abs(data.models.metaStacker.sub - prev.models.metaStacker.sub),
          Math.abs(data.models.metaStacker.dec - prev.models.metaStacker.dec)
        );
        setSwapDelta(diff);
      } else {
        setSwapDelta(null);
      }
      setPred(data);
    } finally {
      setLoading(false);
    }
  }

  function handleSwap() {
    const nextSwapped = !swapped;
    setSwapped(nextSwapped);
    void runQuery(pred.fighterB.u, pred.fighterA.u, pred.fighterA.div_id, pred);
  }

  function handlePreset(p: MarqueePreset) {
    setSwapped(false);
    void runQuery(p.uA, p.uB, p.divId);
  }

  const ms = pred.models.metaStacker;
  const ge = pred.models.graphEnsemble;

  return (
    <div className="sheet stack-md" aria-live="polite">
      <div className="row-between rule-bottom">
        <div className="stack-sm" style={{ gap: "var(--space-3xs)" }}>
          <span className="muted-text">Live symmetric forecast ({pred.division}, 5-round main event)</span>
          <div className="matchup-names">
            <span className="fighter-heading">{pred.fighterA.name}</span>
            <span className="vs-tag">vs</span>
            <span className="fighter-heading">{pred.fighterB.name}</span>
          </div>
        </div>
        <span className={callBadgeClass(ms.call)}>Call: {ms.call}</span>
      </div>

      <div className="stack-sm">
        <ProbBar probs={ms} label="Hybrid Meta-Stacker" showLegend />
        <ProbBar probs={ge} label="Graph Ensemble (R-GCN, GraphSAGE, HGT)" />
      </div>

      <div className="row-between rule-top">
        <div className="row-between" style={{ gap: "var(--space-xs)" }}>
          <span className="badge badge-pass num">
            Symmetry error {(swapDelta ?? pred.symmetryError).toExponential(2)}
          </span>
          {swapped ? <span className="badge badge-neutral">Order swapped (B vs A)</span> : null}
        </div>
        <div className="row-between" style={{ gap: "var(--space-xs)" }}>
          <button
            type="button"
            className="btn btn-secondary btn-compact"
            onClick={handleSwap}
            disabled={loading}
          >
            {loading ? "Computing…" : "Swap A and B"}
          </button>
          <Link
            href={`/scout?a=${pred.fighterA.u}&b=${pred.fighterB.u}`}
            className="btn btn-primary btn-compact"
          >
            Full breakdown
          </Link>
        </div>
      </div>

      <div className="prompt-chips">
        {presets.map((p) => {
          const active =
            (pred.fighterA.u === p.uA && pred.fighterB.u === p.uB) ||
            (pred.fighterA.u === p.uB && pred.fighterB.u === p.uA);
          return (
            <button
              key={p.label}
              type="button"
              className="chip chip-btn"
              aria-pressed={active}
              onClick={() => handlePreset(p)}
              disabled={loading}
            >
              {p.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
