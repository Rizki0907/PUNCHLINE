"use client";

import { useEffect, useRef, useState } from "react";
import type { RagChatResponse, RetrievedChunkDTO } from "@/lib/types";
import { ProbBar } from "./ProbBar";

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  meta?: RagChatResponse;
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

export function RagAssistantClient({
  initialQuery,
  initialA,
  initialB,
}: {
  initialQuery?: string;
  initialA?: number;
  initialB?: number;
}) {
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

  async function submitQuery(text: string, matchup?: { uA: number; uB: number }) {
    const trimmed = text.trim();
    if (!trimmed || loading) return;

    const historyPayload = messages
      .filter((m) => m.id !== "welcome")
      .slice(-6)
      .map((m) => ({ role: m.role, text: m.text }));

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: "user",
      text: trimmed,
    };
    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setLoading(true);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          query: trimmed,
          history: historyPayload,
          ...(matchup ? { uA: matchup.uA, uB: matchup.uB } : {}),
        }),
      });
      const data = (await res.json()) as RagChatResponse;
      if (!res.ok) {
        setMessages((prev) => [
          ...prev,
          { id: `e-${Date.now()}`, role: "assistant", text: "Unable to process query right now." },
        ]);
        return;
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: "assistant",
          text: data.answer,
          meta: data,
        },
      ]);
      if (data.retrieved.length > 0) {
        setActiveEvidence(data.retrieved);
        setSelectedChunkId(data.retrieved[0].id);
      }
    } catch {
      setMessages((prev) => [
        ...prev,
        { id: `e-${Date.now()}`, role: "assistant", text: "Network error reaching /api/chat." },
      ]);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (didAutoRun.current || !initialQuery) return;
    didAutoRun.current = true;
    const matchup =
      initialA !== undefined && initialB !== undefined && initialA !== initialB
        ? { uA: initialA, uB: initialB }
        : undefined;
    void submitQuery(initialQuery, matchup);
  }, [initialQuery, initialA, initialB]);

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

          <div className="chat-log" aria-live="polite">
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
                        {msg.meta.modelUsed} ({msg.meta.latencyMs.toFixed(1)} ms)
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

                  <div className="msg-body">{msg.text}</div>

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
            {loading ? <div className="muted-text">Retrieving grounded evidence…</div> : null}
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
              placeholder="Ask in English or Bahasa Indonesia..."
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
