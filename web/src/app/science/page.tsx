import scienceRaw from "@/data/science_bundle.json";
import { SportScienceClient, type ScienceBundle } from "@/components/SportScienceClient";

export const metadata = {
  title: "Sport Science Lab | PUNCHLINE",
  description:
    "UFC per-round pacing and fatigue curves, Main Event and Apex cage finish effects, 14 weight division priors, PSI drift, and class-specific TreeSHAP drivers.",
};

export default function SportSciencePage() {
  const data = scienceRaw as unknown as ScienceBundle;
  return <SportScienceClient data={data} />;
}
