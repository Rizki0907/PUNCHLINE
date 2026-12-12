import analyticsRaw from "@/data/analytics_bundle.json";
import scienceRaw from "@/data/science_bundle.json";
import { ModelLabClient, type ModelLabBundle } from "@/components/ModelLabClient";

export const metadata = {
  title: "Model Lab | PUNCHLINE",
  description:
    "Walk-forward GNN vs XGBoost benchmark, 95% bootstrap CIs, yearly trajectory, calibration audit, A0 to A16 ablations, HGT attention, stress-tests, and Phase 4A Graph-RAG audit.",
};

export default function ModelLabPage() {
  const analytics = analyticsRaw as unknown as Omit<ModelLabBundle, "explanations">;
  const science = scienceRaw as unknown as { explanations: ModelLabBundle["explanations"] };
  const bundle: ModelLabBundle = {
    ...analytics,
    explanations: science.explanations,
  };
  return <ModelLabClient data={bundle} />;
}
