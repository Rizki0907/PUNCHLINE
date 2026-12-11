"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import type { MatchupPrediction } from "@/lib/types";
import {
  getCachedPrediction,
  getCachedRoster,
  loadFullRoster,
  setCachedPrediction,
} from "@/lib/rosterClient";
import { ProbBar } from "./ProbBar";

export interface FighterOption {
  u: number;
  name: string;
  div: string;
  div_id: number;
  style: string;
  n_fights: number;
  pr_dom: number;
}

export interface ScoutPreset {
  label: string;
  uA: number;
  uB: number;
  divId: number;
}

function FighterPicker({
  id,
  label,
  selected,
  options,
  onSelect,
}: {
  id: string;
  label: string;
  selected: FighterOption;
  options: FighterOption[];
  onSelect: (opt: FighterOption) => void;
}) {
  const [query, setQuery] = useState(selected.name);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    setQuery(selected.name);
  }, [selected.name]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q || q === selected.name.toLowerCase()) {
      return options.slice(0, 14);
    }
    const starts: FighterOption[] = [];
    const contains: FighterOption[] = [];
    for (const o of options) {
      const nl = o.name.toLowerCase();
      if (nl.startsWith(q)) starts.push(o);
      else if (nl.includes(q)) contains.push(o);
      if (starts.length + contains.length >= 16) break;
    }
    return [...starts, ...contains].slice(0, 14);
  }, [query, options, selected.name]);

  return (
    <div className="search-box">
      <label htmlFor={id} className="field-label">
        {label}
      </label>
      <input
        id={id}
        type="text"
        className="field-input"
        value={query}
        autoComplete="off"
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 160)}
        onChange={(e) => {
          setQuery(e.target.value);
          setOpen(true);
        }}
        placeholder="Search fighter name…"
      />
      {open && filtered.length > 0 ? (
        <div className="search-dropdown" role="listbox" aria-label={label}>
          {filtered.map((opt) => (
            <button
              key={opt.u}
              type="button"
              className="search-option"
              role="option"
              aria-selected={opt.u === selected.u}
              onMouseDown={(e) => {
                e.preventDefault();
                onSelect(opt);
                setQuery(opt.name);
                setOpen(false);
              }}
            >
              <span>{opt.name}</span>
              <span className="muted-text num" style={{ fontSize: "var(--text-xs)" }}>
                {opt.div} ({opt.n_fights})
              </span>
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

function callBadge(call: string): string {
  if (call === "KO/TKO") return "badge badge-ko";
  if (call === "SUB") return "badge badge-sub";
  return "badge badge-dec";
}

export function ScoutWorkbench({
  initialPrediction,
  initialFighters,
  divisions,
  presets,
}: {
  initialPrediction: MatchupPrediction;
  initialFighters: FighterOption[];
  divisions: string[];
  presets: ScoutPreset[];
}) {
  const searchParams = useSearchParams();
  const [fighters, setFighters] = useState<FighterOption[]>(
    () => getCachedRoster() ?? initialFighters
  );
  const [pred, setPred] = useState<MatchupPrediction>(initialPrediction);
  const [uA, setUA] = useState<number>(initialPrediction.fighterA.u);
  const [uB, setUB] = useState<number>(initialPrediction.fighterB.u);
  const [divId, setDivId] = useState<number>(initialPrediction.fighterA.div_id);
  const [isMainEvent, setIsMainEvent] = useState<boolean>(initialPrediction.context.isMainEvent);
  const [isApex, setIsApex] = useState<boolean>(initialPrediction.context.isApex);
  const [isPpv, setIsPpv] = useState<boolean>(initialPrediction.context.isPpv);
  const [isHighAltitude, setIsHighAltitude] = useState<boolean>(
    initialPrediction.context.isHighAltitude
  );
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [liveSwapDelta, setLiveSwapDelta] = useState<number | null>(null);
  const appliedParamsRef = useRef(false);

  useEffect(() => {
    setCachedPrediction(
      initialPrediction.fighterA.u,
      initialPrediction.fighterB.u,
      initialPrediction.fighterA.div_id,
      initialPrediction.context,
      initialPrediction
    );
    let mounted = true;
    void loadFullRoster().then((all) => {
      if (mounted && all.length > 0) setFighters(all);
    });
    return () => {
      mounted = false;
    };
  }, [initialPrediction]);

  const fighterMap = useMemo(() => {
    const m = new Map<number, FighterOption>();
    for (const f of fighters) m.set(f.u, f);
    if (!m.has(pred.fighterA.u)) {
      m.set(pred.fighterA.u, {
        u: pred.fighterA.u,
        name: pred.fighterA.name,
        div: pred.fighterA.div,
        div_id: pred.fighterA.div_id,
        style: pred.fighterA.style,
        n_fights: pred.fighterA.n_fights,
        pr_dom: pred.fighterA.pr_dom,
      });
    }
    if (!m.has(pred.fighterB.u)) {
      m.set(pred.fighterB.u, {
        u: pred.fighterB.u,
        name: pred.fighterB.name,
        div: pred.fighterB.div,
        div_id: pred.fighterB.div_id,
        style: pred.fighterB.style,
        n_fights: pred.fighterB.n_fights,
        pr_dom: pred.fighterB.pr_dom,
      });
    }
    return m;
  }, [fighters, pred]);

  const optA = fighterMap.get(uA) ?? fighters[0];
  const optB = fighterMap.get(uB) ?? fighters[1];

  async function fetchPrediction(
    nextA: number,
    nextB: number,
    nextDiv: number,
    ctx: { isMainEvent: boolean; isApex: boolean; isPpv: boolean; isHighAltitude: boolean },
    comparePrev?: MatchupPrediction
  ) {
    if (nextA === nextB) {
      setErrorMsg("Select two distinct fighters.");
      return;
    }
    setErrorMsg(null);

    if (!comparePrev) {
      const cached = getCachedPrediction(nextA, nextB, nextDiv, ctx);
      if (cached) {
        setLiveSwapDelta(null);
        setPred(cached);
        return;
      }
    }

    setLoading(true);
    try {
      const res = await fetch("/api/predict", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          uA: nextA,
          uB: nextB,
          divId: nextDiv,
          ...ctx,
        }),
      });
      const payload = await res.json();
      if (!res.ok) {
        setErrorMsg(payload.error || "Prediction failed.");
        return;
      }
      const nextPred = payload as MatchupPrediction;
      setCachedPrediction(nextA, nextB, nextDiv, ctx, nextPred);
      if (comparePrev) {
        const diff = Math.max(
          Math.abs(nextPred.models.metaStacker.ko - comparePrev.models.metaStacker.ko),
          Math.abs(nextPred.models.metaStacker.sub - comparePrev.models.metaStacker.sub),
          Math.abs(nextPred.models.metaStacker.dec - comparePrev.models.metaStacker.dec)
        );
        setLiveSwapDelta(diff);
      } else {
        setLiveSwapDelta(null);
      }
      setPred(nextPred);
    } catch {
      setErrorMsg("Unable to reach prediction endpoint.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (appliedParamsRef.current) return;
    const aStr = searchParams.get("a");
    const bStr = searchParams.get("b");
    if (aStr === null || bStr === null) return;
    const pA = Number(aStr);
    const pB = Number(bStr);
    if (!Number.isInteger(pA) || !Number.isInteger(pB) || pA === pB || pA < 0 || pB < 0) return;
    appliedParamsRef.current = true;
    if (pA === initialPrediction.fighterA.u && pB === initialPrediction.fighterB.u) return;
    setUA(pA);
    setUB(pB);
    const knownA = fighterMap.get(pA);
    const nextDiv = knownA?.div_id ?? divId;
    setDivId(nextDiv);
    void fetchPrediction(pA, pB, nextDiv, {
      isMainEvent: true,
      isApex: false,
      isPpv: true,
      isHighAltitude: false,
    });
  }, [searchParams, initialPrediction, fighterMap, divId]);

  function handleSwap() {
    const prev = pred;
    const nextA = uB;
    const nextB = uA;
    setUA(nextA);
    setUB(nextB);
    setLiveSwapDelta(0);
    setPred({
      ...prev,
      fighterA: prev.fighterB,
      fighterB: prev.fighterA,
    });
    void fetchPrediction(
      nextA,
      nextB,
      divId,
      { isMainEvent, isApex, isPpv, isHighAltitude },
      prev
    );
  }

  function handlePreset(p: ScoutPreset) {
    setUA(p.uA);
    setUB(p.uB);
    setDivId(p.divId);
    setIsMainEvent(true);
    setIsApex(false);
    setIsPpv(true);
    setIsHighAltitude(false);
    void fetchPrediction(p.uA, p.uB, p.divId, {
      isMainEvent: true,
      isApex: false,
      isPpv: true,
      isHighAltitude: false,
    });
  }

  const fA = pred.fighterA;
  const fB = pred.fighterB;
  const ms = pred.models.metaStacker;

  const tapeRows = [
    { label: "Height (cm)", a: fA.hgt.toFixed(1), b: fB.hgt.toFixed(1) },
    { label: "Reach (cm)", a: fA.rch.toFixed(1), b: fB.rch.toFixed(1) },
    {
      label: "Ape index (cm)",
      a: `${fA.ape >= 0 ? "+" : ""}${fA.ape.toFixed(1)}`,
      b: `${fB.ape >= 0 ? "+" : ""}${fB.ape.toFixed(1)}`,
    },
    { label: "UFC bouts", a: String(fA.n_fights), b: String(fB.n_fights) },
    { label: "Win rate", a: `${(fA.win_rate * 100).toFixed(1)}%`, b: `${(fB.win_rate * 100).toFixed(1)}%` },
    { label: "Dominance PageRank", a: fA.pr_dom.toFixed(5), b: fB.pr_dom.toFixed(5) },
    { label: "Sig. strikes / min", a: fA.stats.sig_pm.toFixed(2), b: fB.stats.sig_pm.toFixed(2) },
    { label: "Takedowns / 15m", a: (fA.stats.td_pm * 15).toFixed(2), b: (fB.stats.td_pm * 15).toFixed(2) },
    { label: "Control time share", a: `${(fA.stats.ctrl_share * 100).toFixed(1)}%`, b: `${(fB.stats.ctrl_share * 100).toFixed(1)}%` },
    {
      label: "KO / SUB win rate",
      a: `${(fA.stats.ko_win_rate * 100).toFixed(0)}% / ${(fA.stats.sub_win_rate * 100).toFixed(0)}%`,
      b: `${(fB.stats.ko_win_rate * 100).toFixed(0)}% / ${(fB.stats.sub_win_rate * 100).toFixed(0)}%`,
    },
  ];

  const askHref = `/assistant?a=${fA.u}&b=${fB.u}&q=${encodeURIComponent(
    `Analyze the style clash and predicted finish probabilities for ${fA.name} vs ${fB.name}.`
  )}`;

  return (
    <div className="stack-lg">
      <div className="sheet stack-md">
        <div className="row-between">
          <h2 className="sub-title">Configure matchup</h2>
          <div className="prompt-chips">
            {presets.map((p) => (
              <button
                key={p.label}
                type="button"
                className="chip chip-btn"
                aria-pressed={
                  (uA === p.uA && uB === p.uB) || (uA === p.uB && uB === p.uA)
                }
                onClick={() => handlePreset(p)}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        <div className="scout-controls">
          <FighterPicker
            id="fighter-a-input"
            label="Fighter A"
            selected={optA}
            options={fighters}
            onSelect={(opt) => {
              setUA(opt.u);
              setDivId(opt.div_id);
              void fetchPrediction(opt.u, uB, opt.div_id, {
                isMainEvent,
                isApex,
                isPpv,
                isHighAltitude,
              });
            }}
          />

          <button
            type="button"
            className="btn btn-secondary"
            onClick={handleSwap}
            disabled={loading}
            title="Swap Fighter A and Fighter B to verify exact order invariance"
          >
            Swap A and B
          </button>

          <FighterPicker
            id="fighter-b-input"
            label="Fighter B"
            selected={optB}
            options={fighters}
            onSelect={(opt) => {
              setUB(opt.u);
              void fetchPrediction(uA, opt.u, divId, {
                isMainEvent,
                isApex,
                isPpv,
                isHighAltitude,
              });
            }}
          />
        </div>

        <div className="toggle-row">
          <div style={{ minWidth: "220px" }}>
            <label htmlFor="division-select" className="field-label">
              Weight division
            </label>
            <select
              id="division-select"
              className="field-select"
              value={divId}
              onChange={(e) => {
                const nextDiv = Number(e.target.value);
                setDivId(nextDiv);
                void fetchPrediction(uA, uB, nextDiv, {
                  isMainEvent,
                  isApex,
                  isPpv,
                  isHighAltitude,
                });
              }}
            >
              {divisions.map((d, idx) => (
                <option key={d} value={idx}>
                  {d}
                </option>
              ))}
            </select>
          </div>

          <label className="checkbox-label">
            <input
              type="checkbox"
              checked={isMainEvent}
              onChange={(e) => {
                const v = e.target.checked;
                setIsMainEvent(v);
                void fetchPrediction(uA, uB, divId, {
                  isMainEvent: v,
                  isApex,
                  isPpv,
                  isHighAltitude,
                });
              }}
            />
            <span>5-round main event</span>
          </label>

          <label className="checkbox-label">
            <input
              type="checkbox"
              checked={isPpv}
              onChange={(e) => {
                const v = e.target.checked;
                setIsPpv(v);
                void fetchPrediction(uA, uB, divId, {
                  isMainEvent,
                  isApex,
                  isPpv: v,
                  isHighAltitude,
                });
              }}
            />
            <span>PPV numbered card</span>
          </label>

          <label className="checkbox-label">
            <input
              type="checkbox"
              checked={isApex}
              onChange={(e) => {
                const v = e.target.checked;
                setIsApex(v);
                void fetchPrediction(uA, uB, divId, {
                  isMainEvent,
                  isApex: v,
                  isPpv,
                  isHighAltitude,
                });
              }}
            />
            <span>UFC Apex small cage</span>
          </label>

          <label className="checkbox-label">
            <input
              type="checkbox"
              checked={isHighAltitude}
              onChange={(e) => {
                const v = e.target.checked;
                setIsHighAltitude(v);
                void fetchPrediction(uA, uB, divId, {
                  isMainEvent,
                  isApex,
                  isPpv,
                  isHighAltitude: v,
                });
              }}
            />
            <span>High altitude venue</span>
          </label>
        </div>

        {errorMsg ? (
          <p style={{ color: "var(--color-error)", fontSize: "var(--text-sm)" }}>{errorMsg}</p>
        ) : null}
      </div>

      <div className="split-2">
        <div className="sheet stack-md" aria-live="polite">
          <div className="row-between rule-bottom">
            <div className="stack-sm" style={{ gap: "var(--space-3xs)" }}>
              <span className="muted-text">
                {pred.division} ({pred.context.isMainEvent ? "5-round main event" : "3-round bout"})
              </span>
              <div className="matchup-names">
                <span className="fighter-heading">{fA.name}</span>
                <span className="vs-tag">vs</span>
                <span className="fighter-heading">{fB.name}</span>
              </div>
            </div>
            <span className={callBadge(ms.call)}>Primary call: {ms.call}</span>
          </div>

          <ProbBar probs={ms} label="Hybrid Meta-Stacker (primary calibrated model)" showLegend />

          <div className="rule-top stack-md">
            <div className="row-between">
              <h3 className="sub-title">Per-architecture breakdown</h3>
              <span className="badge badge-pass num">
                Symmetry error {(liveSwapDelta ?? pred.symmetryError).toExponential(2)}
              </span>
            </div>
            <ProbBar probs={pred.models.graphEnsemble} label="Graph Ensemble (R-GCN + GraphSAGE + HGT)" />
            <ProbBar probs={pred.models.rgcn} label="R-GCN (relation-weighted, 2 layers)" />
            <ProbBar probs={pred.models.graphsage} label="GraphSAGE (3 layers, mean aggregation)" />
            <ProbBar probs={pred.models.hgt} label="HGT (4-head relational attention)" />
            <ProbBar probs={pred.models.xgboost} label="XGBoost (point-in-time tabular baseline)" />
          </div>

          <div className="rule-top row-between">
            <span className="muted-text num">
              Live server inference {pred.latencyMs.toFixed(1)} ms ({loading ? "updating" : "ready"})
            </span>
            <Link href={askHref} prefetch={true} className="btn btn-primary btn-compact">
              Ask RAG Assistant about this matchup
            </Link>
          </div>
        </div>

        <div className="sheet stack-md">
          <div className="stack-sm rule-bottom">
            <h3 className="sub-title">Symmetric tale of the tape</h3>
            <div className="row-between muted-text" style={{ fontSize: "var(--text-xs)" }}>
              <span>{fA.name} ({fA.stance})</span>
              <span>{fB.name} ({fB.stance})</span>
            </div>
            <div>
              {tapeRows.map((row) => (
                <div key={row.label} className="tape-row">
                  <span className="num">{row.a}</span>
                  <span className="tape-metric">{row.label}</span>
                  <span className="num tape-right">{row.b}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="stack-sm rule-bottom">
            <h3 className="sub-title">GMM style-clash context</h3>
            <p className="muted-text">
              {fA.name}: {fA.style}. {fB.name}: {fB.style}. Soft style cosine similarity{" "}
              <span className="num">{pred.styleCosine.toFixed(3)}</span>.
            </p>
            {pred.styleClash ? (
              <dl className="fact-list">
                <div className="fact-item">
                  <dt>Historical KO/TKO lift (n = {pred.styleClash.nFights})</dt>
                  <dd className="num">
                    {pred.styleClash.koLift.toFixed(2)}x (q = {pred.styleClash.koQ.toFixed(3)})
                  </dd>
                </div>
                <div className="fact-item">
                  <dt>Historical Submission lift</dt>
                  <dd className="num">
                    {pred.styleClash.subLift.toFixed(2)}x (q = {pred.styleClash.subQ.toFixed(3)})
                  </dd>
                </div>
                <div className="fact-item">
                  <dt>Historical Decision lift</dt>
                  <dd className="num">
                    {pred.styleClash.decLift.toFixed(2)}x (q = {pred.styleClash.decQ.toFixed(3)})
                  </dd>
                </div>
                <div className="fact-item">
                  <dt>Head-to-head rematch history</dt>
                  <dd className="num">
                    {pred.rematchHistory.count === 0
                      ? "First meeting"
                      : `${pred.rematchHistory.count} prior (${pred.rematchHistory.previousFinishes.join(", ")})`}
                  </dd>
                </div>
              </dl>
            ) : null}
          </div>

          <div className="row-between">
            <Link href={`/fighters?u=${fA.u}`} prefetch={true} className="btn btn-secondary btn-compact">
              Inspect {fA.name}
            </Link>
            <Link href={`/fighters?u=${fB.u}`} prefetch={true} className="btn btn-secondary btn-compact">
              Inspect {fB.name}
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
