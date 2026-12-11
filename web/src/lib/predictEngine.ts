import fightersCatalogRaw from "@/data/fighters_catalog.json";
import modelBundleRaw from "@/data/model_inference_bundle.json";
import analyticsBundleRaw from "@/data/analytics_bundle.json";
import type {
  FightersCatalog,
  FighterRecord,
  FinishClass,
  MatchupPrediction,
  ProbTriple,
  StyleClashLookup,
} from "./types";

const CLASSES: FinishClass[] = ["KO/TKO", "SUB", "DEC"];

interface HeadWeights {
  w0: number[][];
  b0: number[];
  ln_w: number[];
  ln_b: number[];
  w1: number[][];
  b1: number[];
}

interface GnnModelData {
  hf: number[][];
  head: {
    fusion_gate: number;
    graph_head: HeadWeights;
    skip_head: HeadWeights;
  };
  temperature: number;
  multipliers: number[];
}

interface CompactTree {
  c: number;
  l: number[];
  r: number[];
  f: number[];
  t: number[];
  w: number[];
  d: number[];
}

interface ModelBundle {
  e_mu: number[];
  e_sd: number[];
  gdiv: number[][];
  is_women: number[];
  xq_qmax: number[][];
  gnn: {
    "R-GCN": GnnModelData;
    GraphSAGE: GnnModelData;
    HGT: GnnModelData;
  };
  xgb: {
    base_scores: number[];
    trees: CompactTree[];
    temperature: number;
    multipliers: number[];
  };
  ensemble: {
    weights: { "R-GCN": number; GraphSAGE: number; HGT: number };
    temperature: number;
    multipliers: number[];
  };
  stacker: {
    coef: number[][];
    intercept: number[];
    scaler_mean: number[];
    scaler_scale: number[];
    ctx_indices: number[];
    temperature: number;
    multipliers: number[];
  };
  parity_verified: {
    max_diff_ens: number;
    max_diff_stacker: number;
    max_symmetry_err: number;
  };
}

interface StyleClashCsvRow {
  style_A: string;
  style_B: string;
  outcome: string;
  n_fight: number;
  lift: number;
  q_BH: number;
}

const catalog = fightersCatalogRaw as unknown as FightersCatalog;
const bundle = modelBundleRaw as unknown as ModelBundle;
const styleClashRows = (analyticsBundleRaw as { style_clash: StyleClashCsvRow[] }).style_clash;

const fighterByU = new Map<number, FighterRecord>();
const fighterById = new Map<string, FighterRecord>();
for (const f of catalog.fighters) {
  fighterByU.set(f.u, f);
  fighterById.set(f.id, f);
}

export function getCatalog(): FightersCatalog {
  return catalog;
}

export function getFighterByU(u: number): FighterRecord | undefined {
  return fighterByU.get(u);
}

export function getFighterById(id: string): FighterRecord | undefined {
  return fighterById.get(id);
}

function softmax3(logits: [number, number, number]): [number, number, number] {
  const m = Math.max(logits[0], logits[1], logits[2]);
  const e0 = Math.exp(logits[0] - m);
  const e1 = Math.exp(logits[1] - m);
  const e2 = Math.exp(logits[2] - m);
  const s = e0 + e1 + e2;
  return [e0 / s, e1 / s, e2 / s];
}

function applyTemp(probs: [number, number, number], temp: number): [number, number, number] {
  const t = Math.max(temp, 1e-6);
  return softmax3([
    Math.log(Math.max(probs[0], 1e-12)) / t,
    Math.log(Math.max(probs[1], 1e-12)) / t,
    Math.log(Math.max(probs[2], 1e-12)) / t,
  ]);
}

function toProbTriple(probs: [number, number, number], mults: number[]): ProbTriple {
  const s0 = probs[0] * mults[0];
  const s1 = probs[1] * mults[1];
  const s2 = probs[2] * mults[2];
  const arg = s0 >= s1 && s0 >= s2 ? 0 : s1 >= s2 ? 1 : 2;
  return {
    ko: probs[0],
    sub: probs[1],
    dec: probs[2],
    call: CLASSES[arg],
  };
}

function runMlpHead(input: number[], hw: HeadWeights): [number, number, number] {
  const hid = hw.b0.length;
  const h = new Float64Array(hid);
  let mean = 0;
  for (let i = 0; i < hid; i++) {
    const row = hw.w0[i];
    let acc = hw.b0[i];
    for (let j = 0; j < input.length; j++) {
      acc += row[j] * input[j];
    }
    h[i] = acc;
    mean += acc;
  }
  mean /= hid;
  let variance = 0;
  for (let i = 0; i < hid; i++) {
    const d = h[i] - mean;
    variance += d * d;
  }
  const invStd = 1.0 / Math.sqrt(variance / hid + 1e-5);
  for (let i = 0; i < hid; i++) {
    const normed = (h[i] - mean) * invStd * hw.ln_w[i] + hw.ln_b[i];
    h[i] = normed > 0 ? normed : 0;
  }

  const out: [number, number, number] = [0, 0, 0];
  for (let c = 0; c < 3; c++) {
    const row = hw.w1[c];
    let acc = hw.b1[c];
    for (let i = 0; i < hid; i++) {
      acc += row[i] * h[i];
    }
    out[c] = acc;
  }
  return out;
}

function scoreGnn(
  gnnData: GnnModelData,
  uA: number,
  uB: number,
  eVec: number[]
): [number, number, number] {
  const ha = gnnData.hf[uA];
  const hb = gnnData.hf[uB];
  const xa = bundle.xq_qmax[uA];
  const xb = bundle.xq_qmax[uB];

  const zg: number[] = [];
  for (let i = 0; i < ha.length; i++) zg.push(ha[i] + hb[i]);
  for (let i = 0; i < ha.length; i++) zg.push(Math.abs(ha[i] - hb[i]));
  for (let i = 0; i < ha.length; i++) zg.push(ha[i] * hb[i]);
  for (let i = 0; i < eVec.length; i++) zg.push(eVec[i]);

  const zf: number[] = [];
  for (let i = 0; i < xa.length; i++) zf.push(xa[i] + xb[i]);
  for (let i = 0; i < xa.length; i++) zf.push(Math.abs(xa[i] - xb[i]));
  for (let i = 0; i < eVec.length; i++) zf.push(eVec[i]);

  const lg = runMlpHead(zg, gnnData.head.graph_head);
  const lf = runMlpHead(zf, gnnData.head.skip_head);
  const alpha = 1.0 / (1.0 + Math.exp(-gnnData.head.fusion_gate));

  const probs = softmax3([
    alpha * lg[0] + (1 - alpha) * lf[0],
    alpha * lg[1] + (1 - alpha) * lf[1],
    alpha * lg[2] + (1 - alpha) * lf[2],
  ]);
  return applyTemp(probs, gnnData.temperature);
}

function scoreXgb(uA: number, uB: number, eVec: number[]): [number, number, number] {
  const xa = bundle.xq_qmax[uA];
  const xb = bundle.xq_qmax[uB];
  const x: number[] = [];
  for (let i = 0; i < xa.length; i++) x.push(Math.fround(xa[i] + xb[i]));
  for (let i = 0; i < xa.length; i++) x.push(Math.fround(Math.abs(xa[i] - xb[i])));
  for (let i = 0; i < xa.length; i++) x.push(Math.fround(xa[i] * xb[i]));
  for (let i = 0; i < eVec.length; i++) x.push(Math.fround(eVec[i]));

  const logits: [number, number, number] = [
    bundle.xgb.base_scores[0],
    bundle.xgb.base_scores[1],
    bundle.xgb.base_scores[2],
  ];

  for (const tree of bundle.xgb.trees) {
    let node = 0;
    while (tree.l[node] !== -1) {
      const fIdx = tree.f[node];
      const val = x[fIdx];
      if (Number.isNaN(val)) {
        node = tree.d[node] ? tree.l[node] : tree.r[node];
      } else {
        node = val < tree.t[node] ? tree.l[node] : tree.r[node];
      }
    }
    logits[tree.c] += tree.w[node];
  }

  return applyTemp(softmax3(logits), bundle.xgb.temperature);
}

function buildPairVector(
  fA: FighterRecord,
  fB: FighterRecord,
  divId: number,
  opts: { isMainEvent: boolean; isApex: boolean; isPpv: boolean; isHighAltitude: boolean }
): { eVec: number[]; styleCos: number; prevFinishes: number[] } {
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let k = 0; k < fA.gam.length; k++) {
    dot += fA.gam[k] * fB.gam[k];
    normA += fA.gam[k] * fA.gam[k];
    normB += fB.gam[k] * fB.gam[k];
  }
  const styleCos = dot / (Math.sqrt(normA) * Math.sqrt(normB) + 1e-8);

  const lo = Math.min(fA.u, fB.u);
  const hi = Math.max(fA.u, fB.u);
  const prevFinishes = catalog.rematches[`${lo}:${hi}`] ?? [];
  const remN = prevFinishes.length;
  const remM = [0, 0, 0];
  if (remN > 0) {
    remM[prevFinishes[remN - 1]] = 1;
  }

  const isMain = opts.isMainEvent ? 1 : 0;
  const isApex = opts.isApex ? 1 : 0;
  const isPpv = opts.isPpv ? 1 : 0;
  const isHighAlt = opts.isHighAltitude ? 1 : 0;
  const sa = fA.stats;
  const sb = fB.stats;

  const koClash = sa.ko_win_rate * sb.ko_loss_rate + sb.ko_win_rate * sa.ko_loss_rate;
  const subClash = sa.sub_win_rate * sb.sub_loss_rate + sb.sub_win_rate * sa.sub_loss_rate;
  const tdClash = sa.td_pm * (1 - sb.td_def) + sb.td_pm * (1 - sa.td_def);
  const strClash = sa.sig_pm * (1 - sb.str_def) + sb.sig_pm * (1 - sa.str_def);
  const decProd = sa.dec_win_rate * sb.dec_win_rate;
  const finProd = (sa.ko_win_rate + sa.sub_win_rate) * (sb.ko_win_rate + sb.sub_win_rate);
  const r1Sum = sa.r1_finish_rate + sb.r1_finish_rate;

  const eRaw = [
    bundle.gdiv[divId][0],
    bundle.gdiv[divId][1],
    bundle.gdiv[divId][2],
    bundle.is_women[divId],
    isMain,
    isMain,
    0,
    1,
    isMain > 0.5 ? 0 : 0.5,
    isApex,
    isPpv,
    isHighAlt,
    Math.abs(fA.hgt - fB.hgt) / 10,
    Math.abs(fA.rch - fB.rch) / 10,
    Math.abs(fA.ape - fB.ape) / 10,
    fA.stance_id !== fB.stance_id ? 1 : 0,
    styleCos,
    remN > 0 ? 1 : 0,
    Math.log1p(remN),
    remM[0],
    remM[1],
    remM[2],
    koClash,
    subClash,
    tdClash,
    strClash,
    decProd,
    finProd,
    r1Sum,
    Math.abs(sa.elo_norm - sb.elo_norm),
    sa.elo_norm + sb.elo_norm,
    Math.abs(sa.pr_dom_log - sb.pr_dom_log),
    Math.min(sa.log_n_fights, sb.log_n_fights),
    Math.abs(sa.log_n_fights - sb.log_n_fights),
    Math.max(sa.is_debut, sb.is_debut),
  ];

  const eVec = eRaw.map((v, i) => (v - bundle.e_mu[i]) / bundle.e_sd[i]);
  return { eVec, styleCos, prevFinishes };
}

function lookupStyleClash(styleA: string, styleB: string): StyleClashLookup | null {
  const matches = styleClashRows.filter(
    (r) =>
      (r.style_A === styleA && r.style_B === styleB) ||
      (r.style_A === styleB && r.style_B === styleA)
  );
  if (matches.length === 0) return null;
  const ko = matches.find((m) => m.outcome === "KO/TKO");
  const sub = matches.find((m) => m.outcome === "SUB");
  const dec = matches.find((m) => m.outcome === "DEC");
  return {
    styleA,
    styleB,
    nFights: matches[0].n_fight,
    koLift: ko?.lift ?? 1,
    koQ: ko?.q_BH ?? 1,
    subLift: sub?.lift ?? 1,
    subQ: sub?.q_BH ?? 1,
    decLift: dec?.lift ?? 1,
    decQ: dec?.q_BH ?? 1,
  };
}

export function predictMatchup(
  uA: number,
  uB: number,
  options?: {
    divId?: number;
    isMainEvent?: boolean;
    isApex?: boolean;
    isPpv?: boolean;
    isHighAltitude?: boolean;
  }
): MatchupPrediction {
  const t0 = performance.now();
  const fA = fighterByU.get(uA);
  const fB = fighterByU.get(uB);
  if (!fA || !fB) {
    throw new Error(`Invalid fighter index pair: (${uA}, ${uB})`);
  }

  const divId = options?.divId !== undefined ? options.divId : fA.div_id;
  const ctx = {
    isMainEvent: options?.isMainEvent ?? true,
    isApex: options?.isApex ?? false,
    isPpv: options?.isPpv ?? true,
    isHighAltitude: options?.isHighAltitude ?? false,
  };

  const { eVec, styleCos, prevFinishes } = buildPairVector(fA, fB, divId, ctx);
  const { eVec: eVecRev } = buildPairVector(fB, fA, divId, ctx);

  const pRgcn = scoreGnn(bundle.gnn["R-GCN"], uA, uB, eVec);
  const pSage = scoreGnn(bundle.gnn.GraphSAGE, uA, uB, eVec);
  const pHgt = scoreGnn(bundle.gnn.HGT, uA, uB, eVec);
  const pXgb = scoreXgb(uA, uB, eVec);

  const pRgcnRev = scoreGnn(bundle.gnn["R-GCN"], uB, uA, eVecRev);
  const pSageRev = scoreGnn(bundle.gnn.GraphSAGE, uB, uA, eVecRev);
  const pHgtRev = scoreGnn(bundle.gnn.HGT, uB, uA, eVecRev);

  let symmetryError = 0;
  for (let c = 0; c < 3; c++) {
    symmetryError = Math.max(
      symmetryError,
      Math.abs(pRgcn[c] - pRgcnRev[c]),
      Math.abs(pSage[c] - pSageRev[c]),
      Math.abs(pHgt[c] - pHgtRev[c])
    );
  }

  const wR = bundle.ensemble.weights["R-GCN"];
  const wS = bundle.ensemble.weights.GraphSAGE;
  const wH = bundle.ensemble.weights.HGT;
  const pEns: [number, number, number] = [
    wR * pRgcn[0] + wS * pSage[0] + wH * pHgt[0],
    wR * pRgcn[1] + wS * pSage[1] + wH * pHgt[1],
    wR * pRgcn[2] + wS * pSage[2] + wH * pHgt[2],
  ];

  const rawStackFeats = [
    Math.log(Math.max(pRgcn[0], 1e-4)),
    Math.log(Math.max(pRgcn[1], 1e-4)),
    Math.log(Math.max(pRgcn[2], 1e-4)),
    Math.log(Math.max(pSage[0], 1e-4)),
    Math.log(Math.max(pSage[1], 1e-4)),
    Math.log(Math.max(pSage[2], 1e-4)),
    Math.log(Math.max(pHgt[0], 1e-4)),
    Math.log(Math.max(pHgt[1], 1e-4)),
    Math.log(Math.max(pHgt[2], 1e-4)),
    Math.log(Math.max(pXgb[0], 1e-4)),
    Math.log(Math.max(pXgb[1], 1e-4)),
    Math.log(Math.max(pXgb[2], 1e-4)),
    ...bundle.stacker.ctx_indices.map((i) => eVec[i]),
  ];

  const zSt = rawStackFeats.map(
    (v, i) => (v - bundle.stacker.scaler_mean[i]) / bundle.stacker.scaler_scale[i]
  );
  const stLogits: [number, number, number] = [0, 0, 0];
  for (let c = 0; c < 3; c++) {
    let acc = bundle.stacker.intercept[c];
    for (let j = 0; j < zSt.length; j++) {
      acc += bundle.stacker.coef[c][j] * zSt[j];
    }
    stLogits[c] = acc;
  }
  const pStack = applyTemp(softmax3(stLogits), bundle.stacker.temperature);

  return {
    fighterA: fA,
    fighterB: fB,
    division: catalog.divisions[divId],
    context: ctx,
    models: {
      metaStacker: toProbTriple(pStack, bundle.stacker.multipliers),
      graphEnsemble: toProbTriple(pEns, bundle.ensemble.multipliers),
      rgcn: toProbTriple(pRgcn, bundle.gnn["R-GCN"].multipliers),
      graphsage: toProbTriple(pSage, bundle.gnn.GraphSAGE.multipliers),
      hgt: toProbTriple(pHgt, bundle.gnn.HGT.multipliers),
      xgboost: toProbTriple(pXgb, bundle.xgb.multipliers),
    },
    symmetryError,
    rematchHistory: {
      count: prevFinishes.length,
      previousFinishes: prevFinishes.map((y) => CLASSES[y]),
    },
    styleClash: lookupStyleClash(fA.style, fB.style),
    styleCosine: styleCos,
    latencyMs: Number((performance.now() - t0).toFixed(2)),
  };
}
