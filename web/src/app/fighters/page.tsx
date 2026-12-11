import analyticsRaw from "@/data/analytics_bundle.json";
import { getCatalog } from "@/lib/predictEngine";
import { buildFighterDetail } from "@/lib/fighterDetail";
import {
  FighterExplorer,
  type AnalyticsProps,
  type RosterItem,
} from "@/components/FighterExplorer";

export const metadata = {
  title: "Fighter Explorer | PUNCHLINE",
  description:
    "Browse 2,615 UFC fighter nodes, directed fight ego-networks, GMM fighting styles, HGT relation attention, and ablations.",
};

export default async function FightersPage({
  searchParams,
}: {
  searchParams: Promise<{ u?: string }>;
}) {
  const params = await searchParams;
  const catalog = getCatalog();

  const sorted = [...catalog.fighters].sort((a, b) => b.pr_dom - a.pr_dom);
  const defaultU = sorted[0]?.u ?? 0;
  const parsedU = params.u !== undefined ? Number(params.u) : defaultU;
  const validU =
    Number.isInteger(parsedU) && parsedU >= 0 && parsedU < catalog.fighters.length
      ? parsedU
      : defaultU;

  const initialDetail = buildFighterDetail(validU) ?? buildFighterDetail(defaultU)!;

  const roster: RosterItem[] = sorted.map((f) => ({
    u: f.u,
    id: f.id,
    name: f.name,
    div: f.div,
    stance: f.stance,
    style: f.style,
    n_fights: f.n_fights,
    win_rate: f.win_rate,
    pr_dom: f.pr_dom,
    pr_vuln: f.pr_vuln,
  }));

  const raw = analyticsRaw as unknown as {
    network_stats: AnalyticsProps["networkStats"];
    style_clash: AnalyticsProps["styleClash"];
    ablation: AnalyticsProps["ablation"];
    hgt_attention: AnalyticsProps["hgtAttention"];
    cold_start: AnalyticsProps["coldStart"];
    static_vs_wf: AnalyticsProps["staticVsWf"];
    rag_benchmark: AnalyticsProps["ragBenchmark"];
  };

  const analytics: AnalyticsProps = {
    styleNames: catalog.styles,
    divisions: catalog.divisions,
    networkStats: raw.network_stats,
    styleClash: raw.style_clash,
    ablation: raw.ablation,
    hgtAttention: raw.hgt_attention,
    coldStart: raw.cold_start,
    staticVsWf: raw.static_vs_wf,
    ragBenchmark: raw.rag_benchmark,
  };

  return (
    <>
      <section className="page-head">
        <div className="container stack-sm">
          <h1 className="page-title">Fighter Explorer</h1>
          <p className="section-intro">
            Inspect Dominance and Vulnerability PageRank, six-cluster GMM soft fighting styles, directed fight ego-networks, and full graph-model evaluation tables.
          </p>
        </div>
      </section>

      <section className="page-section">
        <div className="container">
          <FighterExplorer
            roster={roster}
            initialDetail={initialDetail}
            analytics={analytics}
          />
        </div>
      </section>
    </>
  );
}
