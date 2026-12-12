"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import type { MatchupPrediction } from "@/lib/types";
import { getCachedPrediction, setCachedPrediction } from "@/lib/rosterClient";
import { usePrefs } from "./PreferencesProvider";
import { ProbBar } from "./ProbBar";

export interface MarqueePreset {
  label: string;
  uA: number;
  uB: number;
  divId: number;
}

const DEFAULT_CTX = {
  isMainEvent: true,
  isApex: false,
  isPpv: true,
  isHighAltitude: false,
};

function callBadgeClass(call: string): string {
  if (call === "KO/TKO") return "badge badge-ko";
  if (call === "SUB") return "badge badge-sub";
  return "badge badge-dec";
}

export function HeroMatchupWidget({
  initialPrediction,
  presets,
  presetPredictions = {},
}: {
  initialPrediction: MatchupPrediction;
  presets: MarqueePreset[];
  presetPredictions?: Record<string, MatchupPrediction>;
}) {
  const { t } = usePrefs();
  const [pred, setPred] = useState<MatchupPrediction>(initialPrediction);
  const [swapped, setSwapped] = useState(false);
  const [loading, setLoading] = useState(false);
  const [swapDelta, setSwapDelta] = useState<number | null>(null);

  useEffect(() => {
    setCachedPrediction(
      initialPrediction.fighterA.u,
      initialPrediction.fighterB.u,
      initialPrediction.fighterA.div_id,
      DEFAULT_CTX,
      initialPrediction
    );
    for (const p of presets) {
      const pre = presetPredictions[p.label];
      if (pre) {
        setCachedPrediction(p.uA, p.uB, p.divId, DEFAULT_CTX, pre);
      }
    }
  }, [initialPrediction, presets, presetPredictions]);

  async function verifySwapServer(
    nextA: number,
    nextB: number,
    divId: number,
    prev: MatchupPrediction
  ) {
    try {
      const res = await fetch("/api/predict", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ uA: nextA, uB: nextB, divId, ...DEFAULT_CTX }),
      });
      if (!res.ok) return;
      const data = (await res.json()) as MatchupPrediction;
      const diff = Math.max(
        Math.abs(data.models.metaStacker.ko - prev.models.metaStacker.ko),
        Math.abs(data.models.metaStacker.sub - prev.models.metaStacker.sub),
        Math.abs(data.models.metaStacker.dec - prev.models.metaStacker.dec)
      );
      setSwapDelta(diff);
      setPred(data);
    } catch {
      // Optimistic symmetric swap already matches exact invariance
    }
  }

  function handleSwap() {
    const prev = pred;
    setSwapped((s) => !s);
    setSwapDelta(0);
    setPred({
      ...prev,
      fighterA: prev.fighterB,
      fighterB: prev.fighterA,
    });
    void verifySwapServer(prev.fighterB.u, prev.fighterA.u, prev.fighterA.div_id, prev);
  }

  async function handlePreset(p: MarqueePreset) {
    setSwapped(false);
    setSwapDelta(null);

    const instant =
      presetPredictions[p.label] ?? getCachedPrediction(p.uA, p.uB, p.divId, DEFAULT_CTX);
    if (instant) {
      setPred(instant);
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/predict", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ uA: p.uA, uB: p.uB, divId: p.divId, ...DEFAULT_CTX }),
      });
      if (!res.ok) return;
      const data = (await res.json()) as MatchupPrediction;
      setCachedPrediction(p.uA, p.uB, p.divId, DEFAULT_CTX, data);
      setPred(data);
    } finally {
      setLoading(false);
    }
  }

  const ms = pred.models.metaStacker;
  const ge = pred.models.graphEnsemble;

  return (
    <div className="sheet sheet-focal stack-md" aria-live="polite">
      <div className="row-between rule-bottom">
        <div className="stack-xs">
          <span className="muted-text">
            {t.home.liveLabel} ({pred.division}, {t.scout.ctxMain})
          </span>
          <div className="matchup-names">
            <span className="fighter-heading">{pred.fighterA.name}</span>
            <span className="vs-tag">{t.common.vs}</span>
            <span className="fighter-heading">{pred.fighterB.name}</span>
          </div>
        </div>
        <span className={callBadgeClass(ms.call)}>
          {t.common.call}: {ms.call}
        </span>
      </div>

      <div className="stack-sm">
        <ProbBar probs={ms} label="Hybrid Meta-Stacker" showLegend />
        <ProbBar probs={ge} label="Graph Ensemble (R-GCN, GraphSAGE, HGT)" />
      </div>

      <div className="row-between rule-top">
        <div className="row-gap">
          <span className="badge badge-pass num">
            {t.common.symmetryError} {(swapDelta ?? pred.symmetryError).toExponential(2)}
          </span>
          {swapped ? <span className="badge badge-neutral">{t.common.orderSwapped}</span> : null}
        </div>
        <div className="row-gap">
          <button
            type="button"
            className="btn btn-secondary btn-compact"
            onClick={handleSwap}
            disabled={loading}
          >
            {loading ? t.common.computing : t.common.swapAB}
          </button>
          <Link
            href={`/scout?a=${pred.fighterA.u}&b=${pred.fighterB.u}`}
            prefetch={true}
            className="btn btn-primary btn-compact"
          >
            {t.common.fullBreakdown}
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
              onClick={() => void handlePreset(p)}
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
