import { getCatalog, predictMatchup } from "@/lib/predictEngine";
import {
  ScoutWorkbench,
  type FighterOption,
  type ScoutPreset,
} from "@/components/ScoutWorkbench";

export const metadata = {
  title: "Tactical Scout | PUNCHLINE",
  description:
    "Symmetric UFC finish-method matchup predictor running R-GCN, GraphSAGE, HGT, XGBoost, and Hybrid Meta-Stacker live.",
};

const MARQUEE_NAMES: Array<[string, string, string]> = [
  ["Islam Makhachev", "Justin Gaethje", "Makhachev vs Gaethje"],
  ["Stipe Miocic", "Derrick Lewis", "Miocic vs Lewis"],
  ["Sean Strickland", "Khamzat Chimaev", "Strickland vs Chimaev"],
  ["Rose Namajunas", "Zhang Weili", "Namajunas vs Zhang"],
  ["Ian Machado Garry", "Kamaru Usman", "Garry vs Usman"],
];

export default async function ScoutPage({
  searchParams,
}: {
  searchParams: Promise<{ a?: string; b?: string }>;
}) {
  const params = await searchParams;
  const catalog = getCatalog();

  const byName = new Map(catalog.fighters.map((f) => [f.name.toLowerCase(), f]));
  const presets: ScoutPreset[] = [];
  for (const [a, b, label] of MARQUEE_NAMES) {
    const fA = byName.get(a.toLowerCase());
    const fB = byName.get(b.toLowerCase());
    if (fA && fB) {
      presets.push({ label, uA: fA.u, uB: fB.u, divId: fA.div_id });
    }
  }

  const defaultA = presets[0]?.uA ?? 0;
  const defaultB = presets[0]?.uB ?? 1;

  const parsedA = params.a !== undefined ? Number(params.a) : defaultA;
  const parsedB = params.b !== undefined ? Number(params.b) : defaultB;
  const validA = Number.isInteger(parsedA) && parsedA >= 0 && parsedA < catalog.fighters.length ? parsedA : defaultA;
  const validB =
    Number.isInteger(parsedB) && parsedB >= 0 && parsedB < catalog.fighters.length && parsedB !== validA
      ? parsedB
      : validA === defaultB
        ? defaultA
        : defaultB;

  const initialPrediction = predictMatchup(validA, validB, {
    divId: catalog.fighters[validA].div_id,
    isMainEvent: true,
    isApex: false,
    isPpv: true,
    isHighAltitude: false,
  });

  const fighterOptions: FighterOption[] = [...catalog.fighters]
    .sort((x, y) => y.pr_dom - x.pr_dom)
    .map((f) => ({
      u: f.u,
      name: f.name,
      div: f.div,
      div_id: f.div_id,
      style: f.style,
      n_fights: f.n_fights,
      pr_dom: f.pr_dom,
    }));

  return (
    <>
      <section className="page-head">
        <div className="container stack-sm">
          <h1 className="page-title">Tactical Scout</h1>
          <p className="section-intro">
            Pair any two fighters from the 2,615-node UFC graph. All six models enforce exact A/B swap invariance and output calibrated KO/TKO, Submission, and Decision probabilities.
          </p>
        </div>
      </section>

      <section className="page-section">
        <div className="container">
          <ScoutWorkbench
            initialPrediction={initialPrediction}
            fighters={fighterOptions}
            divisions={catalog.divisions}
            presets={presets}
          />
        </div>
      </section>
    </>
  );
}
