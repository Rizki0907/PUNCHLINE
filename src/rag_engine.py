from __future__ import annotations

import json
import logging
import os
import re
import time
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any, Callable, Dict, Iterable, List, Optional, Sequence, Tuple

import numpy as np

logger = logging.getLogger("punchline.rag_engine")

DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite"

INDONESIAN_HINTS = frozenset(
    {
        "apa",
        "apakah",
        "bagaimana",
        "berapa",
        "kenapa",
        "mengapa",
        "siapa",
        "mana",
        "jelaskan",
        "bandingkan",
        "perbandingan",
        "petarung",
        "divisi",
        "gaya",
        "tarung",
        "pertarungan",
        "laga",
        "hasil",
        "metrik",
        "ablasi",
        "halo",
        "hai",
        "terima",
        "kasih",
        "makasih",
        "taruhan",
        "selamat",
        "dengan",
        "untuk",
        "yang",
        "dari",
        "pada",
        "adalah",
        "tidak",
        "bisa",
        "paling",
        "tinggi",
        "rendah",
        "profil",
        "rekor",
        "siapakah",
        "tunjukkan",
        "sebutkan",
        "tentang",
        "prediksi",
        "menang",
        "kalah",
        "metode",
        "graf",
        "terbaik",
        "dong",
        "coba",
        "bantu",
        "tolong",
        "pemenang",
        "piala",
        "dunia",
        "harga",
    }
)

FIGHTER_CARD_PATTERN = re.compile(
    r"^(?P<name>.+?)\s+competes in\s+(?P<division>.+?)\s+\((?P<stance>.+?)\s+stance\)\s+"
    r"with primary fighting style\s+(?P<style_code>S\d+):\s+(?P<style_desc>.+?)\.\s+"
    r"Modern UFC record in cohort:\s+(?P<n_fights>\d+)\s+fights\s+\((?P<win_rate>[\d.]+)%\s+win rate\)\.\s+"
    r"Dominance PageRank:\s+(?P<pr_dom>[\d.]+);\s+Defeat-Vulnerability PageRank:\s+(?P<pr_vuln>[\d.]+)\."
)

ANALYSIS_CATEGORIES = frozenset(
    {
        "overview",
        "data",
        "method",
        "results",
        "analysis",
        "ablation",
        "network",
        "robustness",
        "glossary",
    }
)


@dataclass
class KnowledgeChunk:
    chunk_id: str
    collection: str
    category: str
    title: str
    text: str
    keywords: List[str] = field(default_factory=list)
    metadata: Dict[str, Any] = field(default_factory=dict)

    def to_embedding_text(self, prefix: str = "") -> str:
        kw_part = ", ".join(self.keywords) if self.keywords else ""
        base = f"{self.title}. {self.text}"
        if kw_part:
            base = f"{base} Keywords: {kw_part}."
        return f"{prefix}{base}" if prefix else base


@dataclass
class RetrievedChunk:
    chunk: KnowledgeChunk
    score: float
    collection: str
    matched_by: str = "semantic"


@dataclass
class RagResponse:
    query: str
    language: str
    route: str
    answer: str
    citations: List[str]
    retrieved: List[RetrievedChunk]
    detected_fighters: List[str]
    detected_divisions: List[str]
    latency_ms: float
    model_used: Optional[str] = None


def detect_language(text: str) -> str:
    tokens = re.findall(r"[a-zA-Z]+", text.lower())
    if not tokens:
        return "en"
    id_hits = sum(1 for tok in tokens if tok in INDONESIAN_HINTS)
    return "id" if id_hits >= 1 else "en"


def parse_fighter_metadata(record: Dict[str, Any]) -> Dict[str, Any]:
    title = str(record.get("title", "")).strip()
    text = str(record.get("text", "")).strip()
    keywords = [str(k) for k in record.get("keywords", [])]
    meta: Dict[str, Any] = {
        "collection": "fighters",
        "category": str(record.get("category", "fighter")),
        "fighter_name": title,
        "fighter_name_lower": title.lower(),
        "division": "Unknown",
        "stance": "Unknown",
        "style_code": "Unknown",
        "n_fights": 0,
        "win_rate": 0.0,
        "pagerank_dominance": 0.0,
        "pagerank_vulnerability": 0.0,
        "keywords_str": ", ".join(keywords),
    }
    match = FIGHTER_CARD_PATTERN.match(text)
    if match:
        meta["fighter_name"] = match.group("name").strip()
        meta["fighter_name_lower"] = meta["fighter_name"].lower()
        meta["division"] = match.group("division").strip()
        meta["stance"] = match.group("stance").strip()
        meta["style_code"] = match.group("style_code").strip()
        meta["n_fights"] = int(match.group("n_fights"))
        meta["win_rate"] = float(match.group("win_rate"))
        meta["pagerank_dominance"] = float(match.group("pr_dom"))
        meta["pagerank_vulnerability"] = float(match.group("pr_vuln"))
    return meta


def parse_doc_metadata(record: Dict[str, Any]) -> Dict[str, Any]:
    title = str(record.get("title", "")).strip()
    category = str(record.get("category", "overview")).strip()
    keywords = [str(k) for k in record.get("keywords", [])]
    return {
        "collection": "docs",
        "category": category,
        "title": title,
        "keywords_str": ", ".join(keywords),
    }


def load_knowledge_base(
    kb_dir: str | Path,
) -> Tuple[List[KnowledgeChunk], List[KnowledgeChunk], Dict[str, Any], Dict[str, Any]]:
    base = Path(kb_dir)
    if not base.exists():
        raise FileNotFoundError(f"RAG knowledge base directory not found: {base}")

    docs_path = base / "documents.jsonl"
    fighters_path = base / "fighters.jsonl"
    smalltalk_path = base / "smalltalk.json"
    config_path = base / "rag_config.json"

    for required in (docs_path, fighters_path, smalltalk_path, config_path):
        if not required.exists():
            raise FileNotFoundError(f"Required RAG file missing: {required}")

    doc_chunks: List[KnowledgeChunk] = []
    with docs_path.open("r", encoding="utf-8") as fh:
        for line in fh:
            if not line.strip():
                continue
            rec = json.loads(line)
            doc_chunks.append(
                KnowledgeChunk(
                    chunk_id=str(rec["id"]),
                    collection="docs",
                    category=str(rec.get("category", "overview")),
                    title=str(rec.get("title", "")),
                    text=str(rec.get("text", "")),
                    keywords=[str(k) for k in rec.get("keywords", [])],
                    metadata=parse_doc_metadata(rec),
                )
            )

    fighter_chunks: List[KnowledgeChunk] = []
    with fighters_path.open("r", encoding="utf-8") as fh:
        for line in fh:
            if not line.strip():
                continue
            rec = json.loads(line)
            fighter_chunks.append(
                KnowledgeChunk(
                    chunk_id=str(rec["id"]),
                    collection="fighters",
                    category=str(rec.get("category", "fighter")),
                    title=str(rec.get("title", "")),
                    text=str(rec.get("text", "")),
                    keywords=[str(k) for k in rec.get("keywords", [])],
                    metadata=parse_fighter_metadata(rec),
                )
            )

    smalltalk = json.loads(smalltalk_path.read_text(encoding="utf-8"))
    rag_config = json.loads(config_path.read_text(encoding="utf-8"))
    logger.info(
        "Loaded RAG knowledge base from %s (%d docs, %d fighters)",
        base,
        len(doc_chunks),
        len(fighter_chunks),
    )
    return doc_chunks, fighter_chunks, smalltalk, rag_config


class SmalltalkRouter:
    def __init__(self, smalltalk_cfg: Dict[str, Any]) -> None:
        self.intents: List[Dict[str, Any]] = list(smalltalk_cfg.get("intents", []))
        self.fallback: Dict[str, List[str]] = dict(smalltalk_cfg.get("fallback", {}))

    def match(self, query: str) -> Optional[Tuple[str, str]]:
        cleaned = re.sub(r"[^\w\s]", " ", query.lower()).strip()
        cleaned = re.sub(r"\s+", " ", cleaned)
        tokens = cleaned.split()
        if not tokens:
            return None

        lang = detect_language(query)

        for intent in self.intents:
            tag = str(intent.get("tag", ""))
            patterns = [str(p).lower().strip() for p in intent.get("patterns", [])]
            if tag == "betting":
                for pat in patterns:
                    if re.search(rf"\b{re.escape(pat)}\b", cleaned):
                        responses = intent.get("responses", {}).get(lang) or intent.get("responses", {}).get("en", [])
                        if responses:
                            return tag, responses[0]
            elif tag in {"greeting", "thanks"}:
                if len(tokens) <= 5:
                    for pat in patterns:
                        if cleaned == pat or cleaned.startswith(f"{pat} ") or cleaned.endswith(f" {pat}"):
                            responses = intent.get("responses", {}).get(lang) or intent.get("responses", {}).get("en", [])
                            if responses:
                                return tag, responses[0]
        return None

    def get_fallback(self, lang: str) -> str:
        options = self.fallback.get(lang) or self.fallback.get("en") or []
        return options[0] if options else "No relevant information found in the PUNCHLINE knowledge base."


class EntityExtractor:
    def __init__(self, fighter_chunks: Sequence[KnowledgeChunk]) -> None:
        self.name_to_chunk: Dict[str, KnowledgeChunk] = {}
        self.last_name_to_chunks: Dict[str, List[KnowledgeChunk]] = {}
        self.divisions: List[str] = []
        div_set = set()

        for ch in fighter_chunks:
            fname = ch.metadata.get("fighter_name", ch.title).strip()
            fl = fname.lower()
            if fl:
                self.name_to_chunk[fl] = ch
                parts = fl.split()
                if len(parts) >= 2 and len(parts[-1]) >= 5:
                    self.last_name_to_chunks.setdefault(parts[-1], []).append(ch)
            div = str(ch.metadata.get("division", "")).strip()
            if div and div != "Unknown":
                div_set.add(div)

        self.divisions = sorted(div_set, key=len, reverse=True)
        self._sorted_full_names = sorted(self.name_to_chunk.keys(), key=len, reverse=True)

    def extract(self, query: str) -> Tuple[List[KnowledgeChunk], List[str]]:
        q_norm = " " + re.sub(r"[^\w\s']", " ", query.lower()) + " "
        q_norm = re.sub(r"\s+", " ", q_norm)

        found_fighters: List[KnowledgeChunk] = []
        seen_ids = set()

        for full_name in self._sorted_full_names:
            if f" {full_name} " in q_norm:
                ch = self.name_to_chunk[full_name]
                if ch.chunk_id not in seen_ids:
                    found_fighters.append(ch)
                    seen_ids.add(ch.chunk_id)
                if len(found_fighters) >= 4:
                    break

        if not found_fighters:
            q_tokens = [tok for tok in re.findall(r"[a-z']+", query.lower()) if len(tok) >= 6]
            for tok in q_tokens:
                cands = self.last_name_to_chunks.get(tok, [])
                if len(cands) == 1 and cands[0].chunk_id not in seen_ids:
                    found_fighters.append(cands[0])
                    seen_ids.add(cands[0].chunk_id)

        found_divisions: List[str] = []
        for div in self.divisions:
            div_l = div.lower()
            if f" {div_l} " in q_norm:
                if not any(div_l in existing.lower() for existing in found_divisions):
                    found_divisions.append(div)

        return found_fighters, found_divisions


def l2_normalize(mat: np.ndarray) -> np.ndarray:
    arr = np.asarray(mat, dtype=np.float32)
    if arr.ndim == 1:
        norm = float(np.linalg.norm(arr))
        return arr / max(norm, 1e-12)
    norms = np.linalg.norm(arr, axis=1, keepdims=True)
    return arr / np.maximum(norms, 1e-12)


def quantize_embeddings_int8(embeddings: np.ndarray) -> Tuple[np.ndarray, np.ndarray]:
    normed = l2_normalize(embeddings)
    scales = np.max(np.abs(normed), axis=1, keepdims=True)
    scales = np.maximum(scales, 1e-8)
    q = np.clip(np.round((normed / scales) * 127.0), -127, 127).astype(np.int8)
    return q, scales.squeeze(1).astype(np.float32)


def dequantize_embeddings_int8(quantized: np.ndarray, scales: np.ndarray) -> np.ndarray:
    deq = quantized.astype(np.float32) * (scales[:, None] / 127.0)
    return l2_normalize(deq)


class VectorRetriever:
    def __init__(
        self,
        doc_chunks: Sequence[KnowledgeChunk],
        fighter_chunks: Sequence[KnowledgeChunk],
        doc_embeddings: np.ndarray,
        fighter_embeddings: np.ndarray,
        embed_query_fn: Callable[[str], np.ndarray],
        entity_extractor: Optional[EntityExtractor] = None,
    ) -> None:
        self.doc_chunks = list(doc_chunks)
        self.fighter_chunks = list(fighter_chunks)
        self.doc_emb = l2_normalize(doc_embeddings)
        self.fighter_emb = l2_normalize(fighter_embeddings)
        self.embed_query_fn = embed_query_fn
        self.entity_extractor = entity_extractor or EntityExtractor(self.fighter_chunks)

    def retrieve(
        self,
        query: str,
        top_k: int = 5,
        collection_scope: str = "auto",
        division_filter: Optional[str] = None,
        category_filter: Optional[str] = None,
    ) -> Tuple[List[RetrievedChunk], List[str], List[str]]:
        detected_fighters, detected_divisions = self.entity_extractor.extract(query)
        q_vec = l2_normalize(self.embed_query_fn(query))

        results: List[RetrievedChunk] = []
        seen_ids = set()

        if collection_scope in {"auto", "fighters"} and detected_fighters:
            for ch in detected_fighters[: min(top_k, 3)]:
                results.append(
                    RetrievedChunk(
                        chunk=ch,
                        score=1.0,
                        collection="fighters",
                        matched_by="entity_exact",
                    )
                )
                seen_ids.add(ch.chunk_id)

        if collection_scope in {"auto", "docs"}:
            doc_scores = self.doc_emb @ q_vec
            doc_order = np.argsort(-doc_scores)
            doc_limit = top_k if collection_scope == "docs" else max(top_k - len(results), 3)
            added = 0
            for idx in doc_order:
                ch = self.doc_chunks[int(idx)]
                if category_filter and ch.category != category_filter:
                    continue
                if ch.chunk_id in seen_ids:
                    continue
                results.append(
                    RetrievedChunk(
                        chunk=ch,
                        score=float(doc_scores[int(idx)]),
                        collection="docs",
                        matched_by="semantic",
                    )
                )
                seen_ids.add(ch.chunk_id)
                added += 1
                if added >= doc_limit:
                    break

        if collection_scope in {"auto", "fighters"} and len(results) < top_k:
            active_div = division_filter or (detected_divisions[0] if len(detected_divisions) == 1 else None)
            f_scores = self.fighter_emb @ q_vec
            f_order = np.argsort(-f_scores)
            for idx in f_order:
                ch = self.fighter_chunks[int(idx)]
                if ch.chunk_id in seen_ids:
                    continue
                if active_div and ch.metadata.get("division", "").lower() != active_div.lower():
                    continue
                results.append(
                    RetrievedChunk(
                        chunk=ch,
                        score=float(f_scores[int(idx)]),
                        collection="fighters",
                        matched_by="semantic_filtered" if active_div else "semantic",
                    )
                )
                seen_ids.add(ch.chunk_id)
                if len(results) >= top_k:
                    break

        results.sort(key=lambda r: (r.matched_by == "entity_exact", r.score), reverse=True)
        return (
            results[:top_k],
            [f.metadata.get("fighter_name", f.title) for f in detected_fighters],
            detected_divisions,
        )


class ChromaDualRetriever:
    def __init__(
        self,
        persist_dir: str | Path,
        doc_chunks: Sequence[KnowledgeChunk],
        fighter_chunks: Sequence[KnowledgeChunk],
        embed_passages_fn: Callable[[List[str]], np.ndarray],
        embed_query_fn: Callable[[str], np.ndarray],
        collection_prefix: str = "punchline",
        reset: bool = False,
    ) -> None:
        try:
            import chromadb
        except ImportError as exc:
            raise ImportError(
                "chromadb is required for ChromaDualRetriever. Install with: pip install chromadb"
            ) from exc

        self.persist_dir = Path(persist_dir)
        self.persist_dir.mkdir(parents=True, exist_ok=True)
        self.client = chromadb.PersistentClient(path=str(self.persist_dir))
        self.embed_query_fn = embed_query_fn
        self.doc_map = {c.chunk_id: c for c in doc_chunks}
        self.fighter_map = {c.chunk_id: c for c in fighter_chunks}
        self.entity_extractor = EntityExtractor(fighter_chunks)

        docs_name = f"{collection_prefix}_docs"
        fighters_name = f"{collection_prefix}_fighters"

        if reset:
            for cname in (docs_name, fighters_name):
                try:
                    self.client.delete_collection(cname)
                except Exception:
                    pass

        self.docs_col = self.client.get_or_create_collection(
            name=docs_name, metadata={"hnsw:space": "cosine"}
        )
        self.fighters_col = self.client.get_or_create_collection(
            name=fighters_name, metadata={"hnsw:space": "cosine"}
        )

        if self.docs_col.count() != len(doc_chunks):
            self._upsert_chunks(self.docs_col, list(doc_chunks), embed_passages_fn)
        if self.fighters_col.count() != len(fighter_chunks):
            self._upsert_chunks(self.fighters_col, list(fighter_chunks), embed_passages_fn)

    @staticmethod
    def _sanitize_meta(meta: Dict[str, Any]) -> Dict[str, Any]:
        clean: Dict[str, Any] = {}
        for k, v in meta.items():
            if isinstance(v, (str, int, float, bool)):
                clean[k] = v
            else:
                clean[k] = str(v)
        return clean

    def _upsert_chunks(
        self,
        collection: Any,
        chunks: List[KnowledgeChunk],
        embed_passages_fn: Callable[[List[str]], np.ndarray],
        batch_size: int = 256,
    ) -> None:
        texts = [c.to_embedding_text() for c in chunks]
        embs = l2_normalize(embed_passages_fn(texts))
        for start in range(0, len(chunks), batch_size):
            end = min(start + batch_size, len(chunks))
            batch = chunks[start:end]
            collection.upsert(
                ids=[c.chunk_id for c in batch],
                documents=[c.text for c in batch],
                metadatas=[self._sanitize_meta(c.metadata) for c in batch],
                embeddings=embs[start:end].tolist(),
            )
        logger.info("Indexed %d chunks into Chroma collection %s", len(chunks), collection.name)

    def retrieve(
        self,
        query: str,
        top_k: int = 5,
        collection_scope: str = "auto",
        division_filter: Optional[str] = None,
        category_filter: Optional[str] = None,
    ) -> Tuple[List[RetrievedChunk], List[str], List[str]]:
        detected_fighters, detected_divisions = self.entity_extractor.extract(query)
        q_vec = l2_normalize(self.embed_query_fn(query)).tolist()

        results: List[RetrievedChunk] = []
        seen_ids = set()

        if collection_scope in {"auto", "fighters"} and detected_fighters:
            for ch in detected_fighters[: min(top_k, 3)]:
                results.append(
                    RetrievedChunk(
                        chunk=ch,
                        score=1.0,
                        collection="fighters",
                        matched_by="entity_exact",
                    )
                )
                seen_ids.add(ch.chunk_id)

        if collection_scope in {"auto", "docs"}:
            where = {"category": category_filter} if category_filter else None
            n_res = min(top_k, max(1, self.docs_col.count()))
            res = self.docs_col.query(query_embeddings=[q_vec], n_results=n_res, where=where)
            for cid, dist in zip(res["ids"][0], res["distances"][0]):
                if cid in seen_ids or cid not in self.doc_map:
                    continue
                results.append(
                    RetrievedChunk(
                        chunk=self.doc_map[cid],
                        score=float(1.0 - dist),
                        collection="docs",
                        matched_by="chroma_cosine",
                    )
                )
                seen_ids.add(cid)

        if collection_scope in {"auto", "fighters"}:
            active_div = division_filter or (detected_divisions[0] if len(detected_divisions) == 1 else None)
            where = {"division": active_div} if active_div else None
            n_res = min(top_k, max(1, self.fighters_col.count()))
            res = self.fighters_col.query(query_embeddings=[q_vec], n_results=n_res, where=where)
            for cid, dist in zip(res["ids"][0], res["distances"][0]):
                if cid in seen_ids or cid not in self.fighter_map:
                    continue
                results.append(
                    RetrievedChunk(
                        chunk=self.fighter_map[cid],
                        score=float(1.0 - dist),
                        collection="fighters",
                        matched_by="chroma_filtered" if active_div else "chroma_cosine",
                    )
                )
                seen_ids.add(cid)

        results.sort(key=lambda r: (r.matched_by == "entity_exact", r.score), reverse=True)
        return (
            results[:top_k],
            [f.metadata.get("fighter_name", f.title) for f in detected_fighters],
            detected_divisions,
        )


def build_grounded_prompt(
    query: str,
    retrieved: Sequence[RetrievedChunk],
    answer_rules: Sequence[str],
    lang: str,
    matchup_context: Optional[str] = None,
) -> Tuple[str, str]:
    lang_label = "Indonesian" if lang == "id" else "English"
    rules_block = "\n".join(f"- {r}" for r in answer_rules)
    system_instruction = (
        "You are the PUNCHLINE Tactical Scout academic assistant for a UFC Sport Science Graph ML project.\n"
        f"Reply in {lang_label}.\n"
        "Follow these strict grounding rules:\n"
        f"{rules_block}\n"
        "- Cite the supporting chunk ID in square brackets, e.g. [doc_016] or [fighter_...].\n"
        "- If the retrieved context does not contain the answer, state clearly that the PUNCHLINE knowledge base does not cover it."
    )

    context_blocks = []
    for idx, item in enumerate(retrieved, start=1):
        ch = item.chunk
        context_blocks.append(
            f"[{ch.chunk_id}] (collection={item.collection}, category={ch.category}, score={item.score:.3f})\n"
            f"Title: {ch.title}\n"
            f"Content: {ch.text}"
        )
    if matchup_context:
        context_blocks.append(f"[live_matchup_inference]\n{matchup_context}")

    user_prompt = (
        "Retrieved PUNCHLINE Context:\n"
        + "\n\n".join(context_blocks)
        + f"\n\nUser Question: {query}\nAnswer strictly from the context above:"
    )
    return system_instruction, user_prompt


def generate_with_gemini(
    system_instruction: str,
    user_prompt: str,
    model_name: Optional[str] = None,
    api_key: Optional[str] = None,
    max_retries: int = 3,
    backoff_seconds: float = 1.5,
) -> Tuple[Optional[str], Optional[str]]:
    key = api_key or os.environ.get("GEMINI_API_KEY", "").strip()
    if not key:
        return None, None

    target_model = model_name or os.environ.get("GEMINI_MODEL", DEFAULT_GEMINI_MODEL)
    try:
        from google import genai
        from google.genai import types
    except ImportError:
        logger.warning("google-genai package is not installed; falling back to retrieval-only response.")
        return None, None

    client = genai.Client(api_key=key)
    last_err: Optional[Exception] = None
    for attempt in range(max_retries):
        try:
            response = client.models.generate_content(
                model=target_model,
                contents=user_prompt,
                config=types.GenerateContentConfig(
                    system_instruction=system_instruction,
                    temperature=0.15,
                    max_output_tokens=512,
                ),
            )
            text = getattr(response, "text", None)
            if text and text.strip():
                return text.strip(), target_model
        except Exception as exc:
            last_err = exc
            wait = backoff_seconds * (2**attempt)
            logger.warning("Gemini API call failed (attempt %d/%d): %s; retrying in %.1fs", attempt + 1, max_retries, exc, wait)
            time.sleep(wait)

    logger.error("Gemini API failed after %d attempts: %s", max_retries, last_err)
    return None, None


class PunchlineRagPipeline:
    def __init__(
        self,
        retriever: Any,
        smalltalk_cfg: Dict[str, Any],
        rag_config: Dict[str, Any],
        min_score_threshold: float = 0.25,
        gemini_model: Optional[str] = None,
    ) -> None:
        self.retriever = retriever
        self.router = SmalltalkRouter(smalltalk_cfg)
        self.answer_rules: List[str] = list(rag_config.get("answer_rules", []))
        self.default_top_k: int = int(rag_config.get("retrieval", {}).get("top_k", 5))
        self.min_score_threshold = float(min_score_threshold)
        self.gemini_model = gemini_model or DEFAULT_GEMINI_MODEL

    def ask(
        self,
        query: str,
        top_k: Optional[int] = None,
        collection_scope: str = "auto",
        matchup_context: Optional[str] = None,
        use_llm: bool = True,
    ) -> RagResponse:
        t0 = time.perf_counter()
        lang = detect_language(query)

        rule_hit = self.router.match(query)
        if rule_hit is not None:
            tag, reply = rule_hit
            return RagResponse(
                query=query,
                language=lang,
                route=f"rule:{tag}",
                answer=reply,
                citations=[],
                retrieved=[],
                detected_fighters=[],
                detected_divisions=[],
                latency_ms=(time.perf_counter() - t0) * 1000.0,
                model_used="rule-based",
            )

        k = top_k or self.default_top_k
        retrieved, fighters, divisions = self.retriever.retrieve(
            query=query,
            top_k=k,
            collection_scope=collection_scope,
        )

        best_score = max((r.score for r in retrieved), default=0.0)
        if not retrieved or best_score < self.min_score_threshold:
            return RagResponse(
                query=query,
                language=lang,
                route="abstain:low_similarity",
                answer=self.router.get_fallback(lang),
                citations=[],
                retrieved=retrieved,
                detected_fighters=fighters,
                detected_divisions=divisions,
                latency_ms=(time.perf_counter() - t0) * 1000.0,
                model_used="fallback",
            )

        sys_prompt, user_prompt = build_grounded_prompt(
            query=query,
            retrieved=retrieved,
            answer_rules=self.answer_rules,
            lang=lang,
            matchup_context=matchup_context,
        )

        citations = [r.chunk.chunk_id for r in retrieved]
        answer_text: Optional[str] = None
        model_used: Optional[str] = None

        if use_llm:
            answer_text, model_used = generate_with_gemini(
                system_instruction=sys_prompt,
                user_prompt=user_prompt,
                model_name=self.gemini_model,
            )

        if not answer_text:
            top_lines = [
                f"- [{r.chunk.chunk_id}] {r.chunk.title}: {r.chunk.text}"
                for r in retrieved[:3]
            ]
            header = (
                "Ringkasan konteks PUNCHLINE teratas (mode retrieval-only, GEMINI_API_KEY belum diset):"
                if lang == "id"
                else "Top retrieved PUNCHLINE context (retrieval-only mode, GEMINI_API_KEY not set):"
            )
            answer_text = header + "\n" + "\n".join(top_lines)
            model_used = "retrieval-only"

        return RagResponse(
            query=query,
            language=lang,
            route="rag:grounded",
            answer=answer_text,
            citations=citations,
            retrieved=retrieved,
            detected_fighters=fighters,
            detected_divisions=divisions,
            latency_ms=(time.perf_counter() - t0) * 1000.0,
            model_used=model_used,
        )


def compute_retrieval_metrics(
    benchmark_queries: Sequence[Dict[str, Any]],
    retrieve_fn: Callable[[str, int, str], Sequence[RetrievedChunk]],
    top_k: int = 5,
) -> Tuple[Dict[str, float], List[Dict[str, Any]]]:
    rows: List[Dict[str, Any]] = []
    for item in benchmark_queries:
        q = str(item["query"])
        lang = str(item["lang"])
        scope = str(item.get("scope", "auto"))
        expected = set(item["expected_ids"])

        t0 = time.perf_counter()
        hits = list(retrieve_fn(q, top_k, scope))
        latency_ms = (time.perf_counter() - t0) * 1000.0

        returned_ids = [h.chunk.chunk_id for h in hits]
        rank = None
        for idx, cid in enumerate(returned_ids, start=1):
            if cid in expected:
                rank = idx
                break

        rows.append(
            {
                "query_id": item["id"],
                "lang": lang,
                "scope": scope,
                "query": q,
                "expected_ids": "|".join(sorted(expected)),
                "top5_ids": "|".join(returned_ids),
                "first_hit_rank": rank if rank is not None else 0,
                "hit_at_1": int(rank is not None and rank <= 1),
                "hit_at_3": int(rank is not None and rank <= 3),
                "hit_at_5": int(rank is not None and rank <= 5),
                "mrr_at_5": (1.0 / rank) if rank is not None else 0.0,
                "top1_score": float(hits[0].score) if hits else 0.0,
                "latency_ms": round(latency_ms, 2),
            }
        )

    def _agg(subset: List[Dict[str, Any]], prefix: str = "") -> Dict[str, float]:
        if not subset:
            return {}
        return {
            f"{prefix}hit_at_1": float(np.mean([r["hit_at_1"] for r in subset])),
            f"{prefix}hit_at_3": float(np.mean([r["hit_at_3"] for r in subset])),
            f"{prefix}hit_at_5": float(np.mean([r["hit_at_5"] for r in subset])),
            f"{prefix}mrr_at_5": float(np.mean([r["mrr_at_5"] for r in subset])),
            f"{prefix}mean_latency_ms": float(np.mean([r["latency_ms"] for r in subset])),
        }

    summary = _agg(rows)
    summary.update(_agg([r for r in rows if r["lang"] == "en"], prefix="en_"))
    summary.update(_agg([r for r in rows if r["lang"] == "id"], prefix="id_"))
    summary.update(_agg([r for r in rows if r["scope"] == "docs"], prefix="docs_"))
    summary.update(_agg([r for r in rows if r["scope"] == "fighters"], prefix="fighters_"))
    return summary, rows


def export_quantized_rag_bundle(
    output_dir: str | Path,
    model_name: str,
    query_prefix: str,
    passage_prefix: str,
    doc_chunks: Sequence[KnowledgeChunk],
    fighter_chunks: Sequence[KnowledgeChunk],
    doc_embeddings: np.ndarray,
    fighter_embeddings: np.ndarray,
) -> Dict[str, Any]:
    out = Path(output_dir)
    out.mkdir(parents=True, exist_ok=True)

    doc_q, doc_scales = quantize_embeddings_int8(doc_embeddings)
    f_q, f_scales = quantize_embeddings_int8(fighter_embeddings)

    np.savez_compressed(
        out / "embeddings_int8.npz",
        doc_q=doc_q,
        doc_scales=doc_scales,
        fighter_q=f_q,
        fighter_scales=f_scales,
    )

    meta_payload = {
        "embedding_model": model_name,
        "embedding_dim": int(doc_embeddings.shape[1]),
        "query_prefix": query_prefix,
        "passage_prefix": passage_prefix,
        "quantization": "per_row_int8",
        "n_docs": len(doc_chunks),
        "n_fighters": len(fighter_chunks),
        "docs": [
            {
                "id": c.chunk_id,
                "category": c.category,
                "title": c.title,
                "text": c.text,
                "keywords": c.keywords,
                "metadata": c.metadata,
            }
            for c in doc_chunks
        ],
        "fighters": [
            {
                "id": c.chunk_id,
                "category": c.category,
                "title": c.title,
                "text": c.text,
                "keywords": c.keywords,
                "metadata": c.metadata,
            }
            for c in fighter_chunks
        ],
    }
    (out / "chunks_enriched.json").write_text(
        json.dumps(meta_payload, ensure_ascii=False), encoding="utf-8"
    )

    npz_kb = (out / "embeddings_int8.npz").stat().st_size / 1024.0
    json_kb = (out / "chunks_enriched.json").stat().st_size / 1024.0
    stats = {
        "output_dir": str(out),
        "embeddings_int8_kb": round(npz_kb, 1),
        "chunks_enriched_kb": round(json_kb, 1),
        "total_kb": round(npz_kb + json_kb, 1),
        "embedding_dim": int(doc_embeddings.shape[1]),
    }
    logger.info("Exported quantized RAG bundle: %.1f KB total", stats["total_kb"])
    return stats
