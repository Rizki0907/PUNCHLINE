import { Suspense } from "react";
import { getCatalog } from "@/lib/catalog";
import { predictMatchup } from "@/lib/predictEngine";
import type { MatchupPrediction } from "@/lib/types";
import {
  ScoutWorkbench,
  type FighterOption,
  type ScoutPreset,
} from "@/components/ScoutWorkbench";

export const metadata = {
  title: "Tactical Scout | PUNCHLINE",
  description:
    "Symmetric UFC finish-method matchup simulator, 2,038-bout historical backtest explorer, and UFC fight card builder.",
};

const MARQUEE_NAMES: Array<[string, string, string]> = [
  ["Islam Makhachev", "Justin Gaethje", "Makhachev vs Gaethje"],
  ["Stipe Miocic", "Derrick Lewis", "Miocic vs Lewis"],
  ["Sean Strickland", "Khamzat Chimaev", "Strickland vs Chimaev"],
  ["Rose Namajunas", "Zhang Weili", "Namajunas vs Zhang"],
  ["Ian Machado Garry", "Kamaru Usman", "Garry vs Usman"],
];

export default function ScoutPage() {
  const catalog = getCatalog();

  const byName = new Map(catalog.fighters.map((f) => [f.name.toLowerCase(), f]));
  const presets: ScoutPreset[] = [];
  const presetPredictions: Record<string, MatchupPrediction> = {};
  for (const [a, b, label] of MARQUEE_NAMES) {
    const fA = byName.get(a.toLowerCase());
    const fB = byName.get(b.toLowerCase());
    if (fA && fB) {
      presets.push({ label, uA: fA.u, uB: fB.u, divId: fA.div_id });
      presetPredictions[label] = predictMatchup(fA.u, fB.u, {
        divId: fA.div_id,
        isMainEvent: true,
        isApex: false,
        isPpv: true,
        isHighAltitude: false,
      });
    }
  }

  const defaultA = presets[0]?.uA ?? 0;
  const defaultB = presets[0]?.uB ?? 1;
  const initialPrediction =
    presetPredictions[presets[0]?.label ?? ""] ??
    predictMatchup(defaultA, defaultB, {
      divId: catalog.fighters[defaultA].div_id,
      isMainEvent: true,
      isApex: false,
      isPpv: true,
      isHighAltitude: false,
    });

  const initialFighters: FighterOption[] = [...catalog.fighters]
    .sort((x, y) => y.pr_dom - x.pr_dom)
    .slice(0, 40)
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
    <Suspense fallback={null}>
      <ScoutWorkbench
        initialPrediction={initialPrediction}
        presetPredictions={presetPredictions}
        initialFighters={initialFighters}
        divisions={catalog.divisions}
        presets={presets}
      />
    </Suspense>
  );
}
