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
import { usePrefs } from "./PreferencesProvider";
import { PageHeader } from "./PageHeader";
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

type BacktestTuple = [
  string, number, number, number, string, string, number, number,
  number, number, number, number,
  number, number, number, number, number, number, number, number, number
];

interface BacktestBundle {
  divisions: string[];
  classes: string[];
  rows: BacktestTuple[];
}

let cachedBacktest: BacktestBundle | null = null;

function FighterPicker({
  id,
  label,
  selected,
  options,
  placeholder,
  onSelect,
}: {
  id: string;
  label: string;
  selected: FighterOption;
  options: FighterOption[];
  placeholder: string;
  onSelect: (opt: FighterOption) => void;
}) {
  const [query, setQuery] = useState(selected.name);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    setQuery(selected.name);
  }, [selected.name]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q || q === selected.name.toLowerCase()) return options.slice(0, 14);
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
        placeholder={placeholder}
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

const CLS_NAMES = ["KO/TKO", "SUB", "DEC"];

export function ScoutWorkbench({
  initialPrediction,
  presetPredictions,
  initialFighters,
  divisions,
  presets,
}: {
  initialPrediction: MatchupPrediction;
  presetPredictions: Record<string, MatchupPrediction>;
  initialFighters: FighterOption[];
  divisions: string[];
  presets: ScoutPreset[];
}) {
  const { t } = usePrefs();
  const searchParams = useSearchParams();

  const [tab, setTab] = useState<"sim" | "backtest" | "card">("sim");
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

  // Backtest state (lazy-loaded on tab click)
  const [btData, setBtData] = useState<BacktestBundle | null>(() => cachedBacktest);
  const [btLoading, setBtLoading] = useState(false);
  const [btSearch, setBtSearch] = useState("");
  const [btYear, setBtYear] = useState("ALL");
  const [btDiv, setBtDiv] = useState("ALL");
  const [btActual, setBtActual] = useState("ALL");
  const [btStatus, setBtStatus] = useState("ALL");
  const [btPage, setBtPage] = useState(0);
  const [selectedBt, setSelectedBt] = useState<BacktestTuple | null>(null);

  // Fight card builder state (initialized with 3 marquee bouts)
  const [cardBouts, setCardBouts] = useState<MatchupPrediction[]>(() =>
    presets
      .slice(0, 3)
      .map((p) => presetPredictions[p.label])
      .filter((x): x is MatchupPrediction => Boolean(x))
  );

  useEffect(() => {
    const defCtx = { isMainEvent: true, isApex: false, isPpv: true, isHighAltitude: false };
    setCachedPrediction(
      initialPrediction.fighterA.u,
      initialPrediction.fighterB.u,
      initialPrediction.fighterA.div_id,
      initialPrediction.context,
      initialPrediction
    );
    for (const p of presets) {
      const pre = presetPredictions[p.label];
      if (pre) setCachedPrediction(p.uA, p.uB, p.divId, defCtx, pre);
    }
    let mounted = true;
    void loadFullRoster().then((all) => {
      if (mounted && all.length > 0) setFighters(all);
    });
    return () => {
      mounted = false;
    };
  }, [initialPrediction, presets, presetPredictions]);

  useEffect(() => {
    if (tab !== "backtest" || btData) return;
    setBtLoading(true);
    fetch("/data/backtest_2038.json", { cache: "force-cache" })
      .then((r) => r.json() as Promise<BacktestBundle>)
      .then((d) => {
        cachedBacktest = d;
        setBtData(d);
        if (d.rows.length > 0) setSelectedBt(d.rows[d.rows.length - 1]);
      })
      .finally(() => setBtLoading(false));
  }, [tab, btData]);

  const fighterMap = useMemo(() => {
    const m = new Map<number, FighterOption>();
    for (const f of fighters) m.set(f.u, f);
    for (const f of [pred.fighterA, pred.fighterB]) {
      if (!m.has(f.u)) {
        m.set(f.u, {
          u: f.u,
          name: f.name,
          div: f.div,
          div_id: f.div_id,
          style: f.style,
          n_fights: f.n_fights,
          pr_dom: f.pr_dom,
        });
      }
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
        body: JSON.stringify({ uA: nextA, uB: nextB, divId: nextDiv, ...ctx }),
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
    const nextDiv = fighterMap.get(pA)?.div_id ?? divId;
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
    setPred({ ...prev, fighterA: prev.fighterB, fighterB: prev.fighterA });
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

  const tapeBars = [
    { label: "Height (cm)", a: fA.hgt, b: fB.hgt, fmt: (v: number) => v.toFixed(0), max: 215 },
    { label: "Reach (cm)", a: fA.rch, b: fB.rch, fmt: (v: number) => v.toFixed(0), max: 220 },
    { label: "UFC bouts", a: fA.n_fights, b: fB.n_fights, fmt: (v: number) => String(v), max: 40 },
    { label: "Win rate", a: fA.win_rate * 100, b: fB.win_rate * 100, fmt: (v: number) => `${v.toFixed(0)}%`, max: 100 },
    { label: "Sig. str / min", a: fA.stats.sig_pm, b: fB.stats.sig_pm, fmt: (v: number) => v.toFixed(2), max: 7.5 },
    { label: "TD / 15 min", a: fA.stats.td_pm * 15, b: fB.stats.td_pm * 15, fmt: (v: number) => v.toFixed(2), max: 6 },
    { label: "Ctrl share", a: fA.stats.ctrl_share * 100, b: fB.stats.ctrl_share * 100, fmt: (v: number) => `${v.toFixed(0)}%`, max: 60 },
    { label: "KO win rate", a: fA.stats.ko_win_rate * 100, b: fB.stats.ko_win_rate * 100, fmt: (v: number) => `${v.toFixed(0)}%`, max: 70 },
    { label: "SUB win rate", a: fA.stats.sub_win_rate * 100, b: fB.stats.sub_win_rate * 100, fmt: (v: number) => `${v.toFixed(0)}%`, max: 60 },
    { label: "Dom. PageRank", a: fA.pr_dom * 1000, b: fB.pr_dom * 1000, fmt: (v: number) => (v / 1000).toFixed(4), max: 9 },
  ];

  const koClashVal =
    fA.stats.ko_win_rate * fB.stats.ko_loss_rate + fB.stats.ko_win_rate * fA.stats.ko_loss_rate;
  const subClashVal =
    fA.stats.sub_win_rate * fB.stats.sub_loss_rate + fB.stats.sub_win_rate * fA.stats.sub_loss_rate;
  const tdClashVal =
    fA.stats.td_pm * (1 - fB.stats.td_def) + fB.stats.td_pm * (1 - fA.stats.td_def);

  const btFiltered = useMemo(() => {
    if (!btData) return [];
    const q = btSearch.trim().toLowerCase();
    return btData.rows
      .filter((r) => {
        if (btYear !== "ALL" && String(r[1]) !== btYear) return false;
        if (btDiv !== "ALL" && btData.divisions[r[6]] !== btDiv) return false;
        if (btActual !== "ALL" && CLS_NAMES[r[8]] !== btActual) return false;
        if (btStatus === "STK_RIGHT" && r[9] !== r[8]) return false;
        if (btStatus === "GNN_BEAT_XGB" && !(r[10] === r[8] && r[11] !== r[8])) return false;
        if (btStatus === "MISSED" && r[9] === r[8]) return false;
        if (q && !r[4].toLowerCase().includes(q) && !r[5].toLowerCase().includes(q)) return false;
        return true;
      })
      .reverse();
  }, [btData, btSearch, btYear, btDiv, btActual, btStatus]);

  const btSummary = useMemo(() => {
    const n = btFiltered.length;
    if (n === 0) return { n: 0, stk: 0, ens: 0, xgb: 0 };
    let stk = 0;
    let ens = 0;
    let xgb = 0;
    for (const r of btFiltered) {
      if (r[9] === r[8]) stk += 1;
      if (r[10] === r[8]) ens += 1;
      if (r[11] === r[8]) xgb += 1;
    }
    return { n, stk: (stk / n) * 100, ens: (ens / n) * 100, xgb: (xgb / n) * 100 };
  }, [btFiltered]);

  const btPageSize = 14;
  const btPages = Math.max(1, Math.ceil(btFiltered.length / btPageSize));
  const btSafePage = Math.min(btPage, btPages - 1);
  const btVisible = btFiltered.slice(btSafePage * btPageSize, (btSafePage + 1) * btPageSize);

  const cardExpected = useMemo(() => {
    let ko = 0;
    let sub = 0;
    let dec = 0;
    for (const b of cardBouts) {
      ko += b.models.metaStacker.ko;
      sub += b.models.metaStacker.sub;
      dec += b.models.metaStacker.dec;
    }
    return { ko, sub, dec };
  }, [cardBouts]);

  const askHref = `/assistant?a=${fA.u}&b=${fB.u}&q=${encodeURIComponent(
    `Analyze the style clash and predicted finish probabilities for ${fA.name} vs ${fB.name}.`
  )}`;

  return (
    <div className="panel-enter">
      <PageHeader
        eyebrow="01 // Symmetric Matchup Simulator"
        title={t.scout.title}
        intro={t.scout.intro}
        stats={[
          { value: "6", label: "Models" },
          { value: "2,615", label: "Fighters" },
          { value: "0.00e+0", label: "A/B Error" },
        ]}
      />

      <section className="page-section">
        <div className="container stack-lg">
          <div className="tab-row" role="tablist" aria-label="Tactical Scout views">
            <button
              type="button"
              role="tab"
              aria-selected={tab === "sim"}
              className="tab-btn"
              onClick={() => setTab("sim")}
            >
              {t.scout.tabSim}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === "backtest"}
              className="tab-btn"
              onClick={() => setTab("backtest")}
            >
              {t.scout.tabBacktest}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === "card"}
              className="tab-btn"
              onClick={() => setTab("card")}
            >
              {t.scout.tabCard}
            </button>
          </div>

          {tab === "sim" ? (
            <div className="stack-lg panel-enter">
              <div className="sheet stack-md">
                <div className="row-between">
                  <h2 className="sub-title">{t.scout.configureTitle}</h2>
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
                    label={t.scout.fighterA}
                    selected={optA}
                    options={fighters}
                    placeholder={t.common.searchPlaceholder}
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
                  >
                    {t.common.swapAB}
                  </button>

                  <FighterPicker
                    id="fighter-b-input"
                    label={t.scout.fighterB}
                    selected={optB}
                    options={fighters}
                    placeholder={t.common.searchPlaceholder}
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
                      {t.scout.weightDiv}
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
                    <span>{t.scout.ctxMain}</span>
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
                    <span>{t.scout.ctxPpv}</span>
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
                    <span>{t.scout.ctxApex}</span>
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
                    <span>{t.scout.ctxAlt}</span>
                  </label>
                </div>

                {errorMsg ? (
                  <p style={{ color: "var(--color-error)", fontSize: "var(--text-sm)" }}>{errorMsg}</p>
                ) : null}
              </div>

              <div className="split-equal">
                <div className="sheet sheet-focal stack-md" aria-live="polite">
                  <div className="row-between rule-bottom">
                    <div className="stack-xs">
                      <span className="muted-text">
                        {pred.division} ({pred.context.isMainEvent ? t.scout.ctxMain : "3-round"})
                      </span>
                      <div className="matchup-names">
                        <span className="fighter-heading">{fA.name}</span>
                        <span className="vs-tag">{t.common.vs}</span>
                        <span className="fighter-heading">{fB.name}</span>
                      </div>
                    </div>
                    <span className={callBadge(ms.call)}>
                      {t.common.primaryCall}: {ms.call}
                    </span>
                  </div>

                  <ProbBar
                    probs={ms}
                    label="Hybrid Meta-Stacker · ×1.04 / ×0.92 / ×1.08"
                    showLegend
                    hideSummary
                    multipliers={[1.04, 0.92, 1.08]}
                  />

                  <div className="rule-top stack-md">
                    <div className="row-between">
                      <h3 className="sub-title">{t.scout.perArchTitle}</h3>
                      <span className="badge badge-pass num">
                        {t.common.symmetryError} {(liveSwapDelta ?? pred.symmetryError).toExponential(2)}
                      </span>
                    </div>
                    <ProbBar
                      probs={pred.models.graphEnsemble}
                      label="Graph Ensemble (R-GCN + GraphSAGE + HGT) · ×0.96 / ×0.88 / ×1.12"
                      showLegend
                      hideSummary
                      multipliers={[0.96, 0.88, 1.12]}
                    />
                    <ProbBar probs={pred.models.rgcn} label="R-GCN (temporal decay, 2 layers)" showLegend hideSummary />
                    <ProbBar probs={pred.models.graphsage} label="GraphSAGE (3 layers, JK-gated)" showLegend hideSummary />
                    <ProbBar probs={pred.models.hgt} label="HGT (4-head relational attention)" showLegend hideSummary />
                    <ProbBar probs={pred.models.xgboost} label="XGBoost (tabular baseline)" showLegend hideSummary />
                  </div>

                  <div className="rule-top stack-sm">
                    <h3 className="sub-title">{t.scout.driversTitle}</h3>
                    <p className="muted-text" style={{ fontSize: "var(--text-xs)" }}>
                      {t.scout.driversIntro}
                    </p>
                    <dl className="fact-list">
                      <div className="fact-item">
                        <dt>KO danger clash index</dt>
                        <dd className="num">{(koClashVal * 100).toFixed(1)}</dd>
                      </div>
                      <div className="fact-item">
                        <dt>Submission danger clash</dt>
                        <dd className="num">{(subClashVal * 100).toFixed(1)}</dd>
                      </div>
                      <div className="fact-item">
                        <dt>Takedown pressure clash</dt>
                        <dd className="num">{(tdClashVal * 15).toFixed(2)} /15m</dd>
                      </div>
                      <div className="fact-item">
                        <dt>Style cosine similarity</dt>
                        <dd className="num">{pred.styleCosine.toFixed(3)}</dd>
                      </div>
                    </dl>
                  </div>

                  <div className="rule-top row-between" style={{ marginTop: "auto" }}>
                    <span className="muted-text num" style={{ fontSize: "var(--text-xs)" }}>
                      {pred.latencyMs.toFixed(1)} ms ({loading ? t.common.updating : t.common.ready})
                    </span>
                    <div className="row-gap">
                      <button
                        type="button"
                        className="btn btn-secondary btn-compact"
                        onClick={() => {
                          setCardBouts((prev) =>
                            prev.length >= 5 ? prev : [...prev, pred]
                          );
                          setTab("card");
                        }}
                      >
                        + {t.scout.tabCard}
                      </button>
                      <Link href={askHref} prefetch={true} className="btn btn-primary btn-compact">
                        {t.scout.askRagBtn}
                      </Link>
                    </div>
                  </div>
                </div>

                <div className="sheet stack-md">
                  <div className="stack-sm rule-bottom">
                    <h3 className="sub-title">{t.scout.tapeTitle}</h3>
                    <div className="row-between" style={{ fontSize: "var(--text-xs)" }}>
                      <span className="badge badge-ko">
                        {fA.name} ({fA.stance})
                      </span>
                      <span className="badge badge-sub">
                        {fB.name} ({fB.stance})
                      </span>
                    </div>
                    <div>
                      {tapeBars.map((row) => {
                        const pA = Math.min(100, Math.max(4, (row.a / row.max) * 100));
                        const pB = Math.min(100, Math.max(4, (row.b / row.max) * 100));
                        return (
                          <div key={row.label} className="dual-tape-row">
                            <span className="num">{row.fmt(row.a)}</span>
                            <div className="dual-bar-left">
                              <div className="dual-fill-a" style={{ width: `${pA.toFixed(1)}%` }} />
                            </div>
                            <span className="muted-text" style={{ textAlign: "center", fontSize: "var(--text-xs)" }}>
                              {row.label}
                            </span>
                            <div className="dual-bar-right">
                              <div className="dual-fill-b" style={{ width: `${pB.toFixed(1)}%` }} />
                            </div>
                            <span className="num" style={{ textAlign: "right" }}>
                              {row.fmt(row.b)}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <div className="stack-sm rule-bottom">
                    <h3 className="sub-title">{t.scout.clashTitle}</h3>
                    <p className="muted-text" style={{ fontSize: "var(--text-xs)" }}>
                      {fA.name}: {fA.style}. {fB.name}: {fB.style}.
                    </p>
                    {pred.styleClash ? (
                      <dl className="fact-list">
                        <div className="fact-item">
                          <dt>KO/TKO lift (n = {pred.styleClash.nFights})</dt>
                          <dd className="num">
                            {pred.styleClash.koLift.toFixed(2)}x (q={pred.styleClash.koQ.toFixed(3)})
                          </dd>
                        </div>
                        <div className="fact-item">
                          <dt>Submission lift</dt>
                          <dd className="num">
                            {pred.styleClash.subLift.toFixed(2)}x (q={pred.styleClash.subQ.toFixed(3)})
                          </dd>
                        </div>
                        <div className="fact-item">
                          <dt>Decision lift</dt>
                          <dd className="num">
                            {pred.styleClash.decLift.toFixed(2)}x (q={pred.styleClash.decQ.toFixed(3)})
                          </dd>
                        </div>
                        <div className="fact-item">
                          <dt>Rematch history</dt>
                          <dd className="num">
                            {pred.rematchHistory.count === 0
                              ? t.scout.firstMeeting
                              : `${pred.rematchHistory.count} (${pred.rematchHistory.previousFinishes.join(", ")})`}
                          </dd>
                        </div>
                      </dl>
                    ) : null}
                  </div>

                  <div className="stack-sm">
                    <h3 className="sub-title">Defensive &amp; pacing profile</h3>
                    <div className="data-table-wrap">
                      <table className="data-table">
                        <thead>
                          <tr>
                            <th>Metric</th>
                            <th className="num">{fA.name.split(" ").slice(-1)[0]}</th>
                            <th className="num">{fB.name.split(" ").slice(-1)[0]}</th>
                          </tr>
                        </thead>
                        <tbody>
                          <tr>
                            <td>Strike acc / def</td>
                            <td className="num">
                              {(fA.stats.sig_acc * 100).toFixed(0)}% / {(fA.stats.str_def * 100).toFixed(0)}%
                            </td>
                            <td className="num">
                              {(fB.stats.sig_acc * 100).toFixed(0)}% / {(fB.stats.str_def * 100).toFixed(0)}%
                            </td>
                          </tr>
                          <tr>
                            <td>Takedown defense</td>
                            <td className="num">{(fA.stats.td_def * 100).toFixed(0)}%</td>
                            <td className="num">{(fB.stats.td_def * 100).toFixed(0)}%</td>
                          </tr>
                          <tr>
                            <td>R1 finish / avg min</td>
                            <td className="num">
                              {(fA.stats.r1_finish_rate * 100).toFixed(0)}% / {fA.stats.avg_min.toFixed(1)}m
                            </td>
                            <td className="num">
                              {(fB.stats.r1_finish_rate * 100).toFixed(0)}% / {fB.stats.avg_min.toFixed(1)}m
                            </td>
                          </tr>
                        </tbody>
                      </table>
                    </div>
                  </div>

                  <div className="rule-top row-between" style={{ marginTop: "auto" }}>
                    <Link href={`/fighters?u=${fA.u}`} prefetch={true} className="btn btn-secondary btn-compact">
                      {t.scout.inspectPrefix} {fA.name}
                    </Link>
                    <Link href={`/fighters?u=${fB.u}`} prefetch={true} className="btn btn-secondary btn-compact">
                      {t.scout.inspectPrefix} {fB.name}
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          ) : tab === "backtest" ? (
            <div className="stack-lg panel-enter">
              <div className="sheet stack-md">
                <div>
                  <h2 className="sub-title">{t.scout.backtestTitle}</h2>
                  <p className="muted-text">{t.scout.backtestIntro}</p>
                </div>

                <div className="filter-bar-5">
                  <div>
                    <label htmlFor="bt-search" className="field-label">{t.common.searchFighter}</label>
                    <input
                      id="bt-search"
                      className="field-input"
                      placeholder={t.common.searchPlaceholder}
                      value={btSearch}
                      onChange={(e) => {
                        setBtSearch(e.target.value);
                        setBtPage(0);
                      }}
                    />
                  </div>
                  <div>
                    <label htmlFor="bt-year" className="field-label">{t.scout.filterYear}</label>
                    <select
                      id="bt-year"
                      className="field-select"
                      value={btYear}
                      onChange={(e) => {
                        setBtYear(e.target.value);
                        setBtPage(0);
                      }}
                    >
                      <option value="ALL">2023 to 2026</option>
                      <option value="2026">2026</option>
                      <option value="2025">2025</option>
                      <option value="2024">2024</option>
                      <option value="2023">2023</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="bt-div" className="field-label">{t.common.division}</label>
                    <select
                      id="bt-div"
                      className="field-select"
                      value={btDiv}
                      onChange={(e) => {
                        setBtDiv(e.target.value);
                        setBtPage(0);
                      }}
                    >
                      <option value="ALL">{t.common.allDivisions}</option>
                      {divisions.map((d) => (
                        <option key={d} value={d}>{d}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="bt-actual" className="field-label">{t.scout.filterActual}</label>
                    <select
                      id="bt-actual"
                      className="field-select"
                      value={btActual}
                      onChange={(e) => {
                        setBtActual(e.target.value);
                        setBtPage(0);
                      }}
                    >
                      <option value="ALL">KO / SUB / DEC</option>
                      <option value="KO/TKO">KO/TKO</option>
                      <option value="SUB">SUB</option>
                      <option value="DEC">DEC</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="bt-status" className="field-label">{t.scout.filterStatus}</label>
                    <select
                      id="bt-status"
                      className="field-select"
                      value={btStatus}
                      onChange={(e) => {
                        setBtStatus(e.target.value);
                        setBtPage(0);
                      }}
                    >
                      <option value="ALL">{t.scout.statusAll}</option>
                      <option value="STK_RIGHT">{t.scout.statusStkRight}</option>
                      <option value="GNN_BEAT_XGB">{t.scout.statusGnnBeatXgb}</option>
                      <option value="MISSED">{t.scout.statusMissed}</option>
                    </select>
                  </div>
                </div>

                <div className="stat-strip stat-strip-4 rule-top" style={{ borderBottom: "none" }}>
                  <div className="stat-cell">
                    <span className="stat-value">{btSummary.n.toLocaleString("en-US")}</span>
                    <span className="stat-label">Filtered test bouts</span>
                  </div>
                  <div className="stat-cell">
                    <span className="stat-value">{btSummary.stk.toFixed(1)}%</span>
                    <span className="stat-label">Meta-Stacker accuracy</span>
                  </div>
                  <div className="stat-cell">
                    <span className="stat-value">{btSummary.ens.toFixed(1)}%</span>
                    <span className="stat-label">Graph Ensemble accuracy</span>
                  </div>
                  <div className="stat-cell">
                    <span className="stat-value">{btSummary.xgb.toFixed(1)}%</span>
                    <span className="stat-label">XGBoost accuracy</span>
                  </div>
                </div>
              </div>

              <div className="split-2">
                <div className="sheet stack-md">
                  {btLoading ? (
                    <p className="muted-text">{t.common.loading}</p>
                  ) : (
                    <>
                      <div className="data-table-wrap">
                        <table className="data-table">
                          <thead>
                            <tr>
                              <th>Date</th>
                              <th>Matchup (Winner vs Loser)</th>
                              <th>Actual</th>
                              <th>Stacker</th>
                              <th>Graph</th>
                              <th>XGB</th>
                            </tr>
                          </thead>
                          <tbody>
                            {btVisible.map((r, i) => {
                              const act = CLS_NAMES[r[8]];
                              const stk = CLS_NAMES[r[9]];
                              const ens = CLS_NAMES[r[10]];
                              const xgb = CLS_NAMES[r[11]];
                              const isSel = selectedBt && selectedBt[0] === r[0] && selectedBt[4] === r[4];
                              return (
                                <tr
                                  key={`${r[0]}-${r[4]}-${i}`}
                                  className="roster-row"
                                  aria-selected={Boolean(isSel)}
                                  onClick={() => setSelectedBt(r)}
                                >
                                  <td className="num muted-text" style={{ whiteSpace: "nowrap" }}>{r[0]}</td>
                                  <td>
                                    {r[4]} vs {r[5]}
                                    {r[7] === 1 ? <span className="badge badge-neutral" style={{ marginLeft: "var(--space-xs)" }}>5R</span> : null}
                                  </td>
                                  <td><span className={callBadge(act)}>{act}</span></td>
                                  <td><span className={stk === act ? "badge badge-pass" : "badge badge-neutral"}>{stk}</span></td>
                                  <td><span className={ens === act ? "badge badge-pass" : "badge badge-neutral"}>{ens}</span></td>
                                  <td><span className={xgb === act ? "badge badge-pass" : "badge badge-neutral"}>{xgb}</span></td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>

                      <div className="pagination-row">
                        <span className="muted-text num">
                          {t.common.pageOf} {btSafePage + 1} / {btPages}
                        </span>
                        <div className="row-gap">
                          <button
                            type="button"
                            className="btn btn-secondary btn-compact"
                            disabled={btSafePage === 0}
                            onClick={() => setBtPage((p) => Math.max(0, p - 1))}
                          >
                            {t.common.previous}
                          </button>
                          <button
                            type="button"
                            className="btn btn-secondary btn-compact"
                            disabled={btSafePage >= btPages - 1}
                            onClick={() => setBtPage((p) => Math.min(btPages - 1, p + 1))}
                          >
                            {t.common.next}
                          </button>
                        </div>
                      </div>
                    </>
                  )}
                </div>

                <aside className="sheet sticky-col stack-md">
                  {selectedBt && btData ? (
                    <>
                      <div className="row-between rule-bottom">
                        <div className="stack-xs">
                          <span className="muted-text num">
                            {selectedBt[0]} ({btData.divisions[selectedBt[6]]})
                          </span>
                          <h3 className="fighter-heading">
                            {selectedBt[4]} vs {selectedBt[5]}
                          </h3>
                        </div>
                        <span className={callBadge(CLS_NAMES[selectedBt[8]])}>
                          Actual: {CLS_NAMES[selectedBt[8]]}
                        </span>
                      </div>

                      <ProbBar
                        probs={{
                          ko: selectedBt[12],
                          sub: selectedBt[13],
                          dec: selectedBt[14],
                          call: CLS_NAMES[selectedBt[9]] as "KO/TKO" | "SUB" | "DEC",
                        }}
                        label="Hybrid Meta-Stacker (pre-fight)"
                        showLegend
                      />
                      <ProbBar
                        probs={{
                          ko: selectedBt[15],
                          sub: selectedBt[16],
                          dec: selectedBt[17],
                          call: CLS_NAMES[selectedBt[10]] as "KO/TKO" | "SUB" | "DEC",
                        }}
                        label="Graph Ensemble (pre-fight)"
                      />
                      <ProbBar
                        probs={{
                          ko: selectedBt[18],
                          sub: selectedBt[19],
                          dec: selectedBt[20],
                          call: CLS_NAMES[selectedBt[11]] as "KO/TKO" | "SUB" | "DEC",
                        }}
                        label="XGBoost (pre-fight)"
                      />

                      {selectedBt[2] >= 0 && selectedBt[3] >= 0 ? (
                        <div className="rule-top">
                          <button
                            type="button"
                            className="btn btn-primary btn-compact"
                            onClick={() => {
                              setUA(selectedBt[2]);
                              setUB(selectedBt[3]);
                              setDivId(selectedBt[6]);
                              setIsMainEvent(selectedBt[7] === 1);
                              setTab("sim");
                              void fetchPrediction(selectedBt[2], selectedBt[3], selectedBt[6], {
                                isMainEvent: selectedBt[7] === 1,
                                isApex: false,
                                isPpv: true,
                                isHighAltitude: false,
                              });
                            }}
                          >
                            Load into live simulator
                          </button>
                        </div>
                      ) : null}
                    </>
                  ) : (
                    <p className="muted-text">Select a historical bout to inspect pre-fight probabilities.</p>
                  )}
                </aside>
              </div>
            </div>
          ) : (
            <div className="stack-lg panel-enter">
              <div className="sheet stack-md">
                <div className="row-between">
                  <div>
                    <h2 className="sub-title">{t.scout.cardTitle}</h2>
                    <p className="muted-text">{t.scout.cardIntro}</p>
                  </div>
                  <div className="row-gap">
                    <button
                      type="button"
                      className="btn btn-secondary btn-compact"
                      onClick={() =>
                        setCardBouts(
                          presets
                            .map((p) => presetPredictions[p.label])
                            .filter((x): x is MatchupPrediction => Boolean(x))
                        )
                      }
                    >
                      {t.scout.cardLoadDream}
                    </button>
                    <button
                      type="button"
                      className="btn btn-primary btn-compact"
                      disabled={cardBouts.length >= 5}
                      onClick={() => setCardBouts((prev) => [...prev, pred])}
                    >
                      {t.scout.cardAddBtn}
                    </button>
                  </div>
                </div>

                <div className="stat-strip stat-strip-4 rule-top" style={{ borderBottom: "none" }}>
                  <div className="stat-cell">
                    <span className="stat-value">{cardBouts.length}</span>
                    <span className="stat-label">{t.scout.cardExpectedTitle}</span>
                  </div>
                  <div className="stat-cell">
                    <span className="stat-value">{cardExpected.ko.toFixed(2)}</span>
                    <span className="stat-label">Expected {t.common.ko}</span>
                  </div>
                  <div className="stat-cell">
                    <span className="stat-value">{cardExpected.sub.toFixed(2)}</span>
                    <span className="stat-label">Expected {t.common.sub}</span>
                  </div>
                  <div className="stat-cell">
                    <span className="stat-value">{cardExpected.dec.toFixed(2)}</span>
                    <span className="stat-label">Expected {t.common.dec}</span>
                  </div>
                </div>
              </div>

              <div className="stack-md">
                {cardBouts.map((b, idx) => (
                  <div key={`${b.fighterA.u}-${b.fighterB.u}-${idx}`} className="sheet stack-sm">
                    <div className="row-between">
                      <div className="row-gap">
                        <span className="badge badge-neutral num">Bout {idx + 1}</span>
                        <strong style={{ fontSize: "var(--text-md)" }}>
                          {b.fighterA.name} vs {b.fighterB.name}
                        </strong>
                        <span className="muted-text">({b.division})</span>
                      </div>
                      <div className="row-gap">
                        <span className={callBadge(b.models.metaStacker.call)}>
                          {b.models.metaStacker.call}
                        </span>
                        <button
                          type="button"
                          className="btn btn-secondary btn-compact"
                          onClick={() =>
                            setCardBouts((prev) => prev.filter((_, i) => i !== idx))
                          }
                        >
                          {t.scout.cardRemove}
                        </button>
                      </div>
                    </div>
                    <ProbBar probs={b.models.metaStacker} label="Hybrid Meta-Stacker" />
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
