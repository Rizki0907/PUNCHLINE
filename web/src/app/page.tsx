import analyticsRaw from "@/data/analytics_bundle.json";
import scienceRaw from "@/data/science_bundle.json";
import { getCatalog } from "@/lib/catalog";
import { predictMatchup } from "@/lib/predictEngine";
import type { MatchupPrediction } from "@/lib/types";
import type { MarqueePreset } from "@/components/HeroMatchupWidget";
import {
  OverviewClient,
  type FunnelRow,
  type HgtRelRow,
  type MainResultRow,
  type PairedRow,
} from "@/components/OverviewClient";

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
    hgt_attention: HgtRelRow[];
  };
  const science = scienceRaw as unknown as {
    cleaning_funnel: FunnelRow[];
  };

  return (
    <OverviewClient
      initialPrediction={initialPrediction}
      presets={presets}
      presetPredictions={presetPredictions}
      mainResults={analytics.main_results}
      pairedRows={analytics.paired_bootstrap}
      funnel={science.cleaning_funnel}
      hgtRels={analytics.hgt_attention}
    />
  );
}
