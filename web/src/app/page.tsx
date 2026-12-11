import Link from "next/link";
import analyticsRaw from "@/data/analytics_bundle.json";
import { getCatalog } from "@/lib/catalog";
import { predictMatchup } from "@/lib/predictEngine";
import type { MatchupPrediction } from "@/lib/types";
import { HeroMatchupWidget, type MarqueePreset } from "@/components/HeroMatchupWidget";
import { StyleClashMatrix, type StyleClashRow } from "@/components/StyleClashMatrix";
import { AblationChart, type AblationRow } from "@/components/AblationChart";

interface MainResultRow {
  model: string;
  macroF1_seed_mean: number;
  macroF1_tuned: number;
  CI95_low: number;
  CI95_high: number;
  ROC_AUC: number;
  PR_AUC_SUB: number;
  bal_NLL: number;
  ECE: number;
}

interface PairedRow {
  model: string;
  p_NLL: number;
  p_mcnemar: number;
}

interface IntegrityRow {
  test: string;
  macroF1_test: number;
  sd: number;
}

const MARQUEE_NAMES: Array<[string, string, string]> = [
  ["Islam Makhachev", "Justin Gaethje", "Makhachev vs Gaethje"],
  ["Stipe Miocic", "Derrick Lewis", "Miocic vs Lewis"],
  ["Sean Strickland", "Khamzat Chimaev", "Strickland vs Chimaev"],
  ["Rose Namajunas", "Zhang Weili", "Namajunas vs Zhang"],
  ["Ian Machado Garry", "Kamaru Usman", "Garry vs Usman"],
];

function resolvePresets(): MarqueePreset[] {
  const catalog = getCatalog();
  const byName = new Map(catalog.fighters.map((f) => [f.name.toLowerCase(), f]));
  const presets: MarqueePreset[] = [];
  for (const [a, b, label] of MARQUEE_NAMES) {
    const fA = byName.get(a.toLowerCase());
    const fB = byName.get(b.toLowerCase());
    if (fA && fB) {
      presets.push({ label, uA: fA.u, uB: fB.u, divId: fA.div_id });
    }
  }
  return presets;
}

export default function OverviewPage() {
  const presets = resolvePresets();
  const presetPredictions: Record<string, MatchupPrediction> = {};
  for (const p of presets) {
    presetPredictions[p.label] = predictMatchup(p.uA, p.uB, {
      divId: p.divId,
      isMainEvent: true,
      isApex: false,
      isPpv: true,
      isHighAltitude: false,
    });
  }
  const primary = presets[0] ?? { uA: 0, uB: 1, divId: 0, label: "Featured" };
  const initialPrediction =
    presetPredictions[primary.label] ??
    predictMatchup(primary.uA, primary.uB, {
      divId: primary.divId,
      isMainEvent: true,
      isApex: false,
      isPpv: true,
      isHighAltitude: false,
    });

  const analytics = analyticsRaw as unknown as {
    main_results: MainResultRow[];
    paired_bootstrap: PairedRow[];
    style_clash: StyleClashRow[];
    ablation: AblationRow[];
    integrity_controls: IntegrityRow[];
  };

  const pairedByModel = new Map(analytics.paired_bootstrap.map((r) => [r.model, r]));

  return (
    <>
      <section className="hero-band">
        <div className="container hero-grid">
          <div className="hero-copy">
            <h1 className="hero-title">Symmetric UFC finish-method fight graph</h1>
            <p className="hero-lede">
              Temporal heterogeneous GNN benchmark across 8,612 modern UFC bouts with calibrated KO/TKO, Submission, and Decision forecasts and zero fighter-order bias.
            </p>
            <div className="hero-actions">
              <Link href="/scout" className="btn btn-primary">
                Open Tactical Scout
              </Link>
              <Link href="/fighters" className="btn btn-secondary">
                Explore 2,615 fighters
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
            <span className="stat-label">Modern UFC decisive bouts</span>
          </div>
          <div className="stat-cell">
            <span className="stat-value">2,615</span>
            <span className="stat-label">Fighter nodes across 12 relations</span>
          </div>
          <div className="stat-cell">
            <span className="stat-value">0.4573</span>
            <span className="stat-label">Hybrid Meta-Stacker Macro-F1</span>
          </div>
          <div className="stat-cell">
            <span className="stat-value">1.0338</span>
            <span className="stat-label">Balanced NLL (p = 0.012 vs XGB)</span>
          </div>
        </div>
      </section>

      <section className="page-section">
        <div className="container stack-lg">
          <div className="section-head" style={{ marginBottom: 0 }}>
            <div>
              <h2 className="section-title">Walk-forward benchmark</h2>
              <p className="section-intro">
                Expanding 10-year rolling origin across 2023 to 2026 (n = 2,038 test bouts, 5 seeds per model). Calibration is tuned strictly on prior-year validation folds.
              </p>
            </div>
            <Link href="/fighters" className="btn btn-secondary btn-compact">
              View full diagnostics
            </Link>
          </div>

          <div className="data-table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Model</th>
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
                {analytics.main_results.map((row) => {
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
                        {pair ? pair.p_NLL.toFixed(4) : "ref"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <section className="page-section page-section-alt">
        <div className="container split-equal">
          <div className="stack-md">
            <div>
              <h2 className="section-title">Style-clash lift matrix</h2>
              <p className="section-intro">
                Six point-in-time GMM fighter styles tested across 63 division-stratified permutations. Sub specialists meeting sub specialists lift Submission finishes by 1.58x (q = 0.0189).
              </p>
            </div>
            <StyleClashMatrix rows={analytics.style_clash} />
          </div>

          <div className="stack-md">
            <div>
              <h2 className="section-title">Ablations and integrity controls</h2>
              <p className="section-intro">
                Removing message passing (A1) or reverse defeat edges (A5) drops Macro-F1 by 0.011 to 0.014, while global label shuffling collapses to random chance (0.3333).
              </p>
            </div>
            <AblationChart rows={analytics.ablation} />

            <div className="data-table-wrap rule-top">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Integrity control</th>
                    <th className="num">Test Macro-F1 / Error</th>
                  </tr>
                </thead>
                <tbody>
                  {analytics.integrity_controls.map((row) => (
                    <tr key={row.test}>
                      <td>{row.test}</td>
                      <td className="num">{row.macroF1_test.toFixed(4)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
