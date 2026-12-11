import { getCatalog, getFighterByU } from "./predictEngine";
import type { FighterRecord } from "./types";

export interface EgoNeighborDTO {
  opponentU: number;
  opponentName: string;
  opponentStyle: string;
  opponentDiv: string;
  bouts: Array<{
    result: "WIN" | "LOSS";
    method: "KO/TKO" | "SUB" | "DEC";
    date: string;
    division: string;
  }>;
}

export interface FighterDetailResponse {
  fighter: FighterRecord;
  neighbors: EgoNeighborDTO[];
  totalWins: number;
  totalLosses: number;
  koWins: number;
  subWins: number;
  decWins: number;
}

const METHOD_MAP: Record<number, "KO/TKO" | "SUB" | "DEC"> = {
  0: "KO/TKO",
  1: "SUB",
  2: "DEC",
};

export function buildFighterDetail(u: number): FighterDetailResponse | null {
  const catalog = getCatalog();
  const fighter = getFighterByU(u);
  if (!fighter) return null;

  const byOpponent = new Map<number, EgoNeighborDTO>();
  let totalWins = 0;
  let totalLosses = 0;
  let koWins = 0;
  let subWins = 0;
  let decWins = 0;

  for (const [wu, lu, y, date, division] of catalog.edges) {
    if (wu !== u && lu !== u) continue;
    const isWin = wu === u;
    const oppU = isWin ? lu : wu;
    const opp = getFighterByU(oppU);
    if (!opp) continue;

    const method = METHOD_MAP[y] ?? "DEC";
    if (isWin) {
      totalWins += 1;
      if (y === 0) koWins += 1;
      else if (y === 1) subWins += 1;
      else decWins += 1;
    } else {
      totalLosses += 1;
    }

    let entry = byOpponent.get(oppU);
    if (!entry) {
      entry = {
        opponentU: oppU,
        opponentName: opp.name,
        opponentStyle: opp.style,
        opponentDiv: opp.div,
        bouts: [],
      };
      byOpponent.set(oppU, entry);
    }
    entry.bouts.push({
      result: isWin ? "WIN" : "LOSS",
      method,
      date,
      division,
    });
  }

  const neighbors = Array.from(byOpponent.values()).sort((a, b) => {
    const da = a.bouts[a.bouts.length - 1]?.date ?? "";
    const db = b.bouts[b.bouts.length - 1]?.date ?? "";
    return db.localeCompare(da);
  });

  return {
    fighter,
    neighbors,
    totalWins,
    totalLosses,
    koWins,
    subWins,
    decWins,
  };
}
