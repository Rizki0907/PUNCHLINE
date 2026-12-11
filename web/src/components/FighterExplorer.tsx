"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import type { FighterDetailResponse } from "@/lib/fighterDetail";
import {
  getCachedFighterDetail,
  getCachedRoster,
  loadFullRoster,
  setCachedFighterDetail,
} from "@/lib/rosterClient";
import { EgoNetworkSvg } from "./EgoNetworkSvg";
import { StyleClashMatrix, type StyleClashRow } from "./StyleClashMatrix";
import { AblationChart, type AblationRow } from "./AblationChart";
import { HgtAttentionChart, type HgtAttentionRow } from "./HgtAttentionChart";
import { ColdStartChart, type ColdStartRow } from "./ColdStartChart";

export interface RosterItem {
  u: number;
  id: string;
  name: string;
  div: string;
  stance: string;
  style: string;
  n_fights: number;
  win_rate: number;
  pr_dom: number;
  pr_vuln: number;
}

export interface AnalyticsProps {
  styleNames: string[];
  divisions: string[];
  networkStats: Array<{ measure: string; value: number }>;
  styleClash: StyleClashRow[];
  ablation: AblationRow[];
  hgtAttention: HgtAttentionRow[];
  coldStart: ColdStartRow[];
  staticVsWf: Array<{
    protocol: string;
    model: string;
    n_test: number;
    macro_f1: number;
    ROC_AUC: number;
    bal_NLL: number;
    ECE: number;
  }>;
  ragBenchmark: Array<{
    retriever: string;
    dim: number;
    hit_at_1: number;
    hit_at_5: number;
    mrr_at_5: number;
    en_hit_at_5: number;
    id_hit_at_5: number;
    mean_latency_ms: number;
  }>;
}

const PAGE_SIZE = 18;

export function FighterExplorer({
  initialRoster,
  totalCount,
  initialDetail,
  analytics,
}: {
  initialRoster: RosterItem[];
  totalCount: number;
  initialDetail: FighterDetailResponse;
  analytics: AnalyticsProps;
}) {
  const searchParams = useSearchParams();
  const [roster, setRoster] = useState<RosterItem[]>(
    () => getCachedRoster() ?? initialRoster
  );
  const [tab, setTab] = useState<"roster" | "lab">("roster");
  const [search, setSearch] = useState("");
  const [divFilter, setDivFilter] = useState("ALL");
  const [styleFilter, setStyleFilter] = useState("ALL");
  const [sortBy, setSortBy] = useState<"pr_dom" | "pr_vuln" | "n_fights" | "win_rate">("pr_dom");
  const [page, setPage] = useState(0);
  const [detail, setDetail] = useState<FighterDetailResponse>(initialDetail);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const appliedParamRef = useRef(false);

  useEffect(() => {
    setCachedFighterDetail(initialDetail.fighter.u, initialDetail);
    let mounted = true;
    void loadFullRoster().then((all) => {
      if (mounted && all.length > 0) setRoster(all);
    });
    return () => {
      mounted = false;
    };
  }, [initialDetail]);

  async function selectFighter(u: number) {
    const cached = getCachedFighterDetail(u);
    if (cached) {
      setDetail(cached);
      return;
    }
    setLoadingDetail(true);
    try {
      const res = await fetch(`/api/fighter?u=${u}`);
      if (!res.ok) return;
      const data = (await res.json()) as FighterDetailResponse;
      setCachedFighterDetail(u, data);
      setDetail(data);
    } finally {
      setLoadingDetail(false);
    }
  }

  useEffect(() => {
    if (appliedParamRef.current) return;
    const uStr = searchParams.get("u");
    if (uStr === null) return;
    const parsed = Number(uStr);
    if (!Number.isInteger(parsed) || parsed < 0) return;
    appliedParamRef.current = true;
    if (parsed !== initialDetail.fighter.u) {
      void selectFighter(parsed);
    }
  }, [searchParams, initialDetail.fighter.u]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const out = roster.filter((r) => {
      if (divFilter !== "ALL" && r.div !== divFilter) return false;
      if (styleFilter !== "ALL" && r.style !== styleFilter) return false;
      if (q && !r.name.toLowerCase().includes(q)) return false;
      return true;
    });
    out.sort((a, b) => b[sortBy] - a[sortBy]);
    return out;
  }, [roster, search, divFilter, styleFilter, sortBy]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, pageCount - 1);
  const visibleRows = filtered.slice(safePage * PAGE_SIZE, (safePage + 1) * PAGE_SIZE);

  const f = detail.fighter;
  const topOpponent = detail.neighbors[0]?.opponentU ?? (f.u === 0 ? 1 : 0);
  const displayedCount =
    !search && divFilter === "ALL" && styleFilter === "ALL" && roster.length < totalCount
      ? totalCount
      : filtered.length;

  return (
    <div className="stack-lg">
      <div className="tab-row" role="tablist" aria-label="Explorer views">
        <button
          type="button"
          role="tab"
          aria-selected={tab === "roster"}
          className="tab-btn"
          onClick={() => setTab("roster")}
        >
          Fighter roster
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "lab"}
          className="tab-btn"
          onClick={() => setTab("lab")}
        >
          Graph and model lab
        </button>
      </div>

      {tab === "roster" ? (
        <div className="stack-lg">
          <div className="filter-bar">
            <div>
              <label htmlFor="roster-search" className="field-label">
                Search fighter
              </label>
              <input
                id="roster-search"
                type="text"
                className="field-input"
                placeholder="Type a fighter name…"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(0);
                }}
              />
            </div>

            <div>
              <label htmlFor="roster-div" className="field-label">
                Division
              </label>
              <select
                id="roster-div"
                className="field-select"
                value={divFilter}
                onChange={(e) => {
                  setDivFilter(e.target.value);
                  setPage(0);
                }}
              >
                <option value="ALL">All 14 divisions</option>
                {analytics.divisions.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="roster-style" className="field-label">
                GMM fighting style
              </label>
              <select
                id="roster-style"
                className="field-select"
                value={styleFilter}
                onChange={(e) => {
                  setStyleFilter(e.target.value);
                  setPage(0);
                }}
              >
                <option value="ALL">All 6 styles</option>
                {analytics.styleNames.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="roster-sort" className="field-label">
                Sort by
              </label>
              <select
                id="roster-sort"
                className="field-select"
                value={sortBy}
                onChange={(e) => {
                  setSortBy(e.target.value as "pr_dom" | "pr_vuln" | "n_fights" | "win_rate");
                  setPage(0);
                }}
              >
                <option value="pr_dom">Dominance PageRank</option>
                <option value="pr_vuln">Vulnerability PageRank</option>
                <option value="n_fights">UFC decisive bouts</option>
                <option value="win_rate">UFC win rate</option>
              </select>
            </div>
          </div>

          <div className="split-2">
            <div className="sheet stack-md">
              <div className="row-between">
                <h2 className="sub-title">UFC Fighter Nodes</h2>
                <span className="muted-text num">{displayedCount.toLocaleString("en-US")} matching fighters</span>
              </div>

              <div className="data-table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Fighter</th>
                      <th>Division</th>
                      <th className="num">Bouts</th>
                      <th className="num">Win rate</th>
                      <th className="num">Dom. PR</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visibleRows.map((row) => (
                      <tr
                        key={row.u}
                        className="roster-row"
                        aria-selected={row.u === f.u}
                        onClick={() => void selectFighter(row.u)}
                      >
                        <td>{row.name}</td>
                        <td className="muted-text">{row.div}</td>
                        <td className="num">{row.n_fights}</td>
                        <td className="num">{(row.win_rate * 100).toFixed(1)}%</td>
                        <td className="num">{row.pr_dom.toFixed(5)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="pagination-row">
                <span className="muted-text num">
                  Page {safePage + 1} of {pageCount}
                </span>
                <div className="row-between" style={{ gap: "var(--space-xs)" }}>
                  <button
                    type="button"
                    className="btn btn-secondary btn-compact"
                    disabled={safePage === 0}
                    onClick={() => setPage((p) => Math.max(0, p - 1))}
                  >
                    Previous
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary btn-compact"
                    disabled={safePage >= pageCount - 1}
                    onClick={() => setPage((p) => Math.min(pageCount - 1, p + 1))}
                  >
                    Next
                  </button>
                </div>
              </div>
            </div>

            <div className="sheet stack-md" aria-live="polite">
              <div className="row-between rule-bottom">
                <div className="stack-sm" style={{ gap: "var(--space-3xs)" }}>
                  <span className="muted-text">
                    {f.div} ({f.stance}) {loadingDetail ? "loading…" : ""}
                  </span>
                  <h2 className="fighter-heading">{f.name}</h2>
                </div>
                <span className="badge badge-neutral num">
                  {detail.totalWins}W / {detail.totalLosses}L
                </span>
              </div>

              <dl className="fact-list">
                <div className="fact-item">
                  <dt>Dominance PageRank</dt>
                  <dd className="num">{f.pr_dom.toFixed(5)}</dd>
                </div>
                <div className="fact-item">
                  <dt>Vulnerability PageRank</dt>
                  <dd className="num">{f.pr_vuln.toFixed(5)}</dd>
                </div>
                <div className="fact-item">
                  <dt>Height / Reach</dt>
                  <dd className="num">
                    {f.hgt.toFixed(0)} cm / {f.rch.toFixed(0)} cm
                  </dd>
                </div>
                <div className="fact-item">
                  <dt>Wins by KO / SUB / DEC</dt>
                  <dd className="num">
                    {detail.koWins} / {detail.subWins} / {detail.decWins}
                  </dd>
                </div>
              </dl>

              <div className="rule-top stack-sm">
                <h3 className="sub-title">GMM soft style membership</h3>
                <div className="style-bar-grid">
                  {analytics.styleNames.map((name, idx) => {
                    const pct = (f.gam[idx] ?? 0) * 100;
                    return (
                      <div key={name} className="style-bar-row">
                        <span className="muted-text">{name}</span>
                        <div className="style-bar-track">
                          <div className="style-bar-fill" style={{ width: `${pct.toFixed(1)}%` }} />
                        </div>
                        <span className="num" style={{ textAlign: "right" }}>
                          {pct.toFixed(1)}%
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="rule-top stack-sm">
                <h3 className="sub-title">Directed fight ego-network</h3>
                <EgoNetworkSvg
                  fighter={f}
                  neighbors={detail.neighbors}
                  onSelectOpponent={(u) => void selectFighter(u)}
                />
              </div>

              <div className="rule-top row-between">
                <Link
                  href={`/scout?a=${f.u}&b=${topOpponent}`}
                  prefetch={true}
                  className="btn btn-primary btn-compact"
                >
                  Open in Tactical Scout
                </Link>
                <Link
                  href={`/assistant?q=${encodeURIComponent(
                    `Explain ${f.name}'s fighting style, UFC record, and Dominance PageRank.`
                  )}`}
                  prefetch={true}
                  className="btn btn-secondary btn-compact"
                >
                  Ask RAG Assistant
                </Link>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="stack-lg">
          <div className="split-equal">
            <div className="sheet stack-md">
              <h2 className="sub-title">Knowledge graph topology</h2>
              <p className="muted-text">
                12 directed relations (6 base plus 6 explicit reverse) spanning modern UFC bouts from 2000 to 2026.
              </p>
              <div className="data-table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Graph measure</th>
                      <th className="num">Value</th>
                    </tr>
                  </thead>
                  <tbody>
                    {analytics.networkStats.map((row) => (
                      <tr key={row.measure}>
                        <td>{row.measure}</td>
                        <td className="num">
                          {Number.isInteger(row.value) ? row.value.toLocaleString("en-US") : row.value.toFixed(4)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="sheet stack-md">
              <h2 className="sub-title">HGT relation attention lift</h2>
              <p className="muted-text">
                Attention share divided by structural edge share. Attribute relations (style, division, stance) exceed uniform 1.0x weight.
              </p>
              <HgtAttentionChart rows={analytics.hgtAttention} />
            </div>
          </div>

          <div className="sheet stack-md">
            <h2 className="sub-title">Style-clash permutation matrix</h2>
            <p className="muted-text">
              Division-stratified permutation tests across 21 unordered GMM style pairs and 3 finish outcomes (63 tests, BH-FDR corrected).
            </p>
            <StyleClashMatrix rows={analytics.styleClash} />
          </div>

          <div className="split-equal">
            <div className="sheet stack-md">
              <h2 className="sub-title">Systematic ablations (A0 to A16)</h2>
              <p className="muted-text">
                Removing the graph (A1), reverse edges (A5), asymmetric head (A8), or Jumping Knowledge (A16) degrades test Macro-F1 by 0.011 to 0.014.
              </p>
              <AblationChart rows={analytics.ablation} />
            </div>

            <div className="sheet stack-md">
              <h2 className="sub-title">Cold-start and experience tiers</h2>
              <p className="muted-text">
                HGT leads debut bouts (0.4545 Macro-F1 vs XGBoost 0.4283), while all three GNNs beat XGBoost on low-experience 1 to 3 fight tiers.
              </p>
              <ColdStartChart rows={analytics.coldStart} />

              <div className="rule-top stack-sm">
                <h3 className="sub-title">Static vs yearly walk-forward (2024 to 2026)</h3>
                <div className="data-table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Protocol</th>
                        <th>Model</th>
                        <th className="num">Macro-F1</th>
                        <th className="num">Bal NLL</th>
                        <th className="num">ECE</th>
                      </tr>
                    </thead>
                    <tbody>
                      {analytics.staticVsWf.map((row) => (
                        <tr key={`${row.protocol}-${row.model}`}>
                          <td>{row.protocol}</td>
                          <td>{row.model}</td>
                          <td className="num">{row.macro_f1.toFixed(4)}</td>
                          <td className="num">{row.bal_NLL.toFixed(4)}</td>
                          <td className="num">{row.ECE.toFixed(4)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>

          <div className="sheet stack-md">
            <h2 className="sub-title">Phase 4A Graph-RAG retrieval benchmark</h2>
            <p className="muted-text">
              Evaluated on 24 bilingual queries (12 English, 12 Indonesian) spanning 2,677 knowledge chunks. Quantized int8 export achieves 4.00 MB with zero Hit@5 or MRR drop.
            </p>
            <div className="data-table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Retriever</th>
                    <th className="num">Dim</th>
                    <th className="num">Hit@1</th>
                    <th className="num">Hit@5</th>
                    <th className="num">MRR@5</th>
                    <th className="num">EN Hit@5</th>
                    <th className="num">ID Hit@5</th>
                    <th className="num">Latency (ms)</th>
                  </tr>
                </thead>
                <tbody>
                  {analytics.ragBenchmark.map((row) => (
                    <tr
                      key={row.retriever}
                      className={row.hit_at_5 >= 0.999 ? "row-highlight" : undefined}
                    >
                      <td>{row.retriever}</td>
                      <td className="num">{row.dim}</td>
                      <td className="num">{row.hit_at_1.toFixed(4)}</td>
                      <td className="num">{row.hit_at_5.toFixed(4)}</td>
                      <td className="num">{row.mrr_at_5.toFixed(4)}</td>
                      <td className="num">{row.en_hit_at_5.toFixed(4)}</td>
                      <td className="num">{row.id_hit_at_5.toFixed(4)}</td>
                      <td className="num">{row.mean_latency_ms.toFixed(1)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
