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
import { usePrefs } from "./PreferencesProvider";
import { PageHeader } from "./PageHeader";
import { EgoNetworkSvg } from "./EgoNetworkSvg";
import { FighterRadarSvg } from "./FighterRadarSvg";
import { EmbeddingMapCanvas } from "./EmbeddingMapCanvas";
import { StyleClashMatrix, type StyleClashRow } from "./StyleClashMatrix";

const SHORT_STYLE_NAMES = [
  "S0 Sub specialist",
  "S1 KO power",
  "S2 Control wrestler",
  "S3 Point striker",
  "S4 Volume striker",
  "S5 Grinder DEC",
];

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

export interface StyleProfileRow {
  style_id: number;
  style_name: string;
  n_fighters_final: number;
  z_sig_pm: number;
  z_td_pm: number;
  z_sub_pm: number;
  z_kd_pm: number;
  z_ctrl_share: number;
  z_ko_win_rate: number;
  z_sub_win_rate: number;
  z_dec_win_rate: number;
}

export interface ExplorerBundle {
  styleNames: string[];
  divisions: string[];
  networkStats: Array<{ measure: string; value: number }>;
  styleClash: StyleClashRow[];
  styleProfiles: StyleProfileRow[];
}

const PAGE_SIZE = 28;

export function FighterExplorer({
  initialRoster,
  totalCount,
  initialDetail,
  bundle,
}: {
  initialRoster: RosterItem[];
  totalCount: number;
  initialDetail: FighterDetailResponse;
  bundle: ExplorerBundle;
}) {
  const { t } = usePrefs();
  const searchParams = useSearchParams();
  const [roster, setRoster] = useState<RosterItem[]>(
    () => getCachedRoster() ?? initialRoster
  );
  const [tab, setTab] = useState<"roster" | "map" | "clash">("roster");
  const [search, setSearch] = useState("");
  const [divFilter, setDivFilter] = useState("ALL");
  const [styleFilter, setStyleFilter] = useState("ALL");
  const [sortBy, setSortBy] = useState<"pr_dom" | "pr_vuln" | "n_fights" | "win_rate">("pr_dom");
  const [page, setPage] = useState(0);
  const [detail, setDetail] = useState<FighterDetailResponse>(initialDetail);
  const [compareDetail, setCompareDetail] = useState<FighterDetailResponse | null>(null);
  const [compareMode, setCompareMode] = useState(false);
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

  async function fetchFighter(u: number): Promise<FighterDetailResponse | null> {
    const cached = getCachedFighterDetail(u);
    if (cached) return cached;
    const res = await fetch(`/api/fighter?u=${u}`);
    if (!res.ok) return null;
    const data = (await res.json()) as FighterDetailResponse;
    setCachedFighterDetail(u, data);
    return data;
  }

  async function selectFighter(u: number) {
    setLoadingDetail(true);
    try {
      const data = await fetchFighter(u);
      if (data) setDetail(data);
    } finally {
      setLoadingDetail(false);
    }
  }

  async function selectCompare(u: number) {
    const data = await fetchFighter(u);
    if (data) setCompareDetail(data);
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
    <div className="panel-enter">
      <PageHeader
        eyebrow="02 // Heterogeneous Fight Graph"
        title={t.fighters.title}
        intro={t.fighters.intro}
        stats={[
          { value: "2,615", label: "Fighter nodes" },
          { value: "14,832", label: "Fight edges" },
          { value: "6", label: "GMM styles" },
        ]}
      />

      <section className="page-section">
        <div className="container stack-lg">
          <div className="tab-row" role="tablist" aria-label="Knowledge graph views">
            <button
              type="button"
              role="tab"
              aria-selected={tab === "roster"}
              className="tab-btn"
              onClick={() => setTab("roster")}
            >
              {t.fighters.tabRoster}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === "map"}
              className="tab-btn"
              onClick={() => setTab("map")}
            >
              {t.fighters.tabMap}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === "clash"}
              className="tab-btn"
              onClick={() => setTab("clash")}
            >
              {t.fighters.tabClash}
            </button>
          </div>

          {tab === "roster" ? (
            <div className="stack-lg panel-enter">
              <div className="filter-bar">
                <div>
                  <label htmlFor="roster-search" className="field-label">
                    {t.common.searchFighter}
                  </label>
                  <input
                    id="roster-search"
                    type="text"
                    className="field-input"
                    placeholder={t.common.searchPlaceholder}
                    value={search}
                    onChange={(e) => {
                      setSearch(e.target.value);
                      setPage(0);
                    }}
                  />
                </div>

                <div>
                  <label htmlFor="roster-div" className="field-label">
                    {t.common.division}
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
                    <option value="ALL">{t.common.allDivisions}</option>
                    {bundle.divisions.map((d) => (
                      <option key={d} value={d}>{d}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="roster-style" className="field-label">
                    GMM style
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
                    <option value="ALL">{t.common.allStyles}</option>
                    {bundle.styleNames.map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="roster-sort" className="field-label">
                    {t.fighters.sortLabel}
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
                    <option value="pr_dom">{t.fighters.sortDom}</option>
                    <option value="pr_vuln">{t.fighters.sortVuln}</option>
                    <option value="n_fights">{t.fighters.sortBouts}</option>
                    <option value="win_rate">{t.fighters.sortWin}</option>
                  </select>
                </div>
              </div>

              <div className="split-2" style={{ alignItems: "stretch" }}>
                <div
                  className="sheet stack-md"
                  style={{ display: "flex", flexDirection: "column", justifyContent: "space-between" }}
                >
                  <div className="row-between">
                    <h2 className="sub-title">{t.fighters.rosterTitle}</h2>
                    <span className="muted-text num">
                      {displayedCount.toLocaleString("en-US")} {t.fighters.matchingSuffix}
                    </span>
                  </div>

                  <div className="data-table-wrap">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>{t.common.fighter}</th>
                          <th>{t.common.division}</th>
                          <th className="num">{t.common.bouts}</th>
                          <th className="num">{t.common.winRate}</th>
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
                      {t.common.pageOf} {safePage + 1} / {pageCount}
                    </span>
                    <div className="row-gap">
                      <button
                        type="button"
                        className="btn btn-secondary btn-compact"
                        disabled={safePage === 0}
                        onClick={() => setPage((p) => Math.max(0, p - 1))}
                      >
                        {t.common.previous}
                      </button>
                      <button
                        type="button"
                        className="btn btn-secondary btn-compact"
                        disabled={safePage >= pageCount - 1}
                        onClick={() => setPage((p) => Math.min(pageCount - 1, p + 1))}
                      >
                        {t.common.next}
                      </button>
                    </div>
                  </div>
                </div>

                <aside className="sheet sticky-col stack-md" aria-live="polite">
                  <div className="row-between rule-bottom">
                    <div className="stack-xs">
                      <span className="muted-text">
                        {f.div} ({f.stance}) {loadingDetail ? t.common.loading : ""}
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
                      <dd className="num">{f.hgt.toFixed(0)} cm / {f.rch.toFixed(0)} cm</dd>
                    </div>
                    <div className="fact-item">
                      <dt>KO / SUB / DEC wins</dt>
                      <dd className="num">{detail.koWins} / {detail.subWins} / {detail.decWins}</dd>
                    </div>
                  </dl>

                  <div className="rule-top stack-sm">
                    <div className="row-between">
                      <h3 className="sub-title">{t.fighters.radarTitle}</h3>
                      <button
                        type="button"
                        className="chip chip-btn"
                        aria-pressed={compareMode}
                        onClick={() => {
                          const next = !compareMode;
                          setCompareMode(next);
                          if (next && !compareDetail) {
                            void selectCompare(topOpponent);
                          }
                        }}
                      >
                        {t.fighters.compareToggle}
                      </button>
                    </div>
                    {compareMode ? (
                      <div>
                        <label htmlFor="compare-select" className="field-label">
                          {t.fighters.comparePick}
                        </label>
                        <select
                          id="compare-select"
                          className="field-select"
                          value={compareDetail?.fighter.u ?? topOpponent}
                          onChange={(e) => void selectCompare(Number(e.target.value))}
                        >
                          {roster.slice(0, 80).map((item) => (
                            <option key={item.u} value={item.u}>
                              {item.name} ({item.div})
                            </option>
                          ))}
                        </select>
                      </div>
                    ) : null}
                    <FighterRadarSvg
                      primary={f}
                      secondary={compareMode ? compareDetail?.fighter : null}
                    />
                  </div>

                  <div className="rule-top stack-sm">
                    <h3 className="sub-title">{t.fighters.gmmTitle}</h3>
                    <div className="style-bar-grid">
                      {bundle.styleNames.map((name, idx) => {
                        const pct = (f.gam[idx] ?? 0) * 100;
                        const shortName = SHORT_STYLE_NAMES[idx] ?? name;
                        return (
                          <div key={name} className="style-bar-row">
                            <span className="muted-text" title={name}>
                              {shortName}
                            </span>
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
                    <h3 className="sub-title">{t.fighters.egoTitle}</h3>
                    <EgoNetworkSvg
                      fighter={f}
                      neighbors={detail.neighbors}
                      onSelectOpponent={(u) => void selectFighter(u)}
                    />
                  </div>

                  <div className="rule-top row-between">
                    <Link
                      href={`/scout?a=${f.u}&b=${compareMode && compareDetail ? compareDetail.fighter.u : topOpponent}`}
                      prefetch={true}
                      className="btn btn-primary btn-compact"
                    >
                      {t.fighters.openScout}
                    </Link>
                    <Link
                      href={`/assistant?q=${encodeURIComponent(
                        `Explain ${f.name}'s fighting style, UFC record, and Dominance PageRank.`
                      )}`}
                      prefetch={true}
                      className="btn btn-secondary btn-compact"
                    >
                      {t.fighters.askRag}
                    </Link>
                  </div>
                </aside>
              </div>
            </div>
          ) : tab === "map" ? (
            <div className="panel-enter">
              <EmbeddingMapCanvas
                onSelectFighter={(u) => {
                  setTab("roster");
                  void selectFighter(u);
                }}
              />
            </div>
          ) : (
            <div className="stack-lg panel-enter">
              <div className="sheet stack-md">
                <div>
                  <h2 className="sub-title">{t.fighters.clashTitle}</h2>
                  <p className="muted-text">{t.fighters.clashIntro}</p>
                </div>
                <StyleClashMatrix rows={bundle.styleClash} />
              </div>

              <div className="stack-md">
                <div>
                  <h2 className="sub-title">{t.fighters.archetypeTitle}</h2>
                  <p className="muted-text">{t.fighters.archetypeIntro}</p>
                </div>
                <div className="grid-3">
                  {bundle.styleProfiles.map((sp) => (
                    <div key={sp.style_id} className="sheet stack-sm">
                      <div className="row-between">
                        <span className="badge badge-neutral num">n = {sp.n_fighters_final}</span>
                        <span className="num muted-text" style={{ fontSize: "var(--text-xs)" }}>
                          S{sp.style_id}
                        </span>
                      </div>
                      <strong style={{ fontSize: "var(--text-sm)" }}>{sp.style_name}</strong>
                      <dl className="fact-list">
                        <div className="fact-item">
                          <dt>z Sig. strike / m</dt>
                          <dd className="num">{sp.z_sig_pm >= 0 ? "+" : ""}{sp.z_sig_pm.toFixed(2)}</dd>
                        </div>
                        <div className="fact-item">
                          <dt>z Takedowns</dt>
                          <dd className="num">{sp.z_td_pm >= 0 ? "+" : ""}{sp.z_td_pm.toFixed(2)}</dd>
                        </div>
                        <div className="fact-item">
                          <dt>z Sub attempts</dt>
                          <dd className="num">{sp.z_sub_pm >= 0 ? "+" : ""}{sp.z_sub_pm.toFixed(2)}</dd>
                        </div>
                        <div className="fact-item">
                          <dt>z Control share</dt>
                          <dd className="num">{sp.z_ctrl_share >= 0 ? "+" : ""}{sp.z_ctrl_share.toFixed(2)}</dd>
                        </div>
                      </dl>
                    </div>
                  ))}
                </div>
              </div>

              <div className="sheet stack-md">
                <div>
                  <h2 className="sub-title">{t.fighters.topologyTitle}</h2>
                  <p className="muted-text">{t.fighters.topologyIntro}</p>
                </div>
                <div className="data-table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Graph measure</th>
                        <th className="num">{t.common.value}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {bundle.networkStats.map((row) => (
                        <tr key={row.measure}>
                          <td>{row.measure}</td>
                          <td className="num">
                            {Number.isInteger(row.value)
                              ? row.value.toLocaleString("en-US")
                              : row.value.toFixed(4)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
