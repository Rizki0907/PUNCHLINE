import { Suspense } from "react";
import analyticsRaw from "@/data/analytics_bundle.json";
import scienceRaw from "@/data/science_bundle.json";
import { getCatalog } from "@/lib/catalog";
import { buildFighterDetail } from "@/lib/fighterDetail";
import {
  FighterExplorer,
  type ExplorerBundle,
  type RosterItem,
  type StyleProfileRow,
} from "@/components/FighterExplorer";
import type { StyleClashRow } from "@/components/StyleClashMatrix";

export const metadata = {
  title: "Knowledge Graph Explorer | PUNCHLINE",
  description:
    "Explore 2,615 UFC fighter nodes, 6-axis tactical radars, directed ego-networks, 2D GNN embedding space (1,833 nodes), and GMM style-clash matrices.",
};

export default function FightersPage() {
  const catalog = getCatalog();
  const sorted = [...catalog.fighters].sort((a, b) => b.pr_dom - a.pr_dom);
  const defaultU = sorted[0]?.u ?? 0;
  const initialDetail = buildFighterDetail(defaultU)!;

  const initialRoster: RosterItem[] = sorted.slice(0, 40).map((f) => ({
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

  const analytics = analyticsRaw as unknown as {
    network_stats: Array<{ measure: string; value: number }>;
    style_clash: StyleClashRow[];
  };
  const science = scienceRaw as unknown as {
    style_profiles: StyleProfileRow[];
  };

  const bundle: ExplorerBundle = {
    styleNames: catalog.styles,
    divisions: catalog.divisions,
    networkStats: analytics.network_stats,
    styleClash: analytics.style_clash,
    styleProfiles: science.style_profiles,
  };

  return (
    <Suspense fallback={null}>
      <FighterExplorer
        initialRoster={initialRoster}
        totalCount={catalog.fighters.length}
        initialDetail={initialDetail}
        bundle={bundle}
      />
    </Suspense>
  );
}
