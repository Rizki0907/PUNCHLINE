"use client";

import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import type { MatchupPrediction, RetrievedChunkDTO } from "@/lib/types";
import { ProbBar } from "./ProbBar";

interface ChatMessageMeta {
  language: "en" | "id";
  route: string;
  citations: string[];
  retrieved: RetrievedChunkDTO[];
  liveMatchup: MatchupPrediction | null;
  modelUsed: string;
  latencyMs: number | null;
}

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  streaming?: boolean;
  meta?: ChatMessageMeta;
}

const STARTER_PROMPTS = [
  "What are the test Macro-F1, Balanced NLL, and ECE of the Hybrid Meta-Stacker?",
  "Analyze Islam Makhachev vs Justin Gaethje finish probabilities and style clash.",
  "Pasangan gaya tarung mana yang paling meningkatkan probabilitas KO/TKO pada uji style clash?",
  "Which relation types receive the highest HGT attention lift?",
  "Apakah semua model GNN lolos uji simetri tukar petarung A dan B?",
  "Kasih saran taruhan UFC paling untung minggu ini",
];

function routeBadge(route: string): { label: string; cls: string } {
  if (route === "rag:grounded") return { label: "Grounded RAG", cls: "badge badge-pass" };
  if (route.startsWith("rule:")) return { label: `Guardrail (${route.slice(5)})`, cls: "badge badge-ko" };
  return { label: "Abstained (out of domain)", cls: "badge badge-neutral" };
}

export function RagAssistantClient() {
  const searchParams = useSearchParams();
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: "welcome",
      role: "assistant",
      text: "Ask in English or Bahasa Indonesia about PUNCHLINE walk-forward metrics, A0 to A16 ablations, style-clash lift, any of the 2,615 UFC fighters, or any head-to-head matchup. Every factual answer cites verified knowledge-base chunks.",
    },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [activeEvidence, setActiveEvidence] = useState<RetrievedChunkDTO[]>([]);
  const [selectedChunkId, setSelectedChunkId] = useState<string | null>(null);
  const didAutoRun = useRef(false);
  const logRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = logRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }, [messages]);

  async function submitQuery(text: string, matchup?: { uA: number; uB: number }) {
    const trimmed = text.trim();
    if (!trimmed || loading) return;

    const historyPayload = messages
      .filter((m) => m.id !== "welcome" && m.text.trim().length > 0)
      .slice(-6)
      .map((m) => ({ role: m.role, text: m.text }));

    const now = Date.now();
    const userMsg: ChatMessage = {
      id: `u-${now}`,
      role: "user",
      text: trimmed,
    };
    const botId = `a-${now}`;
    const placeholderBot: ChatMessage = {
      id: botId,
      role: "assistant",
      text: "",
      streaming: true,
    };

    setMessages((prev) => [...prev, userMsg, placeholderBot]);
    setInput("");
    setLoading(true);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "text/event-stream",
        },
        body: JSON.stringify({
          query: trimmed,
          stream: true,
          history: historyPayload,
          ...(matchup ? { uA: matchup.uA, uB: matchup.uB } : {}),
        }),
      });

      if (!res.ok || !res.body) {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === botId
              ? { ...m, text: "Unable to process query right now.", streaming: false }
              : m
          )
        );
        return;
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const frames = buffer.split("\n\n");
        buffer = frames.pop() ?? "";

        for (const frame of frames) {
          const line = frame.trim();
          if (!line.startsWith("data:")) continue;
          const jsonStr = line.slice(5).trim();
          if (!jsonStr) continue;
          try {
            const ev = JSON.parse(jsonStr) as
              | {
                  type: "meta";
                  language: "en" | "id";
                  route: string;
                  citations: string[];
                  retrieved: RetrievedChunkDTO[];
                  liveMatchup: MatchupPrediction | null;
                }
              | { type: "delta"; text: string }
              | { type: "done"; modelUsed: string; latencyMs: number };

            if (ev.type === "meta") {
              if (ev.retrieved.length > 0) {
                setActiveEvidence(ev.retrieved);
                setSelectedChunkId(ev.retrieved[0].id);
              }
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === botId
                    ? {
                        ...m,
                        meta: {
                          language: ev.language,
                          route: ev.route,
                          citations: ev.citations,
                          retrieved: ev.retrieved,
                          liveMatchup: ev.liveMatchup,
                          modelUsed: "streaming",
                          latencyMs: null,
                        },
                      }
                    : m
                )
              );
            } else if (ev.type === "delta") {
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === botId ? { ...m, text: m.text + ev.text } : m
                )
              );
            } else if (ev.type === "done") {
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === botId
                    ? {
                        ...m,
                        streaming: false,
                        meta: m.meta
                          ? {
                              ...m.meta,
                              modelUsed: ev.modelUsed,
                              latencyMs: ev.latencyMs,
                            }
                          : undefined,
                      }
                    : m
                )
              );
            }
          } catch {
            // Skip malformed SSE chunk
          }
        }
      }
    } catch {
      setMessages((prev) =>
        prev.map((m) =>
          m.id === botId
            ? { ...m, text: "Network error reaching /api/chat.", streaming: false }
            : m
        )
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (didAutoRun.current) return;
    const initialQuery = searchParams.get("q");
    if (!initialQuery) return;
    didAutoRun.current = true;
    const aStr = searchParams.get("a");
    const bStr = searchParams.get("b");
    const initialA = aStr !== null && Number.isInteger(Number(aStr)) ? Number(aStr) : undefined;
    const initialB = bStr !== null && Number.isInteger(Number(bStr)) ? Number(bStr) : undefined;
    const matchup =
      initialA !== undefined && initialB !== undefined && initialA !== initialB
        ? { uA: initialA, uB: initialB }
        : undefined;
    void submitQuery(initialQuery, matchup);
  }, [searchParams]);

  return (
    <div className="stack-lg">
      <div className="prompt-chips" aria-label="Sample bilingual questions">
        {STARTER_PROMPTS.map((prompt) => (
          <button
            key={prompt}
            type="button"
            className="chip chip-btn"
            disabled={loading}
            onClick={() => void submitQuery(prompt)}
          >
            {prompt}
          </button>
        ))}
      </div>

      <div className="chat-shell">
        <div className="stack-md">
          <div className="row-between rule-bottom">
            <h2 className="sub-title">Bilingual Graph-RAG console</h2>
            <span className="muted-text">2,677 indexed chunks (62 docs, 2,615 fighters)</span>
          </div>

          <div className="chat-log" ref={logRef} aria-live="polite">
            {messages.map((msg) => {
              if (msg.role === "user") {
                return (
                  <div key={msg.id} className="msg-user">
                    {msg.text}
                  </div>
                );
              }
              const rb = msg.meta ? routeBadge(msg.meta.route) : null;
              return (
                <div key={msg.id} className="msg-bot">
                  {msg.meta && rb ? (
                    <div className="row-between">
                      <div className="row-between" style={{ gap: "var(--space-xs)" }}>
                        <span className={rb.cls}>{rb.label}</span>
                        <span className="badge badge-neutral">
                          {msg.meta.language === "id" ? "Bahasa Indonesia" : "English"}
                        </span>
                      </div>
                      <span className="muted-text num" style={{ fontSize: "var(--text-xs)" }}>
                        {msg.meta.latencyMs !== null
                          ? `${msg.meta.modelUsed} (${msg.meta.latencyMs.toFixed(1)} ms)`
                          : "streaming…"}
                      </span>
                    </div>
                  ) : null}

                  {msg.meta?.liveMatchup ? (
                    <div className="rule-top rule-bottom stack-sm">
                      <span className="muted-text" style={{ fontSize: "var(--text-xs)" }}>
                        Live GNN inference injected: {msg.meta.liveMatchup.fighterA.name} vs{" "}
                        {msg.meta.liveMatchup.fighterB.name} ({msg.meta.liveMatchup.division})
                      </span>
                      <ProbBar
                        probs={msg.meta.liveMatchup.models.metaStacker}
                        label="Hybrid Meta-Stacker"
                        showLegend
                      />
                    </div>
                  ) : null}

                  <div className="msg-body">
                    {msg.text || (msg.streaming ? "Retrieving grounded evidence…" : "")}
                  </div>

                  {msg.meta && msg.meta.retrieved.length > 0 ? (
                    <div className="cite-row">
                      {msg.meta.retrieved.map((chunk) => (
                        <button
                          key={chunk.id}
                          type="button"
                          className="cite-pill"
                          aria-pressed={selectedChunkId === chunk.id}
                          onClick={() => {
                            setActiveEvidence(msg.meta?.retrieved ?? []);
                            setSelectedChunkId(chunk.id);
                          }}
                        >
                          [{chunk.id}]
                        </button>
                      ))}
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>

          <form
            className="chat-form"
            onSubmit={(e) => {
              e.preventDefault();
              void submitQuery(input);
            }}
          >
            <label htmlFor="rag-query-input" className="visually-hidden">
              Ask PUNCHLINE RAG Assistant
            </label>
            <input
              id="rag-query-input"
              type="text"
              className="field-input"
              placeholder="Ask in English or Bahasa Indonesia…"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              disabled={loading}
            />
            <button type="submit" className="btn btn-primary" disabled={loading || !input.trim()}>
              Send
            </button>
          </form>
        </div>

        <aside className="sheet stack-md" aria-label="Evidence inspector">
          <div className="row-between rule-bottom">
            <h2 className="sub-title">Evidence inspector</h2>
            <span className="muted-text num">{activeEvidence.length} chunks</span>
          </div>

          {activeEvidence.length === 0 ? (
            <p className="muted-text">
              Ask a question or click a starter chip to inspect the exact knowledge-base chunks, fighter records, and retrieval scores grounding each answer.
            </p>
          ) : (
            <div className="stack-md">
              {activeEvidence.map((chunk) => {
                const isSelected = chunk.id === selectedChunkId;
                return (
                  <div
                    key={chunk.id}
                    className="evidence-item"
                    style={
                      isSelected
                        ? {
                            background: "var(--color-accent-soft)",
                            padding: "var(--space-sm)",
                            borderRadius: "var(--radius-control)",
                          }
                        : undefined
                    }
                  >
                    <div className="row-between">
                      <span className="num" style={{ fontSize: "var(--text-xs)", fontWeight: 600 }}>
                        [{chunk.id}]
                      </span>
                      <span className="badge badge-neutral num">
                        score {chunk.score.toFixed(3)} ({chunk.matchedBy})
                      </span>
                    </div>
                    <strong style={{ fontSize: "var(--text-sm)" }}>{chunk.title}</strong>
                    <p className="evidence-text">{chunk.text}</p>
                  </div>
                );
              })}
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
