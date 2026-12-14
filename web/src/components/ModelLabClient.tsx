"use client";

import { useMemo, useState } from "react";
import { usePrefs } from "./PreferencesProvider";
import { PageHeader } from "./PageHeader";
import { AblationChart, type AblationRow } from "./AblationChart";
import { HgtAttentionChart, type HgtAttentionRow } from "./HgtAttentionChart";
import { ColdStartChart, type ColdStartRow } from "./ColdStartChart";

export interface ModelLabBundle {
  main_results: Array<{
    model: string;
    macroF1_tuned: number;
    CI95_low: number;
    CI95_high: number;
    ROC_AUC: number;
    PR_AUC_SUB: number;
    bal_NLL: number;
    ECE: number;
    gap_train_minus_test: number;
  }>;
  paired_bootstrap: Array<{ model: string; p_NLL: number; p_mcnemar: number }>;
  calibration: Array<{
    model: string;
    temp_T: number;
    ECE_before: number;
    ECE_after: number;
    bal_NLL_after: number;
  }>;
  diversity: Array<{ model_A: string; model_B: string; disagreement_rate: number; error_correlation: number }>;
  ablation: AblationRow[];
  hgt_attention: HgtAttentionRow[];
  cold_start: ColdStartRow[];
  yearly: Array<{
    test_year: number;
    n_test: number;
    "macroF1_Hybrid Meta-Stacker": number;
    "macroF1_Graph Ensemble": number;
    macroF1_HGT: number;
    macroF1_XGBoost: number;
    "balNLL_Hybrid Meta-Stacker": number;
    "balNLL_Graph Ensemble": number;
    balNLL_HGT: number;
    balNLL_XGBoost: number;
  }>;
  static_vs_wf: Array<{
    protocol: string;
    model: string;
    macro_f1: number;
    bal_NLL: number;
    ECE: number;
  }>;
  subgroups: Array<{
    subgroup: string;
    n: number;
    macroF1_XGBoost: number;
    "macroF1_R-GCN": number;
    macroF1_GraphSAGE: number;
    macroF1_HGT: number;
    "macroF1_Graph Ensemble": number;
    "macroF1_Hybrid Meta-Stacker": number;
  }>;
  integrity_controls: Array<{ test: string; macroF1_test: number; sd: number }>;
  perturbations: Array<{ perturbation: string; level: number; "R-GCN": number; XGBoost: number | null }>;
  explanations: Array<{ fight: string; prediction: string; past_fight: string; delta_prob: number }>;
  rag_benchmark: Array<{
    retriever: string;
    dim: number;
    hit_at_1: number;
    hit_at_5: number;
    mrr_at_5: number;
    en_hit_at_5: number;
    id_hit_at_5: number;
    mean_latency_ms: number;
  }>;
  rag_guardrails: Array<{
    test_id: string;
    type: string;
    lang: string;
    query: string;
    actual_route: string;
    passed: boolean;
    latency_ms: number;
  }>;
}

const YEARLY_SERIES = [
  { id: "Hybrid Meta-Stacker", f1Key: "macroF1_Hybrid Meta-Stacker" as const, nllKey: "balNLL_Hybrid Meta-Stacker" as const, color: "var(--color-ko)" },
  { id: "Graph Ensemble", f1Key: "macroF1_Graph Ensemble" as const, nllKey: "balNLL_Graph Ensemble" as const, color: "var(--color-sub)" },
  { id: "HGT", f1Key: "macroF1_HGT" as const, nllKey: "balNLL_HGT" as const, color: "var(--color-style-4)" },
  { id: "XGBoost", f1Key: "macroF1_XGBoost" as const, nllKey: "balNLL_XGBoost" as const, color: "var(--color-ink)" },
];

export function ModelLabClient({ data }: { data: ModelLabBundle }) {
  const { lang, t } = usePrefs();
  const [sortCol, setSortCol] = useState<"macroF1_tuned" | "ROC_AUC" | "PR_AUC_SUB" | "bal_NLL" | "ECE">("macroF1_tuned");
  const [yearlyMetric, setYearlyMetric] = useState<"f1" | "nll">("f1");
  const [perturbType, setPerturbType] = useState<"edge dropout" | "feature noise (std)" | "feature masking (prob)">("edge dropout");

  const explainFights = useMemo(
    () => Array.from(new Set(data.explanations.map((e) => e.fight))),
    [data.explanations]
  );
  const [selectedFight, setSelectedFight] = useState<string>(explainFights[0] ?? "");

  const pairedByModel = useMemo(
    () => new Map(data.paired_bootstrap.map((r) => [r.model, r])),
    [data.paired_bootstrap]
  );

  const sortedMain = useMemo(() => {
    const asc = sortCol === "bal_NLL" || sortCol === "ECE";
    return [...data.main_results].sort((a, b) =>
      asc ? a[sortCol] - b[sortCol] : b[sortCol] - a[sortCol]
    );
  }, [data.main_results, sortCol]);

  const forestModels = data.main_results.filter((m) => m.macroF1_tuned > 0.35);
  const fMin = 0.415;
  const fMax = 0.49;
  const fx = (v: number) => 170 + ((v - fMin) / (fMax - fMin)) * 310;

  const yMin = yearlyMetric === "f1" ? 0.42 : 1.02;
  const yMax = yearlyMetric === "f1" ? 0.49 : 1.062;
  const yy = (v: number) => 185 - ((v - yMin) / (yMax - yMin)) * 145;

  const activePerturb = data.perturbations.filter((p) => p.perturbation === perturbType);
  const pLevels = activePerturb.map((p) => p.level);
  const pMaxLevel = Math.max(...pLevels, 1);

  const activeExplanations = data.explanations.filter((e) => e.fight === selectedFight);

  return (
    <div className="panel-enter">
      <PageHeader
        eyebrow="04 // Benchmark & Audit Suite"
        title={t.models.title}
        intro={t.models.intro}
        stats={[
          { value: "2,038", label: "Test bouts" },
          { value: "17", label: "Ablations" },
          { value: "13/13", label: "RAG audit" },
        ]}
      />

      <section className="page-section">
        <div className="container stack-lg">
          <div className="section-head" style={{ marginBottom: 0 }}>
            <div>
              <h2 className="section-title">{t.models.leaderTitle}</h2>
              <p className="section-intro">{t.models.leaderIntro}</p>
            </div>
          </div>

          <div className="sheet">
            <div className="data-table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>{t.common.model}</th>
                    <th className="num">
                      <button type="button" className="sort-th-btn" onClick={() => setSortCol("macroF1_tuned")}>
                        Macro-F1 {sortCol === "macroF1_tuned" ? "v" : ""}
                      </button>
                    </th>
                    <th className="num">95% CI</th>
                    <th className="num">
                      <button type="button" className="sort-th-btn" onClick={() => setSortCol("ROC_AUC")}>
                        ROC-AUC {sortCol === "ROC_AUC" ? "v" : ""}
                      </button>
                    </th>
                    <th className="num">
                      <button type="button" className="sort-th-btn" onClick={() => setSortCol("PR_AUC_SUB")}>
                        PR-AUC SUB {sortCol === "PR_AUC_SUB" ? "v" : ""}
                      </button>
                    </th>
                    <th className="num">
                      <button type="button" className="sort-th-btn" onClick={() => setSortCol("bal_NLL")}>
                        Bal NLL {sortCol === "bal_NLL" ? "^" : ""}
                      </button>
                    </th>
                    <th className="num">
                      <button type="button" className="sort-th-btn" onClick={() => setSortCol("ECE")}>
                        ECE {sortCol === "ECE" ? "^" : ""}
                      </button>
                    </th>
                    <th className="num">p_NLL / McNemar</th>
                  </tr>
                </thead>
                <tbody>
                  {sortedMain.map((row) => {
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
                        <td className="num">
                          {pair ? `${pair.p_NLL.toFixed(3)} / ${pair.p_mcnemar.toFixed(3)}` : "ref"}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <div className="split-equal">
            <div className="sheet stack-md">
              <h3 className="sub-title">{t.models.forestTitle}</h3>
              <svg
                viewBox={`0 0 560 ${38 + forestModels.length * 28}`}
                className="chart-svg"
                role="img"
                aria-label="95 percent bootstrap confidence intervals for Macro-F1 across trained ML and GNN models"
              >
                {[0.42, 0.44, 0.46, 0.48].map((tick) => {
                  const tx = fx(tick);
                  return (
                    <g key={tick}>
                      <line
                        x1={tx}
                        y1={12}
                        x2={tx}
                        y2={18 + forestModels.length * 28}
                        stroke="var(--color-rule)"
                        strokeWidth={1}
                        strokeDasharray="3 3"
                      />
                      <text
                        x={tx}
                        y={32 + forestModels.length * 28}
                        textAnchor="middle"
                        fill="var(--color-muted)"
                        fontSize="10"
                        fontFamily="var(--font-outlier)"
                      >
                        {tick.toFixed(2)}
                      </text>
                    </g>
                  );
                })}
                {forestModels.map((m, idx) => {
                  const y = 24 + idx * 28;
                  const xLo = fx(m.CI95_low);
                  const xHi = fx(m.CI95_high);
                  const xMid = fx(m.macroF1_tuned);
                  const isBest = m.model === "Hybrid Meta-Stacker";
                  return (
                    <g key={m.model}>
                      <text
                        x={160}
                        y={y + 4}
                        textAnchor="end"
                        fill="var(--color-ink)"
                        fontSize="11"
                        fontWeight={isBest ? 700 : 400}
                        fontFamily="var(--font-body)"
                      >
                        {m.model}
                      </text>
                      <line
                        x1={xLo}
                        y1={y}
                        x2={xHi}
                        y2={y}
                        stroke={isBest ? "var(--color-ko)" : "var(--color-sub)"}
                        strokeWidth={2.5}
                      />
                      <circle
                        cx={xMid}
                        cy={y}
                        r={isBest ? 5.5 : 4}
                        fill={isBest ? "var(--color-ko)" : "var(--color-sub)"}
                      />
                      <text
                        x={492}
                        y={y + 4}
                        fill="var(--color-ink)"
                        fontSize="10"
                        fontFamily="var(--font-outlier)"
                      >
                        {m.macroF1_tuned.toFixed(4)}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>

            <div className="sheet stack-md">
              <div className="row-between">
                <h3 className="sub-title">{t.models.yearlyTitle}</h3>
                <div className="prompt-chips">
                  <button
                    type="button"
                    className="chip chip-btn"
                    aria-pressed={yearlyMetric === "f1"}
                    onClick={() => setYearlyMetric("f1")}
                  >
                    Macro-F1
                  </button>
                  <button
                    type="button"
                    className="chip chip-btn"
                    aria-pressed={yearlyMetric === "nll"}
                    onClick={() => setYearlyMetric("nll")}
                  >
                    Balanced NLL
                  </button>
                </div>
              </div>

              <svg
                viewBox="0 0 540 225"
                className="chart-svg"
                role="img"
                aria-label={`Walk-forward yearly trajectory from 2023 to 2026 for ${yearlyMetric}`}
              >
                {[0, 0.33, 0.66, 1].map((frac) => {
                  const y = 185 - frac * 145;
                  const val = yMin + frac * (yMax - yMin);
                  return (
                    <g key={frac}>
                      <line x1={54} y1={y} x2={510} y2={y} stroke="var(--color-rule)" strokeWidth={1} />
                      <text x={48} y={y + 4} textAnchor="end" fill="var(--color-muted)" fontSize="10" fontFamily="var(--font-outlier)">
                        {val.toFixed(3)}
                      </text>
                    </g>
                  );
                })}

                {YEARLY_SERIES.map((s) => {
                  const pts = data.yearly
                    .map((row, i) => {
                      const x = 92 + i * 126;
                      const v = yearlyMetric === "f1" ? row[s.f1Key] : row[s.nllKey];
                      return `${x},${yy(v).toFixed(1)}`;
                    })
                    .join(" ");
                  return (
                    <g key={s.id}>
                      <polyline fill="none" stroke={s.color} strokeWidth={s.id === "Hybrid Meta-Stacker" ? 2.6 : 1.8} points={pts} />
                      {data.yearly.map((row, i) => {
                        const x = 92 + i * 126;
                        const v = yearlyMetric === "f1" ? row[s.f1Key] : row[s.nllKey];
                        return <circle key={row.test_year} cx={x} cy={yy(v)} r={4} fill={s.color} />;
                      })}
                    </g>
                  );
                })}

                {data.yearly.map((row, i) => (
                  <text
                    key={row.test_year}
                    x={92 + i * 126}
                    y={208}
                    textAnchor="middle"
                    fill="var(--color-ink-2)"
                    fontSize="11"
                    fontFamily="var(--font-outlier)"
                  >
                    {row.test_year} (n={row.n_test})
                  </text>
                ))}
              </svg>

              <div className="prob-legend" style={{ fontSize: "var(--text-xs)" }}>
                {YEARLY_SERIES.map((s) => (
                  <span key={s.id} className="legend-item">
                    <span className="swatch" style={{ background: s.color }} />
                    <span>{s.id}</span>
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="page-section page-section-alt">
        <div className="container stack-lg">
          <div className="section-head" style={{ marginBottom: 0 }}>
            <div>
              <h2 className="section-title">
                {lang === "id"
                  ? "Kalibrasi, Diversitas & Atensi HGT"
                  : "Calibration, Diversity & HGT Attention"}
              </h2>
              <p className="section-intro">
                {lang === "id"
                  ? "Audit temperature scaling, ketidaksepakatan antar-model, dan lift atensi per relasi pada HGT."
                  : "Temperature-scaling calibration audit, pairwise model disagreement, and HGT relation-level attention lift."}
              </p>
            </div>
          </div>

          <div className="split-equal">
          <div className="sheet stack-md">
            <div>
              <h2 className="sub-title">{t.models.calTitle}</h2>
              <p className="muted-text" style={{ fontSize: "var(--text-xs)", marginTop: "var(--space-2xs)" }}>
                {t.models.calIntro}
              </p>
            </div>
            <div className="data-table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>{t.common.model}</th>
                    <th className="num">Temp T</th>
                    <th className="num">ECE before</th>
                    <th className="num">ECE after</th>
                    <th className="num">Bal NLL</th>
                  </tr>
                </thead>
                <tbody>
                  {data.calibration.map((row) => (
                    <tr key={row.model} className={row.model === "Hybrid Meta-Stacker" ? "row-highlight" : undefined}>
                      <td>{row.model}</td>
                      <td className="num">{row.temp_T.toFixed(3)}</td>
                      <td className="num">{row.ECE_before.toFixed(4)}</td>
                      <td className="num">{row.ECE_after.toFixed(4)}</td>
                      <td className="num">{row.bal_NLL_after.toFixed(4)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="rule-top stack-sm">
              <h3 className="sub-title">{t.models.staticTitle}</h3>
              <div className="data-table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Protocol</th>
                      <th>{t.common.model}</th>
                      <th className="num">Macro-F1</th>
                      <th className="num">Bal NLL</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.static_vs_wf.map((row) => (
                      <tr key={`${row.protocol}-${row.model}`}>
                        <td>{row.protocol}</td>
                        <td>{row.model}</td>
                        <td className="num">{row.macro_f1.toFixed(4)}</td>
                        <td className="num">{row.bal_NLL.toFixed(4)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          <div className="sheet stack-md">
            <div>
              <h2 className="sub-title">{t.models.divTitle}</h2>
              <p className="muted-text" style={{ fontSize: "var(--text-xs)", marginTop: "var(--space-2xs)" }}>
                {t.models.divIntro}
              </p>
            </div>
            <div className="data-table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Model pair</th>
                    <th className="num">Disagreement</th>
                    <th className="num">Error corr</th>
                  </tr>
                </thead>
                <tbody>
                  {data.diversity.map((row) => (
                    <tr key={`${row.model_A}-${row.model_B}`}>
                      <td>{row.model_A} vs {row.model_B}</td>
                      <td className="num">{(row.disagreement_rate * 100).toFixed(1)}%</td>
                      <td className="num">{row.error_correlation.toFixed(3)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="rule-top stack-sm">
              <h3 className="sub-title">{t.models.hgtTitle}</h3>
              <HgtAttentionChart rows={data.hgt_attention} />
            </div>
          </div>
        </div>
        </div>
      </section>

      <section className="page-section">
        <div className="container stack-lg">
          <div className="section-head" style={{ marginBottom: 0 }}>
            <div>
              <h2 className="section-title">
                {lang === "id"
                  ? "Ablasi A0–A16, Cold-Start & Eksplanasi"
                  : "Ablations (A0–A16), Cold-Start & Explanations"}
              </h2>
              <p className="section-intro">
                {lang === "id"
                  ? "Kontribusi komponen graf pada R-GCN, performa berdasarkan pengalaman petarung, dan eksplanasi LOEO."
                  : "Controlled R-GCN component ablations, performance across experience tiers, and leave-one-edge-out explanations."}
              </p>
            </div>
          </div>

          <div className="split-equal">
          <div
            className="sheet stack-md"
            style={{ display: "flex", flexDirection: "column", justifyContent: "space-between" }}
          >
            <div>
              <h2 className="sub-title">{t.models.ablationTitle}</h2>
              <p className="muted-text" style={{ fontSize: "var(--text-xs)", marginTop: "var(--space-2xs)" }}>
                {t.models.ablationIntro}
              </p>
            </div>
            <AblationChart rows={data.ablation} />
            {(() => {
              const base = data.ablation.find((r) => r.variant.startsWith("A0"));
              if (!base) return null;
              return (
                <div className="data-table-wrap rule-top">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Reference baseline</th>
                        <th className="num">Macro-F1</th>
                        <th className="num">SD</th>
                        <th className="num">Bal NLL</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <td style={{ fontSize: "var(--text-xs)", fontWeight: 600 }}>{base.variant}</td>
                        <td className="num" style={{ fontSize: "var(--text-xs)", fontWeight: 600 }}>
                          {base.test_macroF1_mean.toFixed(4)}
                        </td>
                        <td className="num" style={{ fontSize: "var(--text-xs)" }}>
                          {base.test_macroF1_sd.toFixed(4)}
                        </td>
                        <td className="num" style={{ fontSize: "var(--text-xs)" }}>
                          {base.test_bal_NLL.toFixed(4)}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              );
            })()}
          </div>

          <div
            className="sheet stack-md"
            style={{ display: "flex", flexDirection: "column", justifyContent: "space-between" }}
          >
            <div>
              <h2 className="sub-title">{t.models.coldTitle}</h2>
              <p className="muted-text" style={{ fontSize: "var(--text-xs)", marginTop: "var(--space-2xs)" }}>
                {t.models.coldIntro}
              </p>
            </div>
            <ColdStartChart rows={data.cold_start} />
            <div className="data-table-wrap rule-top">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Experience tier</th>
                    <th className="num">n</th>
                    <th>Best model</th>
                    <th className="num">Macro-F1</th>
                  </tr>
                </thead>
                <tbody>
                  {data.cold_start.map((r) => {
                    const best = [
                      { name: "HGT", v: r.macroF1_HGT },
                      { name: "Graph Ensemble", v: r["macroF1_Graph Ensemble"] },
                      { name: "XGBoost", v: r.macroF1_XGBoost },
                    ].sort((a, b) => b.v - a.v)[0];
                    return (
                      <tr key={r.min_experience}>
                        <td style={{ fontSize: "var(--text-xs)" }}>{r.min_experience}</td>
                        <td className="num" style={{ fontSize: "var(--text-xs)" }}>{r.n_test}</td>
                        <td style={{ fontSize: "var(--text-xs)" }}>{best.name}</td>
                        <td className="num" style={{ fontSize: "var(--text-xs)", fontWeight: 600 }}>
                          {best.v.toFixed(4)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
          </div>

          <div className="sheet stack-md">
            <div>
              <h3 className="sub-title">{t.models.explainTitle}</h3>
              <p className="muted-text" style={{ fontSize: "var(--text-xs)", marginTop: "var(--space-2xs)" }}>
                {t.models.explainIntro}
              </p>
            </div>
            <div className="prompt-chips">
              {explainFights.map((fName) => (
                <button
                  key={fName}
                  type="button"
                  className="chip chip-btn"
                  aria-pressed={selectedFight === fName}
                  onClick={() => setSelectedFight(fName)}
                >
                  {fName}
                </button>
              ))}
            </div>
            <div className="data-table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Historical edge removed</th>
                      <th className="num">Delta prob</th>
                    </tr>
                  </thead>
                  <tbody>
                    {activeExplanations.map((e, i) => (
                      <tr key={i}>
                        <td style={{ fontSize: "var(--text-xs)" }}>{e.past_fight}</td>
                        <td className="num" style={{ fontSize: "var(--text-xs)" }}>
                          {e.delta_prob >= 0 ? "+" : ""}{e.delta_prob.toFixed(5)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
          </div>
        </div>
      </section>

      <section className="page-section page-section-alt">
        <div className="container stack-lg">
          <div className="section-head" style={{ marginBottom: 0 }}>
            <div>
              <h2 className="section-title">
                {lang === "id"
                  ? "Subgrup, Ketahanan & Guardrail"
                  : "Subgroups, Robustness & Guardrails"}
              </h2>
              <p className="section-intro">
                {lang === "id"
                  ? "Performa per irisan laga, uji perturbasi graf/fitur, serta verifikasi guardrail Graph-RAG."
                  : "Slice-level Macro-F1, graph and feature perturbation stress tests, and Graph-RAG guardrail checks."}
              </p>
            </div>
          </div>
          <div className="sheet stack-md">
            <div>
              <h2 className="sub-title">{t.models.subgroupTitle}</h2>
              <p className="muted-text">{t.models.subgroupIntro}</p>
            </div>
            <div className="data-table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Subgroup slice</th>
                    <th className="num">n</th>
                    <th className="num">Meta-Stacker</th>
                    <th className="num">Graph Ens</th>
                    <th className="num">HGT</th>
                    <th className="num">GraphSAGE</th>
                    <th className="num">R-GCN</th>
                    <th className="num">XGBoost</th>
                  </tr>
                </thead>
                <tbody>
                  {data.subgroups.map((r) => (
                    <tr key={r.subgroup}>
                      <td>{r.subgroup}</td>
                      <td className="num">{r.n}</td>
                      <td className="num">{r["macroF1_Hybrid Meta-Stacker"].toFixed(4)}</td>
                      <td className="num">{r["macroF1_Graph Ensemble"].toFixed(4)}</td>
                      <td className="num">{r.macroF1_HGT.toFixed(4)}</td>
                      <td className="num">{r.macroF1_GraphSAGE.toFixed(4)}</td>
                      <td className="num">{r["macroF1_R-GCN"].toFixed(4)}</td>
                      <td className="num">{r.macroF1_XGBoost.toFixed(4)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="split-equal">
            <div className="sheet stack-md">
              <div className="row-between">
                <h2 className="sub-title">{t.models.perturbTitle}</h2>
                <div className="prompt-chips">
                  {(
                    [
                      ["edge dropout", "Edge dropout"],
                      ["feature noise (std)", "Feature noise"],
                      ["feature masking (prob)", "Masking"],
                    ] as const
                  ).map(([id, lbl]) => (
                    <button
                      key={id}
                      type="button"
                      className="chip chip-btn"
                      aria-pressed={perturbType === id}
                      onClick={() => setPerturbType(id)}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
              </div>

              <svg
                viewBox="0 0 540 210"
                className="chart-svg"
                role="img"
                aria-label={`Robustness perturbation stability curve for ${perturbType}`}
              >
                {[0.40, 0.42, 0.44, 0.46].map((tick) => {
                  const y = 175 - ((tick - 0.395) / 0.07) * 140;
                  return (
                    <g key={tick}>
                      <line x1={48} y1={y} x2={510} y2={y} stroke="var(--color-rule)" strokeWidth={1} />
                      <text x={42} y={y + 4} textAnchor="end" fill="var(--color-muted)" fontSize="10" fontFamily="var(--font-outlier)">
                        {tick.toFixed(2)}
                      </text>
                    </g>
                  );
                })}
                <polyline
                  fill="none"
                  stroke="var(--color-ko)"
                  strokeWidth={2.5}
                  points={activePerturb
                    .map((p) => {
                      const x = 66 + (p.level / pMaxLevel) * 425;
                      const y = 175 - ((p["R-GCN"] - 0.395) / 0.07) * 140;
                      return `${x.toFixed(1)},${y.toFixed(1)}`;
                    })
                    .join(" ")}
                />
                {activePerturb.some((p) => p.XGBoost !== null) ? (
                  <polyline
                    fill="none"
                    stroke="var(--color-sub)"
                    strokeWidth={2}
                    strokeDasharray="5 3"
                    points={activePerturb
                      .filter((p) => p.XGBoost !== null)
                      .map((p) => {
                        const x = 66 + (p.level / pMaxLevel) * 425;
                        const y = 175 - (((p.XGBoost ?? 0.42) - 0.395) / 0.07) * 140;
                        return `${x.toFixed(1)},${y.toFixed(1)}`;
                      })
                      .join(" ")}
                  />
                ) : null}
                {activePerturb.map((p) => {
                  const x = 66 + (p.level / pMaxLevel) * 425;
                  const y = 175 - ((p["R-GCN"] - 0.395) / 0.07) * 140;
                  return (
                    <g key={p.level}>
                      <circle cx={x} cy={y} r={4} fill="var(--color-ko)" />
                      <text x={x} y={196} textAnchor="middle" fill="var(--color-muted)" fontSize="10" fontFamily="var(--font-outlier)">
                        {p.level}
                      </text>
                    </g>
                  );
                })}
              </svg>

              <div className="data-table-wrap rule-top">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Integrity control</th>
                      <th className="num">Macro-F1 / Error</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.integrity_controls.map((r) => (
                      <tr key={r.test}>
                        <td>{r.test}</td>
                        <td className="num">{r.macroF1_test.toFixed(4)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="sheet stack-md">
              <div>
                <h2 className="sub-title">{t.models.ragTitle}</h2>
                <p className="muted-text" style={{ fontSize: "var(--text-xs)", marginTop: "var(--space-2xs)" }}>
                  {t.models.ragIntro}
                </p>
              </div>
              <div className="data-table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Retriever</th>
                      <th className="num">Hit@5</th>
                      <th className="num">MRR@5</th>
                      <th className="num" style={{ whiteSpace: "nowrap" }}>EN / ID</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.rag_benchmark.map((r) => (
                      <tr key={r.retriever} className={r.hit_at_5 >= 0.999 ? "row-highlight" : undefined}>
                        <td style={{ fontSize: "var(--text-xs)" }}>{r.retriever}</td>
                        <td className="num">{r.hit_at_5.toFixed(3)}</td>
                        <td className="num">{r.mrr_at_5.toFixed(3)}</td>
                        <td className="num" style={{ whiteSpace: "nowrap" }}>
                          {r.en_hit_at_5.toFixed(2)} / {r.id_hit_at_5.toFixed(2)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="data-table-wrap rule-top">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Index &amp; evaluation</th>
                      <th className="num">Value</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td>Indexed corpus</td>
                      <td className="num">2,683 chunks (68 docs, 2,615 fighters)</td>
                    </tr>
                    <tr>
                      <td>Bilingual eval set</td>
                      <td className="num">24 queries (12 EN / 12 ID)</td>
                    </tr>
                    <tr>
                      <td>Int8 index footprint</td>
                      <td className="num">4.00 MB (zero Hit@5 drop)</td>
                    </tr>
                    <tr>
                      <td>Top dense retriever</td>
                      <td className="num">1.000 Hit@5 / 0.948 MRR@5</td>
                    </tr>
                    <tr>
                      <td>Guardrail &amp; Q&amp;A audit</td>
                      <td className="num">13 / 13 PASS</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          <div className="sheet stack-md">
            <div className="row-between">
              <h2 className="sub-title">{t.models.guardrailTitle}</h2>
              <span className="mono-label">12 EN / ID queries + rule gates</span>
            </div>
            <div className="data-table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Route</th>
                    <th className="num">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {data.rag_guardrails.map((g) => (
                    <tr key={g.test_id}>
                      <td className="num">{g.test_id} ({g.lang})</td>
                      <td className="num" style={{ fontSize: "var(--text-xs)" }}>{g.actual_route}</td>
                      <td className="num">
                        <span className="badge badge-pass">{g.passed ? "PASS" : "FAIL"}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
