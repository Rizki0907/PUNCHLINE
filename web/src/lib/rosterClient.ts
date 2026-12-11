import type { FighterDetailResponse } from "./fighterDetail";
import type { MatchupPrediction } from "./types";

export interface SlimFighter {
  u: number;
  id: string;
  name: string;
  div: string;
  div_id: number;
  stance: string;
  style: string;
  n_fights: number;
  win_rate: number;
  pr_dom: number;
  pr_vuln: number;
}

type CompactRosterRow = [
  number,
  string,
  string,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
];

interface RosterBundle {
  divisions: string[];
  stances: string[];
  styles: string[];
  rows: CompactRosterRow[];
}

let rosterPromise: Promise<SlimFighter[]> | null = null;
let rosterMemory: SlimFighter[] | null = null;

export function getCachedRoster(): SlimFighter[] | null {
  return rosterMemory;
}

export async function loadFullRoster(): Promise<SlimFighter[]> {
  if (rosterMemory) return rosterMemory;
  if (!rosterPromise) {
    rosterPromise = fetch("/data/roster_min.json", { cache: "force-cache" })
      .then((res) => {
        if (!res.ok) throw new Error("Failed to load roster");
        return res.json() as Promise<RosterBundle>;
      })
      .then((data) => {
        const parsed: SlimFighter[] = data.rows.map((r) => ({
          u: r[0],
          id: r[1],
          name: r[2],
          div_id: r[3],
          div: data.divisions[r[3]] ?? "",
          stance: data.stances[r[4]] ?? "Unknown",
          style: data.styles[r[5]] ?? "",
          n_fights: r[6],
          win_rate: r[7],
          pr_dom: r[8],
          pr_vuln: r[9],
        }));
        rosterMemory = parsed;
        return parsed;
      })
      .catch(() => {
        rosterPromise = null;
        return [];
      });
  }
  return rosterPromise;
}

const predictionCache = new Map<string, MatchupPrediction>();

export function buildPredictionCacheKey(
  uA: number,
  uB: number,
  divId: number,
  ctx: { isMainEvent: boolean; isApex: boolean; isPpv: boolean; isHighAltitude: boolean }
): string {
  const lo = Math.min(uA, uB);
  const hi = Math.max(uA, uB);
  return `${lo}:${hi}:${divId}:${Number(ctx.isMainEvent)}${Number(ctx.isApex)}${Number(ctx.isPpv)}${Number(ctx.isHighAltitude)}`;
}

export function getCachedPrediction(
  uA: number,
  uB: number,
  divId: number,
  ctx: { isMainEvent: boolean; isApex: boolean; isPpv: boolean; isHighAltitude: boolean }
): MatchupPrediction | undefined {
  const hit = predictionCache.get(buildPredictionCacheKey(uA, uB, divId, ctx));
  if (!hit) return undefined;
  if (hit.fighterA.u === uA && hit.fighterB.u === uB) return hit;
  return {
    ...hit,
    fighterA: hit.fighterB,
    fighterB: hit.fighterA,
  };
}

export function setCachedPrediction(
  uA: number,
  uB: number,
  divId: number,
  ctx: { isMainEvent: boolean; isApex: boolean; isPpv: boolean; isHighAltitude: boolean },
  pred: MatchupPrediction
): void {
  if (predictionCache.size > 200) {
    const firstKey = predictionCache.keys().next().value;
    if (firstKey) predictionCache.delete(firstKey);
  }
  predictionCache.set(buildPredictionCacheKey(uA, uB, divId, ctx), pred);
}

const fighterDetailCache = new Map<number, FighterDetailResponse>();

export function getCachedFighterDetail(u: number): FighterDetailResponse | undefined {
  return fighterDetailCache.get(u);
}

export function setCachedFighterDetail(u: number, detail: FighterDetailResponse): void {
  if (fighterDetailCache.size > 120) {
    const firstKey = fighterDetailCache.keys().next().value;
    if (firstKey !== undefined) fighterDetailCache.delete(firstKey);
  }
  fighterDetailCache.set(u, detail);
}
