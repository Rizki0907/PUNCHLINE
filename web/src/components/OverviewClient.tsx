"use client";

import { useState } from "react";
import Link from "next/link";
import type { MatchupPrediction } from "@/lib/types";
import { usePrefs } from "./PreferencesProvider";
import { HeroMatchupWidget, type MarqueePreset } from "./HeroMatchupWidget";

export interface MainResultRow {
  model: string;
  macroF1_tuned: number;
  CI95_low: number;
  CI95_high: number;
  ROC_AUC: number;
  PR_AUC_SUB: number;
  bal_NLL: number;
  ECE: number;
}

export interface PairedRow {
  model: string;
  p_NLL: number;
  p_mcnemar: number;
}

export interface FunnelRow {
  stage: string;
  n_fights: number;
  dropped: number;
}

export interface HgtRelRow {
  relation: string;
  source_type: string;
  edges: number;
  attention_share: number;
  edge_share: number;
  lift: number;
}

const STAGE_LABELS: Record<string, { en: string; id: string }> = {
  "1_raw_unique_fights": { en: "1. Raw scraped UFC bouts", id: "1. Laga UFC mentah hasil scrape" },
  "2_completed_events_with_date": { en: "2. Completed events with valid date", id: "2. Event selesai bertanggal valid" },
  "3_modern_era_ge_2000": { en: "3. Modern era (>= 2000)", id: "3. Era modern (>= 2000)" },
  "4_decisive_winner_no_nc_draw": { en: "4. Decisive bouts (no NC / Draw)", id: "4. Laga pasti menang (tanpa NC/Draw)" },
  "5_valid_3class_label_no_dq_ovt": { en: "5. Final 3-class cohort (KO / SUB / DEC)", id: "5. Kohort final 3 kelas (KO / SUB / DEC)" },
};

const REL_GROUPS = [
  { id: "style", label: "Style (has_style / style_has)", rels: ["style_has"], color: "var(--color-ko)" },
  { id: "div", label: "Division (in_div / div_has)", rels: ["div_has"], color: "var(--color-sub)" },
  { id: "stance", label: "Stance (has_stance / stance_has)", rels: ["stance_has"], color: "var(--color-style-4)" },
  { id: "beat", label: "Wins (beat_ko / beat_sub / beat_dec)", rels: ["beat_ko", "beat_sub", "beat_dec"], color: "var(--color-ink)" },
  { id: "lost", label: "Reverse (lost_ko / lost_sub / lost_dec)", rels: ["lost_ko", "lost_sub", "lost_dec"], color: "var(--color-dec)" },
];

export function OverviewClient({
  initialPrediction,
  presets,
  presetPredictions,
  mainResults,
  pairedRows,
  funnel,
  hgtRels,
}: {
  initialPrediction: MatchupPrediction;
  presets: MarqueePreset[];
  presetPredictions: Record<string, MatchupPrediction>;
  mainResults: MainResultRow[];
  pairedRows: PairedRow[];
  funnel: FunnelRow[];
  hgtRels: HgtRelRow[];
}) {
  const { lang, t } = usePrefs();
  const [activeRelGroup, setActiveRelGroup] = useState<string>("beat");
  const [hoveredFunnel, setHoveredFunnel] = useState<FunnelRow | null>(null);

  const pairedByModel = new Map(pairedRows.map((r) => [r.model, r]));
  const selectedGroup = REL_GROUPS.find((g) => g.id === activeRelGroup) ?? REL_GROUPS[0];
  const matchedRels = hgtRels.filter((r) => selectedGroup.rels.includes(r.relation));
  const maxFights = funnel[0]?.n_fights || 9021;

  return (
    <div className="panel-enter">
      <section className="hero-band">
        <div className="container hero-grid">
          <div className="hero-copy">
            <h1 className="hero-title">{t.home.heroTitle}</h1>
            <p className="hero-lede">{t.home.heroLede}</p>
            <div className="hero-actions">
              <Link href="/scout" prefetch={true} className="btn btn-primary">
                {t.home.ctaScout}
              </Link>
              <Link href="/fighters" prefetch={true} className="btn btn-secondary">
                {t.home.ctaModels}
              </Link>
            </div>
          </div>

          <HeroMatchupWidget
            initialPrediction={initialPrediction}
            presets={presets}
            presetPredictions={presetPredictions}
          />
        </div>
      </section>

      <section aria-label="Core benchmark figures">
        <div className="container stat-strip">
          <div className="stat-cell">
            <span className="stat-value">8,612</span>
            <span className="stat-label">{t.home.statBouts}</span>
          </div>
          <div className="stat-cell">
            <span className="stat-value">2,615</span>
            <span className="stat-label">{t.home.statNodes}</span>
          </div>
          <div className="stat-cell">
            <span className="stat-value">0.4573</span>
            <span className="stat-label">{t.home.statF1}</span>
          </div>
          <div className="stat-cell">
            <span className="stat-value">1.0338</span>
            <span className="stat-label">{t.home.statNll}</span>
          </div>
          <div className="stat-cell">
            <span className="stat-value">0.00e+00</span>
            <span className="stat-label">{t.home.statSym}</span>
          </div>
        </div>
      </section>

      <section className="page-section page-section-alt">
        <div className="container stack-lg">
          <div className="section-head" style={{ marginBottom: 0 }}>
            <div>
              <h2 className="section-title">{t.home.pipelineTitle}</h2>
              <p className="section-intro">{t.home.pipelineIntro}</p>
            </div>
            <Link href="/science" prefetch={true} className="btn btn-secondary btn-compact">
              {t.nav.science}
            </Link>
          </div>

          <div className="split-equal">
            <div className="sheet stack-md">
              <div className="row-between">
                <h3 className="sub-title">{t.home.funnelTitle}</h3>
                <span className="badge badge-pass num">8,611 / 8,612 stats</span>
              </div>
              <svg
                viewBox="0 0 540 236"
                className="chart-svg"
                role="img"
                aria-label="Horizontal waterfall of UFC cohort cleaning from 9,021 raw bouts to 8,612 modern 3-class bouts"
              >
                {(() => {
                  const minV = 7000;
                  const maxV = Math.max(maxFights + 30, 9050);
                  const plotW = 350;
                  const xOf = (v: number) => Math.max(0, Math.min(plotW, ((v - minV) / (maxV - minV)) * plotW));
                  return (
                    <>
                      {funnel.map((row, idx) => {
                        const y = 12 + idx * 41;
                        const prevN = idx === 0 ? row.n_fights : funnel[idx - 1].n_fights;
                        const xEnd = xOf(row.n_fights);
                        const xPrev = xOf(prevN);
                        const dropW = Math.max(0, xPrev - xEnd);
                        const isFinal = idx === funnel.length - 1;
                        const label = STAGE_LABELS[row.stage]?.[lang] ?? row.stage;
                        return (
                          <g
                            key={row.stage}
                            onMouseEnter={() => setHoveredFunnel(row)}
                            onMouseLeave={() => setHoveredFunnel(null)}
                            style={{ cursor: "pointer" }}
                          >
                            <text
                              x={0}
                              y={y + 11}
                              fill="var(--color-ink-2)"
                              fontSize="11"
                              fontFamily="var(--font-body)"
                            >
                              {label}
                            </text>
                            <rect
                              x={0}
                              y={y + 17}
                              width={plotW}
                              height={14}
                              rx={2}
                              fill="var(--color-paper-3)"
                            />
                            <rect
                              x={0}
                              y={y + 17}
                              width={xEnd}
                              height={14}
                              rx={2}
                              fill={isFinal ? "var(--color-dec)" : "var(--color-sub)"}
                            />
                            {row.dropped > 0 && dropW > 0 ? (
                              <>
                                <line
                                  x1={xPrev}
                                  y1={y - 10}
                                  x2={xPrev}
                                  y2={y + 17}
                                  stroke="var(--color-ko)"
                                  strokeWidth={1}
                                  strokeDasharray="2 2"
                                  opacity={0.7}
                                />
                                <rect
                                  x={xEnd}
                                  y={y + 17}
                                  width={dropW}
                                  height={14}
                                  rx={1}
                                  fill="var(--color-ko)"
                                  opacity={0.85}
                                />
                              </>
                            ) : null}
                            <text
                              x={364}
                              y={y + 28}
                              fill="var(--color-ink)"
                              fontSize="11"
                              fontWeight={isFinal ? 700 : 500}
                              fontFamily="var(--font-outlier)"
                            >
                              {row.n_fights.toLocaleString("en-US")}
                              {row.dropped > 0 ? ` (-${row.dropped})` : ""}
                            </text>
                          </g>
                        );
                      })}
                      <text
                        x={0}
                        y={228}
                        fill="var(--color-muted)"
                        fontSize="10"
                        fontFamily="var(--font-outlier)"
                      >
                        7,000 (truncated axis)
                      </text>
                      <text
                        x={xOf(maxFights)}
                        y={228}
                        textAnchor="end"
                        fill="var(--color-muted)"
                        fontSize="10"
                        fontFamily="var(--font-outlier)"
                      >
                        {maxFights.toLocaleString("en-US")}
                      </text>
                    </>
                  );
                })()}
              </svg>
              <div className="hover-strip rule-top">
                {hoveredFunnel ? (
                  <span className="num">
                    {STAGE_LABELS[hoveredFunnel.stage]?.[lang] ?? hoveredFunnel.stage}:{" "}
                    {hoveredFunnel.n_fights.toLocaleString("en-US")} ({hoveredFunnel.dropped} dropped)
                  </span>
                ) : (
                  <span className="muted-text">
                    {lang === "id"
                      ? "Arahkan kursor pada tahap untuk melihat detail pemfilteran."
                      : "Hover any stage bar to inspect filtered bout counts."}
                  </span>
                )}
              </div>
            </div>

            <div className="sheet stack-md">
              <div className="row-between">
                <h3 className="sub-title">{t.home.ontologyTitle}</h3>
                <span className="badge badge-neutral num">4 node types / 12 rels</span>
              </div>

              <svg
                viewBox="0 0 540 190"
                className="chart-svg"
                role="img"
                aria-label="12-relation heterogeneous UFC knowledge graph schema connecting Fighter nodes to Weight Class, Stance, and Fighting Style"
              >
                <line x1="150" y1="62" x2="390" y2="62" stroke={activeRelGroup === "beat" ? "var(--color-ko)" : "var(--color-rule)"} strokeWidth={activeRelGroup === "beat" ? 3 : 1.5} />
                <line x1="390" y1="84" x2="150" y2="84" stroke={activeRelGroup === "lost" ? "var(--color-sub)" : "var(--color-rule)"} strokeWidth={activeRelGroup === "lost" ? 3 : 1.5} strokeDasharray="5 3" />
                <line x1="82" y1="100" x2="82" y2="144" stroke={activeRelGroup === "div" ? "var(--color-sub)" : "var(--color-rule)"} strokeWidth={activeRelGroup === "div" ? 2.5 : 1.5} />
                <line x1="406" y1="100" x2="128" y2="144" stroke={activeRelGroup === "div" ? "var(--color-sub)" : "var(--color-rule)"} strokeWidth={activeRelGroup === "div" ? 2.5 : 1.5} opacity={activeRelGroup === "div" ? 1 : 0.65} />
                <line x1="112" y1="100" x2="246" y2="144" stroke={activeRelGroup === "stance" ? "var(--color-style-4)" : "var(--color-rule)"} strokeWidth={activeRelGroup === "stance" ? 2.5 : 1.5} />
                <line x1="428" y1="100" x2="294" y2="144" stroke={activeRelGroup === "stance" ? "var(--color-style-4)" : "var(--color-rule)"} strokeWidth={activeRelGroup === "stance" ? 2.5 : 1.5} />
                <line x1="134" y1="100" x2="412" y2="144" stroke={activeRelGroup === "style" ? "var(--color-ko)" : "var(--color-rule)"} strokeWidth={activeRelGroup === "style" ? 2.5 : 1.5} opacity={activeRelGroup === "style" ? 1 : 0.65} />
                <line x1="458" y1="100" x2="458" y2="144" stroke={activeRelGroup === "style" ? "var(--color-ko)" : "var(--color-rule)"} strokeWidth={activeRelGroup === "style" ? 2.5 : 1.5} />

                <text x="270" y="54" textAnchor="middle" fill="var(--color-ink-2)" fontSize="10" fontFamily="var(--font-outlier)">
                  beat_ko / beat_sub / beat_dec
                </text>
                <text x="270" y="99" textAnchor="middle" fill="var(--color-muted)" fontSize="10" fontFamily="var(--font-outlier)">
                  lost_ko / lost_sub / lost_dec
                </text>

                <rect x="44" y="42" width="112" height="58" rx="4" fill="var(--color-paper-3)" stroke="var(--color-ink)" strokeWidth="1.6" />
                <text x="100" y="67" textAnchor="middle" fill="var(--color-ink)" fontSize="12" fontWeight="700" fontFamily="var(--font-display)">FIGHTER A</text>
                <text x="100" y="84" textAnchor="middle" fill="var(--color-muted)" fontSize="10" fontFamily="var(--font-outlier)">2,615 nodes</text>

                <rect x="384" y="42" width="112" height="58" rx="4" fill="var(--color-paper-3)" stroke="var(--color-ink)" strokeWidth="1.6" />
                <text x="440" y="67" textAnchor="middle" fill="var(--color-ink)" fontSize="12" fontWeight="700" fontFamily="var(--font-display)">FIGHTER B</text>
                <text x="440" y="84" textAnchor="middle" fill="var(--color-muted)" fontSize="10" fontFamily="var(--font-outlier)">62 features</text>

                <rect x="24" y="144" width="134" height="36" rx="4" fill="var(--color-paper-2)" stroke="var(--color-sub)" strokeWidth="1.5" />
                <text x="91" y="166" textAnchor="middle" fill="var(--color-ink)" fontSize="11" fontFamily="var(--font-body)">Weight_Class (14)</text>

                <rect x="203" y="144" width="134" height="36" rx="4" fill="var(--color-paper-2)" stroke="var(--color-style-4)" strokeWidth="1.5" />
                <text x="270" y="166" textAnchor="middle" fill="var(--color-ink)" fontSize="11" fontFamily="var(--font-body)">Stance (5)</text>

                <rect x="382" y="144" width="134" height="36" rx="4" fill="var(--color-paper-2)" stroke="var(--color-ko)" strokeWidth="1.5" />
                <text x="449" y="166" textAnchor="middle" fill="var(--color-ink)" fontSize="11" fontFamily="var(--font-body)">Style GMM (6)</text>
              </svg>

              <div className="prompt-chips">
                {REL_GROUPS.map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    className="chip chip-btn"
                    aria-pressed={activeRelGroup === g.id}
                    onClick={() => setActiveRelGroup(g.id)}
                  >
                    {g.label.split(" ")[0]}
                  </button>
                ))}
              </div>

              <div className="rule-top row-between">
                <span className="muted-text" style={{ fontSize: "var(--text-xs)" }}>
                  {selectedGroup.label}
                </span>
                <span className="num" style={{ fontSize: "var(--text-xs)", fontWeight: 600 }}>
                  {matchedRels.map((r) => `${r.relation}: ${r.lift.toFixed(2)}x`).join(" | ")}
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="page-section">
        <div className="container stack-lg">
          <div className="section-head" style={{ marginBottom: 0 }}>
            <div>
              <h2 className="section-title">{t.home.benchTitle}</h2>
              <p className="section-intro">{t.home.benchIntro}</p>
            </div>
            <Link href="/models" prefetch={true} className="btn btn-secondary btn-compact">
              {t.home.benchCta}
            </Link>
          </div>

          <div className="data-table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>{t.common.model}</th>
                  <th className="num">Macro-F1</th>
                  <th className="num">95% CI</th>
                  <th className="num">ROC-AUC</th>
                  <th className="num">PR-AUC SUB</th>
                  <th className="num">Bal NLL</th>
                  <th className="num">ECE</th>
                  <th className="num">p_NLL vs XGB</th>
                </tr>
              </thead>
              <tbody>
                {mainResults.map((row) => {
                  const pair = pairedByModel.get(row.model);
                  const isBest = row.model === "Hybrid Meta-Stacker";
                  return (
                    <tr key={row.model} className={isBest ? "row-highlight" : undefined}>
                      <td>{row.model}</td>
                      <td className="num">{row.macroF1_tuned.toFixed(4)}</td>
                      <td className="num">
                        {row.CI95_low.toFixed(3)} to {row.CI95_high.toFixed(3)}
                      </td>
                      <td className="num">{row.ROC_AUC.toFixed(4)}</td>
                      <td className="num">{row.PR_AUC_SUB.toFixed(4)}</td>
                      <td className="num">{row.bal_NLL.toFixed(4)}</td>
                      <td className="num">{row.ECE.toFixed(4)}</td>
                      <td className="num">{pair ? pair.p_NLL.toFixed(4) : "ref"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <section className="page-section page-section-alt" style={{ paddingBlock: "var(--space-lg)" }}>
        <div className="container">
          <div
            className="sheet sheet-focal"
            style={{
              display: "flex",
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              padding: "var(--space-md) var(--space-lg)",
              gap: "var(--space-md)",
              flexWrap: "wrap",
            }}
          >
            <div className="stack-xs" style={{ minWidth: 0 }}>
              <h2 className="sub-title" style={{ margin: 0 }}>
                {lang === "id"
                  ? "Punya pertanyaan tentang hasil model, petarung, atau style clash?"
                  : "Have questions about fighters, style clashes, or model results?"}
              </h2>
              <p className="muted-text" style={{ margin: 0, fontSize: "var(--text-sm)" }}>
                {lang === "id"
                  ? "Tanyakan ke Asisten Graph-RAG kami — terhubung langsung ke 68 dokumen analisis terverifikasi dan 2.615 profil petarung."
                  : "Ask our grounded Graph-RAG Assistant — backed by 68 verified analysis chunks and 2,615 fighter cards in English or Indonesian."}
              </p>
              <div className="prompt-chips">
                {(lang === "id"
                  ? [
                      "Mengapa Hybrid Meta-Stacker unggul pada NLL?",
                      "Analisis style clash Makhachev vs Oliveira",
                      "Apa temuan utama ablasi A0–A16?",
                    ]
                  : [
                      "Why does Hybrid Meta-Stacker beat XGBoost on NLL?",
                      "Makhachev vs Oliveira style clash",
                      "What did A0–A16 ablations show?",
                    ]
                ).map((promptText) => (
                  <Link
                    key={promptText}
                    href="/assistant"
                    prefetch={true}
                    className="chip chip-btn"
                    style={{ textDecoration: "none" }}
                  >
                    {promptText}
                  </Link>
                ))}
              </div>
            </div>
            <div style={{ flexShrink: 0 }}>
              <Link href="/assistant" prefetch={true} className="btn btn-primary btn-compact">
                {lang === "id" ? "Buka Asisten RAG" : "Open RAG Assistant"}
              </Link>
            </div>
          </div>
        </div>
      </section>

      <section className="page-section">
        <div className="container stack-lg">
          <div className="section-head" style={{ marginBottom: 0 }}>
            <div>
              <h2 className="section-title">{t.home.teamTitle}</h2>
              <p className="section-intro">{t.home.teamIntro}</p>
            </div>
          </div>

          <div className="grid-4">
            {t.home.teamTracks.map((m) => (
              <div key={m.nim} className="sheet stack-sm">
                <div className="row-between">
                  <span className="badge badge-neutral">{m.role}</span>
                  <span className="num muted-text" style={{ fontSize: "var(--text-xs)" }}>
                    {m.nim}
                  </span>
                </div>
                <h3 className="sub-title">{m.name}</h3>
                <p className="muted-text" style={{ fontSize: "var(--text-xs)", lineHeight: 1.55 }}>
                  {m.focus}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
