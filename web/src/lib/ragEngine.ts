import { GoogleGenAI } from "@google/genai";
import ragBundleRaw from "@/data/rag_web_bundle.json";
import { getCatalog } from "./catalog";
import type { MatchupPrediction, RagChatResponse, RetrievedChunkDTO } from "./types";

interface RawChunk {
  id: string;
  category: string;
  title: string;
  text: string;
  keywords: string[];
  metadata: Record<string, string | number>;
}

interface SmalltalkConfig {
  intents: Array<{
    tag: string;
    patterns: string[];
    responses: { en?: string[]; id?: string[] };
  }>;
  fallback: { en?: string[]; id?: string[] };
}

interface RagBundle {
  docs: RawChunk[];
  fighters: RawChunk[];
  smalltalk: SmalltalkConfig;
  config: {
    retrieval: { top_k: number };
    answer_rules: string[];
  };
  benchmark_summary: Record<string, unknown>;
}

export interface ChatHistoryTurn {
  role: "user" | "assistant";
  text: string;
}

export type RagStreamEvent =
  | {
      type: "meta";
      query: string;
      language: "en" | "id";
      route: string;
      citations: string[];
      retrieved: RetrievedChunkDTO[];
      detectedFighters: string[];
      detectedDivisions: string[];
      liveMatchup: MatchupPrediction | null;
    }
  | {
      type: "delta";
      text: string;
    }
  | {
      type: "done";
      modelUsed: string;
      latencyMs: number;
    };

const ragBundle = ragBundleRaw as unknown as RagBundle;
const DEFAULT_GEMINI_MODEL = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";

const ID_HINTS = new Set([
  "apa", "apakah", "bagaimana", "berapa", "kenapa", "mengapa", "siapa", "mana",
  "jelaskan", "bandingkan", "perbandingan", "petarung", "divisi", "gaya", "tarung",
  "pertarungan", "laga", "hasil", "metrik", "ablasi", "halo", "hai", "terima",
  "kasih", "makasih", "taruhan", "selamat", "dengan", "untuk", "yang", "dari",
  "pada", "adalah", "tidak", "bisa", "paling", "tinggi", "rendah", "profil",
  "rekor", "siapakah", "tunjukkan", "sebutkan", "tentang", "prediksi", "menang",
  "kalah", "metode", "graf", "terbaik", "dong", "coba", "bantu", "tolong",
  "pemenang", "piala", "dunia", "harga",
]);

const BILINGUAL_SYNONYMS: Record<string, string[]> = {
  gaya: ["style", "archetype", "gmm", "clash"],
  tarung: ["fighting", "style", "bout", "fight"],
  ablasi: ["ablation", "a0", "a16", "a11", "delta"],
  simetri: ["symmetry", "swap", "invariance"],
  tukar: ["swap", "symmetry"],
  debutan: ["debut", "cold", "experience", "prior"],
  pengalaman: ["experience", "prior", "veteran", "debut"],
  jaringan: ["network", "topology", "louvain", "pagerank"],
  komunitas: ["communities", "louvain", "modularity", "nmi"],
  divisi: ["division", "weight"],
  rekor: ["record", "win", "fights"],
  kalibrasi: ["calibration", "ece", "temperature", "nll"],
  signifikan: ["significant", "paired", "bootstrap", "mcnemar", "p"],
  perbandingan: ["comparison", "summary", "paired", "test", "result"],
  metrik: ["macro", "f1", "nll", "auc", "ece", "result"],
  ulang: ["rematch", "repeat", "persistence"],
  perhatian: ["attention", "hgt", "lift"],
  fitur: ["feature", "shap", "treeshap", "shrinkage"],
  terbaik: ["best", "stacker", "pagerank", "dominance", "top"],
  peringkat: ["pagerank", "dominance", "top", "rank"],
  petarung: ["fighter", "pagerank", "dominance", "top"],
  fighter: ["pagerank", "dominance", "top"],
  fighters: ["pagerank", "dominance", "top"],
  best: ["top", "pagerank", "dominance", "highest"],
  top: ["pagerank", "dominance", "rank"],
};

const STOPWORDS = new Set([
  "is", "in", "of", "to", "on", "at", "an", "by", "or", "as", "be", "it", "do",
  "no", "so", "up", "we", "my", "me", "us", "he", "if", "am", "vs",
  "the", "and", "for", "with", "that", "this", "from", "are", "was", "were",
  "what", "which", "who", "how", "does", "did", "can", "about", "into", "their",
  "today", "year", "give", "tell", "show", "explain", "most", "many",
  "yang", "dan", "dari", "untuk", "pada", "dengan", "adalah", "atau", "apa",
  "bagaimana", "berapa", "siapa", "mana", "saja", "dalam", "di", "ke", "ya",
  "ini", "itu", "ada", "bisa", "akan", "hari", "tahun", "tidak", "belum",
  "sudah", "juga", "dong", "tolong", "coba", "kasih", "harga", "pemenang",
]);

const DOMAIN_SINGLETONS = new Set([
  "punchline", "pagerank", "mcnemar", "xgboost", "graphsage", "rgcn", "hgt",
  "ablation", "ablasi", "louvain", "rematch", "stacker", "ece", "brier", "nll",
  "shap", "treeshap", "gmm", "onnx", "chroma", "symmetry", "simetri",
  "kalibrasi", "calibration", "ufc", "mma", "gnn", "rag", "tko", "submission",
  "knockout", "grappler", "striker", "stance", "southpaw", "orthodox",
  "fighter", "fighters", "petarung", "champion",
]);

const FOLLOWUP_PATTERNS = [
  /^(jelaskan|explain|elaborate|detail|rinci|lanjut|lanjutkan|terus|teruskan|uraikan|maksudnya|kenapa|mengapa|why|how)\b/i,
  /\b(lebih detail|lebih lanjut|lebih lengkap|more detail|tell me more|in detail|apa maksud|gimana maksud|bagaimana caranya)\b/i,
];

function isFollowUpQuery(query: string): boolean {
  const words = query.trim().split(/\s+/).filter(Boolean);
  if (words.length > 8) return false;
  return FOLLOWUP_PATTERNS.some((re) => re.test(query.trim()));
}

export function detectLanguage(query: string): "en" | "id" {
  const tokens = query.toLowerCase().match(/[a-z]+/g) ?? [];
  for (const t of tokens) {
    if (ID_HINTS.has(t)) return "id";
  }
  return "en";
}

function tokenize(text: string): string[] {
  const raw = text.toLowerCase().match(/[a-z0-9_]+/g) ?? [];
  return raw.filter((t) => t.length >= 2 && !STOPWORDS.has(t));
}

function expandTokens(tokens: string[]): string[] {
  const out = [...tokens];
  for (const tok of tokens) {
    const syns = BILINGUAL_SYNONYMS[tok];
    if (syns) out.push(...syns);
  }
  return out;
}

interface IndexedDoc {
  chunk: RawChunk;
  collection: "docs" | "fighters";
  tf: Map<string, number>;
  len: number;
}

const docIndex: IndexedDoc[] = [];
const idfMap = new Map<string, number>();

function buildIndex(): void {
  if (docIndex.length > 0) return;
  const df = new Map<string, number>();
  const all: Array<{ chunk: RawChunk; collection: "docs" | "fighters" }> = [
    ...ragBundle.docs.map((c) => ({ chunk: c, collection: "docs" as const })),
    ...ragBundle.fighters.map((c) => ({ chunk: c, collection: "fighters" as const })),
  ];
  for (const item of all) {
    const combined = `${item.chunk.title} ${item.chunk.title} ${item.chunk.text} ${item.chunk.keywords.join(" ")}`;
    const toks = tokenize(combined);
    const tf = new Map<string, number>();
    for (const t of toks) {
      tf.set(t, (tf.get(t) ?? 0) + 1);
    }
    for (const uniq of tf.keys()) {
      df.set(uniq, (df.get(uniq) ?? 0) + 1);
    }
    docIndex.push({
      chunk: item.chunk,
      collection: item.collection,
      tf,
      len: Math.max(toks.length, 1),
    });
  }
  const N = docIndex.length;
  for (const [term, count] of df.entries()) {
    idfMap.set(term, Math.log((N - count + 0.5) / (count + 0.5) + 1));
  }
}

buildIndex();

const catalog = getCatalog();
const fighterNameSorted = [...catalog.fighters]
  .filter((f) => f.name.length >= 4)
  .sort((a, b) => b.name.length - a.name.length);
const uniqueLastNames = new Map<string, number>();
{
  const counts = new Map<string, number[]>();
  for (const f of catalog.fighters) {
    const parts = f.name.toLowerCase().split(/\s+/);
    const last = parts[parts.length - 1];
    if (parts.length >= 2 && last && last.length >= 6) {
      const arr = counts.get(last) ?? [];
      arr.push(f.u);
      counts.set(last, arr);
    }
  }
  for (const [last, arr] of counts.entries()) {
    if (arr.length === 1) uniqueLastNames.set(last, arr[0]);
  }
}

const fighterChunkById = new Map<string, RawChunk>();
for (const fc of ragBundle.fighters) {
  fighterChunkById.set(fc.id, fc);
}

const divisionsSorted = [...catalog.divisions].sort((a, b) => b.length - a.length);

function extractEntities(query: string): { fighterUs: number[]; divisions: string[] } {
  const qNorm = ` ${query.toLowerCase().replace(/[^\w\s']/g, " ").replace(/\s+/g, " ").trim()} `;
  const fighterUs: number[] = [];
  const seen = new Set<number>();

  for (const f of fighterNameSorted) {
    const fn = f.name.toLowerCase();
    if (qNorm.includes(` ${fn} `) && !seen.has(f.u)) {
      fighterUs.push(f.u);
      seen.add(f.u);
      if (fighterUs.length >= 3) break;
    }
  }

  if (fighterUs.length < 2) {
    const words = query.toLowerCase().match(/[a-z']+/g) ?? [];
    for (const w of words) {
      if (w.length >= 6) {
        const u = uniqueLastNames.get(w);
        if (u !== undefined && !seen.has(u)) {
          fighterUs.push(u);
          seen.add(u);
          if (fighterUs.length >= 3) break;
        }
      }
    }
  }

  const divisions: string[] = [];
  for (const div of divisionsSorted) {
    const dl = div.toLowerCase();
    if (qNorm.includes(` ${dl} `) && !divisions.some((d) => d.toLowerCase().includes(dl))) {
      divisions.push(div);
    }
  }

  return { fighterUs, divisions };
}

function matchSmalltalk(query: string, lang: "en" | "id"): { tag: string; reply: string } | null {
  const cleaned = query.toLowerCase().replace(/[^\w\s]/g, " ").replace(/\s+/g, " ").trim();
  const tokens = cleaned.split(" ").filter(Boolean);
  if (tokens.length === 0) return null;

  for (const intent of ragBundle.smalltalk.intents) {
    const tag = intent.tag;
    if (tag === "betting") {
      for (const pat of intent.patterns) {
        const re = new RegExp(`\\b${pat.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i");
        if (re.test(cleaned)) {
          const reply = intent.responses[lang]?.[0] ?? intent.responses.en?.[0] ?? "";
          if (reply) return { tag, reply };
        }
      }
    } else if (tag === "greeting" || tag === "thanks") {
      if (tokens.length <= 5) {
        for (const pat of intent.patterns) {
          const p = pat.toLowerCase().trim();
          if (cleaned === p || cleaned.startsWith(`${p} `) || cleaned.endsWith(` ${p}`)) {
            const reply = intent.responses[lang]?.[0] ?? intent.responses.en?.[0] ?? "";
            if (reply) return { tag, reply };
          }
        }
      }
    }
  }
  return null;
}

function retrieveChunks(query: string, topK = 5): {
  retrieved: RetrievedChunkDTO[];
  fighterUs: number[];
  divisions: string[];
  rawTopScore: number;
} {
  const { fighterUs, divisions } = extractEntities(query);
  const qToks = expandTokens(tokenize(query));
  const uniqueQ = Array.from(new Set(qToks));

  const results: RetrievedChunkDTO[] = [];
  const seen = new Set<string>();

  for (const u of fighterUs.slice(0, 2)) {
    const fighter = catalog.fighters[u];
    const fc = fighter ? fighterChunkById.get(`fighter_${fighter.id}`) : undefined;
    if (fc && !seen.has(fc.id)) {
      results.push({
        id: fc.id,
        collection: "fighters",
        category: fc.category,
        title: fc.title,
        text: fc.text,
        score: 1.0,
        matchedBy: "entity_exact",
      });
      seen.add(fc.id);
    }
  }

  const avgLen = 42;
  const k1 = 1.4;
  const b = 0.65;

  const scoredDocs: Array<{ item: IndexedDoc; score: number }> = [];
  for (const item of docIndex) {
    if (seen.has(item.chunk.id)) continue;
    if (item.collection === "fighters" && fighterUs.length === 0 && divisions.length === 0) {
      continue;
    }
    if (
      item.collection === "fighters" &&
      divisions.length === 1 &&
      String(item.chunk.metadata.division ?? "").toLowerCase() !== divisions[0].toLowerCase()
    ) {
      continue;
    }

    let score = 0;
    let matchedNonYear = 0;
    let hasDomainTerm = false;
    for (const term of uniqueQ) {
      const freq = item.tf.get(term) ?? 0;
      if (freq === 0) continue;
      const idf = idfMap.get(term) ?? 1.0;
      score += idf * ((freq * (k1 + 1)) / (freq + k1 * (1 - b + b * (item.len / avgLen))));
      if (!/^\d{4}$/.test(term)) matchedNonYear += 1;
      if (DOMAIN_SINGLETONS.has(term)) hasDomainTerm = true;
    }
    if (item.collection === "docs" && score > 0) {
      score *= 1.15;
    }
    if (score > 0 && (matchedNonYear >= 2 || hasDomainTerm || fighterUs.length > 0 || divisions.length > 0)) {
      scoredDocs.push({ item, score });
    }
  }

  scoredDocs.sort((a, b) => b.score - a.score);
  const rawTopScore =
    results.length > 0 ? 10.0 : scoredDocs.length > 0 ? scoredDocs[0].score : 0.0;
  const normBase = Math.max(scoredDocs[0]?.score ?? 1, 8.0);

  for (const s of scoredDocs) {
    if (results.length >= topK) break;
    results.push({
      id: s.item.chunk.id,
      collection: s.item.collection,
      category: s.item.chunk.category,
      title: s.item.chunk.title,
      text: s.item.chunk.text,
      score: Number(Math.min(0.99, s.score / normBase).toFixed(3)),
      matchedBy: divisions.length === 1 && s.item.collection === "fighters" ? "bm25_filtered" : "bm25_bilingual",
    });
  }

  return { retrieved: results.slice(0, topK), fighterUs, divisions, rawTopScore };
}

interface PreparedRag {
  immediate: {
    route: string;
    answer: string;
    modelUsed: string;
  } | null;
  lang: "en" | "id";
  retrieved: RetrievedChunkDTO[];
  citations: string[];
  detectedFighters: string[];
  divisions: string[];
  liveMatchup: MatchupPrediction | null;
  systemInstruction: string;
  promptBlock: string;
  fallbackText: string;
}

async function prepareRagContext(
  query: string,
  optionalMatchup?: { uA: number; uB: number },
  history: ChatHistoryTurn[] = []
): Promise<PreparedRag> {
  const lang = detectLanguage(query);

  const stHit = matchSmalltalk(query, lang);
  if (stHit) {
    return {
      immediate: { route: `rule:${stHit.tag}`, answer: stHit.reply, modelUsed: "rule-based" },
      lang,
      retrieved: [],
      citations: [],
      detectedFighters: [],
      divisions: [],
      liveMatchup: null,
      systemInstruction: "",
      promptBlock: "",
      fallbackText: stHit.reply,
    };
  }

  const topK = ragBundle.config.retrieval.top_k || 5;
  let retrievalQuery = query;
  if (isFollowUpQuery(query) && history.length > 0) {
    const prevUsers = history.filter((h) => h.role === "user").slice(-2).map((h) => h.text);
    if (prevUsers.length > 0) {
      retrievalQuery = `${prevUsers.join(" ")} ${query}`;
    }
  }

  const { retrieved, fighterUs, divisions, rawTopScore } = retrieveChunks(retrievalQuery, topK);
  const detectedFighters = fighterUs.map((u) => catalog.fighters[u]?.name).filter(Boolean) as string[];

  let liveMatchup: MatchupPrediction | null = null;
  if (optionalMatchup && optionalMatchup.uA !== optionalMatchup.uB) {
    const { predictMatchup } = await import("./predictEngine");
    liveMatchup = predictMatchup(optionalMatchup.uA, optionalMatchup.uB);
  } else if (fighterUs.length >= 2) {
    const { predictMatchup } = await import("./predictEngine");
    liveMatchup = predictMatchup(fighterUs[0], fighterUs[1]);
  }

  const MIN_BM25_DOMAIN_SCORE = 3.2;
  if ((!retrieved.length || rawTopScore < MIN_BM25_DOMAIN_SCORE) && !liveMatchup) {
    const fb =
      ragBundle.smalltalk.fallback[lang]?.[0] ??
      ragBundle.smalltalk.fallback.en?.[0] ??
      "I could not find that in the PUNCHLINE knowledge base.";
    return {
      immediate: { route: "abstain:low_similarity", answer: fb, modelUsed: "fallback" },
      lang,
      retrieved,
      citations: [],
      detectedFighters,
      divisions,
      liveMatchup: null,
      systemInstruction: "",
      promptBlock: "",
      fallbackText: fb,
    };
  }

  const citations = retrieved.map((r) => r.id);
  const langLabel = lang === "id" ? "Indonesian" : "English";
  const rules = ragBundle.config.answer_rules.map((r) => `- ${r}`).join("\n");
  const systemInstruction = [
    "You are the PUNCHLINE Tactical Scout academic assistant for a UFC Sport Science Graph ML project.",
    `Reply concisely and clearly in ${langLabel}.`,
    "Follow these strict grounding rules:",
    rules,
    "- Cite supporting chunk IDs in square brackets, e.g. [doc_016] or [fighter_...].",
    "- Never invent statistics not present in the retrieved context.",
    "- Write clean plain text without raw markdown backticks or double asterisks.",
  ].join("\n");

  const ctxLines = retrieved.map(
    (r) => `[${r.id}] (${r.collection}/${r.category}) ${r.title}: ${r.text}`
  );
  if (liveMatchup) {
    const ms = liveMatchup.models.metaStacker;
    const ge = liveMatchup.models.graphEnsemble;
    ctxLines.push(
      `[live_matchup_inference] ${liveMatchup.fighterA.name} vs ${liveMatchup.fighterB.name} (${liveMatchup.division}, 5-Rnd Main Event): ` +
        `Hybrid Meta-Stacker predicts ${ms.call} (KO ${(ms.ko * 100).toFixed(1)}%, SUB ${(ms.sub * 100).toFixed(1)}%, DEC ${(ms.dec * 100).toFixed(1)}%); ` +
        `Graph Ensemble predicts ${ge.call} (KO ${(ge.ko * 100).toFixed(1)}%, SUB ${(ge.sub * 100).toFixed(1)}%, DEC ${(ge.dec * 100).toFixed(1)}%); ` +
        `Symmetry error ${liveMatchup.symmetryError.toExponential(2)}.`
    );
  }

  const recentHistory = history
    .slice(-6)
    .map((h) => `${h.role === "user" ? "User" : "Assistant"}: ${h.text}`)
    .join("\n");
  const promptBlock = [
    `Retrieved PUNCHLINE Context:\n${ctxLines.join("\n\n")}`,
    recentHistory ? `Recent Conversation:\n${recentHistory}` : "",
    `Current User Question: ${query}`,
  ]
    .filter(Boolean)
    .join("\n\n");

  const fallbackLines: string[] = [];
  if (liveMatchup) {
    const ms = liveMatchup.models.metaStacker;
    const ge = liveMatchup.models.graphEnsemble;
    fallbackLines.push(
      lang === "id"
        ? `Prediksi langsung ${liveMatchup.fighterA.name} vs ${liveMatchup.fighterB.name} (${liveMatchup.division}): Hybrid Meta-Stacker memprediksi ${ms.call} (KO ${(ms.ko * 100).toFixed(1)}%, SUB ${(ms.sub * 100).toFixed(1)}%, DEC ${(ms.dec * 100).toFixed(1)}%), Graph Ensemble memprediksi ${ge.call} (KO ${(ge.ko * 100).toFixed(1)}%, SUB ${(ge.sub * 100).toFixed(1)}%, DEC ${(ge.dec * 100).toFixed(1)}%), symmetry error ${liveMatchup.symmetryError.toExponential(2)}.`
        : `Live forecast for ${liveMatchup.fighterA.name} vs ${liveMatchup.fighterB.name} (${liveMatchup.division}): Hybrid Meta-Stacker calls ${ms.call} (KO ${(ms.ko * 100).toFixed(1)}%, SUB ${(ms.sub * 100).toFixed(1)}%, DEC ${(ms.dec * 100).toFixed(1)}%), Graph Ensemble calls ${ge.call} (KO ${(ge.ko * 100).toFixed(1)}%, SUB ${(ge.sub * 100).toFixed(1)}%, DEC ${(ge.dec * 100).toFixed(1)}%), symmetry error ${liveMatchup.symmetryError.toExponential(2)}.`
    );
  }
  for (const r of retrieved.slice(0, 3)) {
    fallbackLines.push(`[${r.id}] ${r.title}: ${r.text}`);
  }

  return {
    immediate: null,
    lang,
    retrieved,
    citations,
    detectedFighters,
    divisions,
    liveMatchup,
    systemInstruction,
    promptBlock,
    fallbackText: fallbackLines.join("\n\n"),
  };
}

export async function* streamGraphRagChat(
  query: string,
  optionalMatchup?: { uA: number; uB: number },
  history: ChatHistoryTurn[] = []
): AsyncGenerator<RagStreamEvent> {
  const t0 = performance.now();
  const prep = await prepareRagContext(query, optionalMatchup, history);

  if (prep.immediate) {
    yield {
      type: "meta",
      query,
      language: prep.lang,
      route: prep.immediate.route,
      citations: [],
      retrieved: prep.retrieved,
      detectedFighters: prep.detectedFighters,
      detectedDivisions: prep.divisions,
      liveMatchup: null,
    };
    yield { type: "delta", text: prep.immediate.answer };
    yield {
      type: "done",
      modelUsed: prep.immediate.modelUsed,
      latencyMs: Number((performance.now() - t0).toFixed(2)),
    };
    return;
  }

  yield {
    type: "meta",
    query,
    language: prep.lang,
    route: "rag:grounded",
    citations: prep.citations,
    retrieved: prep.retrieved,
    detectedFighters: prep.detectedFighters,
    detectedDivisions: prep.divisions,
    liveMatchup: prep.liveMatchup,
  };

  const apiKey = (process.env.GEMINI_API_KEY ?? "").trim();
  if (apiKey) {
    const ai = new GoogleGenAI({ apiKey });
    const candidateModels = Array.from(
      new Set([DEFAULT_GEMINI_MODEL, "gemini-2.5-flash-lite", "gemini-2.5-flash"])
    );
    for (const modelName of candidateModels) {
      let emittedAny = false;
      try {
        const stream = await ai.models.generateContentStream({
          model: modelName,
          contents: prep.promptBlock,
          config: {
            systemInstruction: prep.systemInstruction,
            temperature: 0.15,
            maxOutputTokens: 640,
          },
        });
        for await (const chunk of stream) {
          const piece = chunk.text ?? "";
          if (piece) {
            emittedAny = true;
            yield { type: "delta", text: piece };
          }
        }
        if (emittedAny) {
          yield {
            type: "done",
            modelUsed: modelName,
            latencyMs: Number((performance.now() - t0).toFixed(2)),
          };
          return;
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        console.warn(`[PUNCHLINE RAG] Gemini stream ${modelName} failed: ${msg}`);
        if (emittedAny) {
          yield {
            type: "done",
            modelUsed: modelName,
            latencyMs: Number((performance.now() - t0).toFixed(2)),
          };
          return;
        }
      }
    }
  }

  yield { type: "delta", text: prep.fallbackText };
  yield {
    type: "done",
    modelUsed: "grounded-retrieval",
    latencyMs: Number((performance.now() - t0).toFixed(2)),
  };
}

export async function runGraphRagChat(
  query: string,
  optionalMatchup?: { uA: number; uB: number },
  history: ChatHistoryTurn[] = []
): Promise<RagChatResponse> {
  let metaEvent: Extract<RagStreamEvent, { type: "meta" }> | null = null;
  let answer = "";
  let modelUsed = "grounded-retrieval";
  let latencyMs = 0;

  for await (const ev of streamGraphRagChat(query, optionalMatchup, history)) {
    if (ev.type === "meta") {
      metaEvent = ev;
    } else if (ev.type === "delta") {
      answer += ev.text;
    } else if (ev.type === "done") {
      modelUsed = ev.modelUsed;
      latencyMs = ev.latencyMs;
    }
  }

  return {
    query,
    language: metaEvent?.language ?? "en",
    route: metaEvent?.route ?? "rag:grounded",
    answer: answer.trim(),
    citations: metaEvent?.citations ?? [],
    retrieved: metaEvent?.retrieved ?? [],
    detectedFighters: metaEvent?.detectedFighters ?? [],
    detectedDivisions: metaEvent?.detectedDivisions ?? [],
    liveMatchup: metaEvent?.liveMatchup ?? null,
    modelUsed,
    latencyMs,
  };
}
