export type FinishClass = "KO/TKO" | "SUB" | "DEC";

export interface FighterStats {
  sig_pm: number;
  sig_acc: number;
  td_pm: number;
  td_def: number;
  str_def: number;
  sub_pm: number;
  kd_pm: number;
  ctrl_share: number;
  ko_win_rate: number;
  sub_win_rate: number;
  dec_win_rate: number;
  ko_loss_rate: number;
  sub_loss_rate: number;
  avg_min: number;
  r1_finish_rate: number;
  elo_norm: number;
  pr_dom_log: number;
  log_n_fights: number;
  is_debut: number;
}

export interface FighterRecord {
  u: number;
  id: string;
  name: string;
  div: string;
  div_id: number;
  stance: string;
  stance_id: number;
  style_id: number;
  style: string;
  n_fights: number;
  win_rate: number;
  pr_dom: number;
  pr_vuln: number;
  hgt: number;
  rch: number;
  wgt: number;
  ape: number;
  gam: number[];
  stats: FighterStats;
}

export type CompactEdge = [number, number, number, string, string];

export interface FightersCatalog {
  divisions: string[];
  stances: string[];
  styles: string[];
  fighters: FighterRecord[];
  edges: CompactEdge[];
  rematches: Record<string, number[]>;
}

export interface ProbTriple {
  ko: number;
  sub: number;
  dec: number;
  call: FinishClass;
}

export interface StyleClashLookup {
  styleA: string;
  styleB: string;
  nFights: number;
  koLift: number;
  koQ: number;
  subLift: number;
  subQ: number;
  decLift: number;
  decQ: number;
}

export interface MatchupPrediction {
  fighterA: FighterRecord;
  fighterB: FighterRecord;
  division: string;
  context: {
    isMainEvent: boolean;
    isApex: boolean;
    isPpv: boolean;
    isHighAltitude: boolean;
  };
  models: {
    metaStacker: ProbTriple;
    graphEnsemble: ProbTriple;
    rgcn: ProbTriple;
    graphsage: ProbTriple;
    hgt: ProbTriple;
    xgboost: ProbTriple;
  };
  symmetryError: number;
  rematchHistory: {
    count: number;
    previousFinishes: FinishClass[];
  };
  styleClash: StyleClashLookup | null;
  styleCosine: number;
  latencyMs: number;
}

export interface RetrievedChunkDTO {
  id: string;
  collection: "docs" | "fighters";
  category: string;
  title: string;
  text: string;
  score: number;
  matchedBy: string;
}

export interface RagChatResponse {
  query: string;
  language: "en" | "id";
  route: string;
  answer: string;
  citations: string[];
  retrieved: RetrievedChunkDTO[];
  detectedFighters: string[];
  detectedDivisions: string[];
  liveMatchup: MatchupPrediction | null;
  modelUsed: string;
  latencyMs: number;
}
