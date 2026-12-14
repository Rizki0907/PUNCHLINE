"use client";

import { useMemo, useState } from "react";
import { usePrefs } from "./PreferencesProvider";
import { PageHeader } from "./PageHeader";

export interface ScienceBundle {
  card_slot_rates: Array<{ slot: string; "KO/TKO": number; SUB: number; DEC: number }>;
  apex_cage_rates: Array<{ is_apex: string; "KO/TKO": number; SUB: number; DEC: number }>;
  per_round_pacing: Array<{
    round_num: number;
    n_fighter_rounds: number;
    mean_sig_str: number;
    mean_td: number;
    mean_sub_att: number;
    mean_ctrl_sec: number;
  }>;
  division_priors: Array<{
    division: string;
    sig_pm: number;
    td_pm: number;
    sub_pm: number;
    kd_pm: number;
    ctrl_share: number;
    ko_win_rate: number;
    sub_win_rate: number;
    dec_win_rate: number;
    avg_min: number;
  }>;
  shrinkage_effect: Array<{
    feature: string;
    sd_raw_1to2_fights: number;
    sd_shrunk_1to2_fights: number;
    variance_reduction_pct: number;
  }>;
  psi_drift: Array<{ feature: string; psi_train_vs_test: number; drift_status: string }>;
  shap: {
    overall: Array<{ feature: string; mean_abs_shap: number; shap_KO: number; shap_SUB: number; shap_DEC: number }>;
    ko: Array<{ feature: string; mean_abs_shap: number; shap_KO: number; shap_SUB: number; shap_DEC: number }>;
    sub: Array<{ feature: string; mean_abs_shap: number; shap_KO: number; shap_SUB: number; shap_DEC: number }>;
    dec: Array<{ feature: string; mean_abs_shap: number; shap_KO: number; shap_SUB: number; shap_DEC: number }>;
  };
}

const PACING_METRICS = [
  { key: "mean_sig_str" as const, label: "Sig. strikes / round", unit: "str" },
  { key: "mean_td" as const, label: "Takedowns / round", unit: "td" },
  { key: "mean_sub_att" as const, label: "Sub attempts / round", unit: "att" },
  { key: "mean_ctrl_sec" as const, label: "Control time / round", unit: "sec" },
];

const DIV_METRICS = [
  { key: "ko_win_rate" as const, label: "KO/TKO rate", mult: 200, unit: "%" },
  { key: "sub_win_rate" as const, label: "SUB rate", mult: 200, unit: "%" },
  { key: "dec_win_rate" as const, label: "DEC rate", mult: 200, unit: "%" },
  { key: "sig_pm" as const, label: "Sig. strikes / min", mult: 1, unit: "/m" },
  { key: "avg_min" as const, label: "Avg bout length", mult: 1, unit: " min" },
];

const SLOT_NAMES: Record<string, string> = {
  "0_Main_Event": "Main Event (5R)",
  "1_CoMain": "Co-Main",
  "2_MainCard": "Main Card",
  "3_Prelim": "Prelims",
};

export function SportScienceClient({ data }: { data: ScienceBundle }) {
  const { t } = usePrefs();
  const [pacingKey, setPacingKey] = useState<(typeof PACING_METRICS)[number]["key"]>("mean_sig_str");
  const [hoveredRound, setHoveredRound] = useState<number | null>(null);
  const [divKey, setDivKey] = useState<(typeof DIV_METRICS)[number]["key"]>("ko_win_rate");
  const [shapTab, setShapTab] = useState<"overall" | "ko" | "sub" | "dec">("overall");

  const activePace = PACING_METRICS.find((m) => m.key === pacingKey) ?? PACING_METRICS[0];
  const paceVals = data.per_round_pacing.map((r) => r[pacingKey]);
  const paceMin = Math.min(...paceVals) * 0.85;
  const paceMax = Math.max(...paceVals) * 1.12;

  const activeDivMeta = DIV_METRICS.find((m) => m.key === divKey) ?? DIV_METRICS[0];
  const sortedDivs = useMemo(() => {
    return [...data.division_priors].sort((a, b) => b[divKey] - a[divKey]);
  }, [data.division_priors, divKey]);
  const maxDivVal = Math.max(...sortedDivs.map((d) => d[divKey] * activeDivMeta.mult), 1);

  const topPsi = data.psi_drift.slice(0, 14);
  const maxPsi = Math.max(...topPsi.map((p) => p.psi_train_vs_test), 0.6);

  const shapRows = data.shap[shapTab];
  const shapValueKey =
    shapTab === "ko"
      ? "shap_KO"
      : shapTab === "sub"
        ? "shap_SUB"
        : shapTab === "dec"
          ? "shap_DEC"
          : "mean_abs_shap";
  const maxShap = Math.max(...shapRows.map((r) => r[shapValueKey]), 0.01);

  const hoveredRoundObj =
    hoveredRound !== null
      ? data.per_round_pacing.find((r) => r.round_num === hoveredRound) ?? null
      : null;

  return (
    <div className="panel-enter">
      <PageHeader
        eyebrow="03 // Biomechanical Telemetry"
        title={t.science.title}
        intro={t.science.intro}
        stats={[
          { value: "14", label: "Divisions" },
          { value: "5", label: "Rounds" },
          { value: "4", label: "SHAP views" },
        ]}
      />

      <section className="page-section">
        <div className="container split-equal">
          <div className="sheet stack-md">
            <div>
              <h2 className="sub-title">{t.science.pacingTitle}</h2>
              <p className="muted-text" style={{ fontSize: "var(--text-xs)", marginTop: "var(--space-2xs)" }}>
                {t.science.pacingIntro}
              </p>
            </div>

            <div className="prompt-chips">
              {PACING_METRICS.map((m) => (
                <button
                  key={m.key}
                  type="button"
                  className="chip chip-btn"
                  aria-pressed={pacingKey === m.key}
                  onClick={() => setPacingKey(m.key)}
                >
                  {m.label}
                </button>
              ))}
            </div>

            <svg
              viewBox="0 0 540 220"
              className="chart-svg"
              role="img"
              aria-label={`UFC per-round pacing curve for ${activePace.label} across Rounds 1 through 5`}
            >
              {[0, 0.33, 0.66, 1].map((frac) => {
                const y = 180 - frac * 145;
                const val = paceMin + frac * (paceMax - paceMin);
                return (
                  <g key={frac}>
                    <line x1={48} y1={y} x2={516} y2={y} stroke="var(--color-rule)" strokeWidth={1} />
                    <text
                      x={42}
                      y={y + 4}
                      textAnchor="end"
                      fill="var(--color-muted)"
                      fontSize="10"
                      fontFamily="var(--font-outlier)"
                    >
                      {val.toFixed(val >= 10 ? 1 : 2)}
                    </text>
                  </g>
                );
              })}

              <polyline
                fill="none"
                stroke="var(--color-ko)"
                strokeWidth={2.5}
                points={data.per_round_pacing
                  .map((r, i) => {
                    const x = 86 + i * 100;
                    const y = 180 - ((r[pacingKey] - paceMin) / (paceMax - paceMin)) * 145;
                    return `${x},${y.toFixed(1)}`;
                  })
                  .join(" ")}
              />

              {data.per_round_pacing.map((r, i) => {
                const x = 86 + i * 100;
                const y = 180 - ((r[pacingKey] - paceMin) / (paceMax - paceMin)) * 145;
                const active = hoveredRound === r.round_num;
                return (
                  <g
                    key={r.round_num}
                    onMouseEnter={() => setHoveredRound(r.round_num)}
                    onMouseLeave={() => setHoveredRound(null)}
                    style={{ cursor: "pointer" }}
                  >
                    <circle
                      cx={x}
                      cy={y}
                      r={active ? 7 : 5}
                      fill="var(--color-ko)"
                      stroke="var(--color-paper-2)"
                      strokeWidth={2}
                    />
                    <text
                      x={x}
                      y={y - 11}
                      textAnchor="middle"
                      fill="var(--color-ink)"
                      fontSize="10"
                      fontWeight={600}
                      fontFamily="var(--font-outlier)"
                    >
                      {r[pacingKey].toFixed(r[pacingKey] >= 10 ? 1 : 3)}
                    </text>
                    <text
                      x={x}
                      y={202}
                      textAnchor="middle"
                      fill="var(--color-ink-2)"
                      fontSize="11"
                      fontFamily="var(--font-body)"
                    >
                      Round {r.round_num}
                    </text>
                  </g>
                );
              })}
            </svg>

            <div className="hover-strip rule-top">
              {hoveredRoundObj ? (
                <span className="num">
                  Round {hoveredRoundObj.round_num} (n = {hoveredRoundObj.n_fighter_rounds.toLocaleString("en-US")} fighter-rounds):{" "}
                  {hoveredRoundObj[pacingKey].toFixed(2)} {activePace.unit}
                </span>
              ) : (
                <span className="muted-text">Hover any round point to inspect sample size.</span>
              )}
            </div>
          </div>

          <div className="sheet stack-md">
            <div className="stack-sm rule-bottom">
              <div>
                <h2 className="sub-title">{t.science.slotTitle}</h2>
                <p className="muted-text" style={{ fontSize: "var(--text-xs)", marginTop: "var(--space-2xs)" }}>
                  {t.science.slotIntro}
                </p>
              </div>
              <div className="stack-sm">
                {data.card_slot_rates.map((r) => (
                  <div key={r.slot} className="stack-xs">
                    <div className="row-between" style={{ fontSize: "var(--text-xs)" }}>
                      <strong>{SLOT_NAMES[r.slot] ?? r.slot}</strong>
                      <span className="num muted-text">
                        KO {r["KO/TKO"].toFixed(1)}% / SUB {r.SUB.toFixed(1)}% / DEC {r.DEC.toFixed(1)}%
                      </span>
                    </div>
                    <div
                      className="prob-bar-track"
                      style={{
                        gridTemplateColumns: `${r["KO/TKO"]}fr ${r.SUB}fr ${r.DEC}fr`,
                      }}
                    >
                      <div className="prob-seg-ko" />
                      <div className="prob-seg-sub" />
                      <div className="prob-seg-dec" />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="stack-sm">
              <div>
                <h3 className="sub-title">{t.science.apexTitle}</h3>
                <p className="muted-text" style={{ fontSize: "var(--text-xs)", marginTop: "var(--space-2xs)" }}>
                  {t.science.apexIntro}
                </p>
              </div>
              <div className="stack-sm">
                {data.apex_cage_rates.map((r) => (
                  <div key={r.is_apex} className="stack-xs">
                    <div className="row-between" style={{ fontSize: "var(--text-xs)" }}>
                      <strong>{r.is_apex.replace(/_/g, " ")}</strong>
                      <span className="num muted-text">
                        KO {r["KO/TKO"].toFixed(1)}% / SUB {r.SUB.toFixed(1)}% / DEC {r.DEC.toFixed(1)}%
                      </span>
                    </div>
                    <div
                      className="prob-bar-track"
                      style={{
                        gridTemplateColumns: `${r["KO/TKO"]}fr ${r.SUB}fr ${r.DEC}fr`,
                      }}
                    >
                      <div className="prob-seg-ko" />
                      <div className="prob-seg-sub" />
                      <div className="prob-seg-dec" />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="page-section page-section-alt">
        <div className="container stack-md">
          <div className="row-between">
            <div>
              <h2 className="section-title">{t.science.divTitle}</h2>
              <p className="section-intro">{t.science.divIntro}</p>
            </div>
            <div className="prompt-chips">
              {DIV_METRICS.map((m) => (
                <button
                  key={m.key}
                  type="button"
                  className="chip chip-btn"
                  aria-pressed={divKey === m.key}
                  onClick={() => setDivKey(m.key)}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          <div className="sheet">
            <svg
              viewBox={`0 0 820 ${28 + sortedDivs.length * 26}`}
              className="chart-svg"
              role="img"
              aria-label={`14 UFC weight division priors ranked by ${activeDivMeta.label}`}
            >
              {sortedDivs.map((row, idx) => {
                const y = 16 + idx * 26;
                const val = row[divKey] * activeDivMeta.mult;
                const bw = Math.max(8, (val / maxDivVal) * 520);
                const fill =
                  divKey === "ko_win_rate"
                    ? "var(--color-ko)"
                    : divKey === "sub_win_rate"
                      ? "var(--color-sub)"
                      : "var(--color-dec)";
                return (
                  <g key={row.division}>
                    <text
                      x={190}
                      y={y + 13}
                      textAnchor="end"
                      fill="var(--color-ink)"
                      fontSize="11"
                      fontFamily="var(--font-body)"
                    >
                      {row.division}
                    </text>
                    <rect x={202} y={y + 2} width={520} height={14} rx={2} fill="var(--color-paper-3)" />
                    <rect x={202} y={y + 2} width={bw} height={14} rx={2} fill={fill} />
                    <text
                      x={732}
                      y={y + 13}
                      fill="var(--color-ink)"
                      fontSize="11"
                      fontFamily="var(--font-outlier)"
                    >
                      {val.toFixed(1)}{activeDivMeta.unit}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        </div>
      </section>

      <section className="page-section">
        <div className="container split-equal">
          <div className="sheet stack-md">
            <div>
              <h2 className="sub-title">{t.science.psiTitle}</h2>
              <p className="muted-text" style={{ fontSize: "var(--text-xs)", marginTop: "var(--space-2xs)" }}>
                {t.science.psiIntro}
              </p>
            </div>
            <svg
              viewBox={`0 0 560 ${36 + topPsi.length * 24}`}
              className="chart-svg"
              role="img"
              aria-label="Top 14 drifted fighter features measured by Population Stability Index with 0.10 and 0.25 thresholds"
            >
              {[0.1, 0.25].map((thr) => {
                const tx = 175 + (thr / maxPsi) * 310;
                return (
                  <g key={thr}>
                    <line
                      x1={tx}
                      y1={14}
                      x2={tx}
                      y2={18 + topPsi.length * 24}
                      stroke={thr === 0.25 ? "var(--color-ko)" : "var(--color-warn)"}
                      strokeWidth={1.2}
                      strokeDasharray="3 3"
                    />
                    <text
                      x={tx}
                      y={10}
                      textAnchor="middle"
                      fill="var(--color-muted)"
                      fontSize="9"
                      fontFamily="var(--font-outlier)"
                    >
                      PSI {thr}
                    </text>
                  </g>
                );
              })}
              {topPsi.map((row, idx) => {
                const y = 20 + idx * 24;
                const bw = Math.max(4, (row.psi_train_vs_test / maxPsi) * 310);
                const severe = row.psi_train_vs_test >= 0.25;
                return (
                  <g key={row.feature}>
                    <text
                      x={166}
                      y={y + 12}
                      textAnchor="end"
                      fill="var(--color-ink-2)"
                      fontSize="10"
                      fontFamily="var(--font-outlier)"
                    >
                      {row.feature}
                    </text>
                    <rect
                      x={175}
                      y={y + 2}
                      width={bw}
                      height={13}
                      rx={2}
                      fill={severe ? "var(--color-ko)" : "var(--color-warn)"}
                    />
                    <text
                      x={494}
                      y={y + 12}
                      fill="var(--color-ink)"
                      fontSize="10"
                      fontFamily="var(--font-outlier)"
                    >
                      {row.psi_train_vs_test.toFixed(3)}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          <div className="sheet stack-md">
            <div>
              <h2 className="sub-title">{t.science.shrinkTitle}</h2>
              <p className="muted-text" style={{ fontSize: "var(--text-xs)", marginTop: "var(--space-2xs)" }}>
                {t.science.shrinkIntro}
              </p>
            </div>
            <div className="data-table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Feature</th>
                    <th className="num">Raw SD (1 to 2 bouts)</th>
                    <th className="num">Shrunk SD</th>
                    <th className="num">Variance cut</th>
                  </tr>
                </thead>
                <tbody>
                  {data.shrinkage_effect.map((row) => (
                    <tr key={row.feature}>
                      <td className="num">{row.feature}</td>
                      <td className="num">{row.sd_raw_1to2_fights.toFixed(3)}</td>
                      <td className="num">{row.sd_shrunk_1to2_fights.toFixed(3)}</td>
                      <td className="num">
                        <span className="badge badge-pass">-{row.variance_reduction_pct.toFixed(1)}%</span>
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
        <div className="container stack-md">
          <div className="row-between">
            <div>
              <h2 className="section-title">{t.science.shapTitle}</h2>
              <p className="section-intro">{t.science.shapIntro}</p>
            </div>
            <div className="prompt-chips">
              {(
                [
                  ["overall", "Overall"],
                  ["ko", "KO/TKO"],
                  ["sub", "Submission"],
                  ["dec", "Decision"],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  className="chip chip-btn"
                  aria-pressed={shapTab === id}
                  onClick={() => setShapTab(id)}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="sheet">
            <svg
              viewBox={`0 0 820 ${24 + shapRows.length * 26}`}
              className="chart-svg"
              role="img"
              aria-label={`Top TreeSHAP symmetric matchup feature importance for ${shapTab}`}
            >
              {shapRows.map((row, idx) => {
                const y = 14 + idx * 26;
                const val = row[shapValueKey];
                const bw = Math.max(6, (val / maxShap) * 480);
                const fill =
                  shapTab === "ko"
                    ? "var(--color-ko)"
                    : shapTab === "sub"
                      ? "var(--color-sub)"
                      : shapTab === "dec"
                        ? "var(--color-dec)"
                        : "var(--color-accent)";
                return (
                  <g key={row.feature}>
                    <text
                      x={236}
                      y={y + 13}
                      textAnchor="end"
                      fill="var(--color-ink)"
                      fontSize="11"
                      fontFamily="var(--font-outlier)"
                    >
                      {row.feature}
                    </text>
                    <rect x={248} y={y + 2} width={480} height={14} rx={2} fill="var(--color-paper-3)" />
                    <rect x={248} y={y + 2} width={bw} height={14} rx={2} fill={fill} />
                    <text
                      x={738}
                      y={y + 13}
                      fill="var(--color-ink)"
                      fontSize="11"
                      fontFamily="var(--font-outlier)"
                    >
                      {val.toFixed(4)}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        </div>
      </section>
    </div>
  );
}
