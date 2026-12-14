"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import type { MatchupPrediction, RetrievedChunkDTO } from "@/lib/types";
import { getCachedRoster, loadFullRoster, type SlimFighter } from "@/lib/rosterClient";
import { usePrefs } from "./PreferencesProvider";
import { PageHeader } from "./PageHeader";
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

function routeBadge(route: string): { label: string; cls: string } {
  if (route === "rag:grounded") return { label: "Grounded RAG", cls: "badge badge-pass" };
  if (route.startsWith("rule:")) return { label: `Guardrail (${route.slice(5)})`, cls: "badge badge-ko" };
  return { label: "Abstained", cls: "badge badge-neutral" };
}

export function RagAssistantClient() {
  const { t } = usePrefs();
  const searchParams = useSearchParams();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [activeEvidence, setActiveEvidence] = useState<RetrievedChunkDTO[]>([]);
  const [evidenceFilter, setEvidenceFilter] = useState<"all" | "docs" | "fighters">("all");
  const [selectedChunkId, setSelectedChunkId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Optional live matchup pinning
  const [roster, setRoster] = useState<SlimFighter[]>(() => getCachedRoster() ?? []);
  const [pinA, setPinA] = useState<number | null>(null);
  const [pinB, setPinB] = useState<number | null>(null);

  const didAutoRun = useRef(false);
  const logRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let mounted = true;
    void loadFullRoster().then((all) => {
      if (mounted && all.length > 0) setRoster(all);
    });
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    const el = logRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages]);

  const topRoster = useMemo(() => roster.slice(0, 120), [roster]);
  const filteredEvidence = useMemo(() => {
    if (evidenceFilter === "all") return activeEvidence;
    return activeEvidence.filter((c) => c.collection === evidenceFilter);
  }, [activeEvidence, evidenceFilter]);

  async function submitQuery(text: string, matchupOverride?: { uA: number; uB: number }) {
    const trimmed = text.trim();
    if (!trimmed || loading) return;

    const effectiveMatchup =
      matchupOverride ??
      (pinA !== null && pinB !== null && pinA !== pinB ? { uA: pinA, uB: pinB } : undefined);

    const historyPayload = messages
      .filter((m) => m.text.trim().length > 0)
      .slice(-6)
      .map((m) => ({ role: m.role, text: m.text }));

    const now = Date.now();
    const userMsg: ChatMessage = { id: `u-${now}`, role: "user", text: trimmed };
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
          ...(effectiveMatchup ? { uA: effectiveMatchup.uA, uB: effectiveMatchup.uB } : {}),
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
                          ? { ...m.meta, modelUsed: ev.modelUsed, latencyMs: ev.latencyMs }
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
    const aStr = searchParams.get("a");
    const bStr = searchParams.get("b");
    const initialA = aStr !== null && Number.isInteger(Number(aStr)) ? Number(aStr) : undefined;
    const initialB = bStr !== null && Number.isInteger(Number(bStr)) ? Number(bStr) : undefined;
    if (initialA !== undefined && initialB !== undefined && initialA !== initialB) {
      setPinA(initialA);
      setPinB(initialB);
    }
    if (!initialQuery) return;
    didAutoRun.current = true;
    const matchup =
      initialA !== undefined && initialB !== undefined && initialA !== initialB
        ? { uA: initialA, uB: initialB }
        : undefined;
    void submitQuery(initialQuery, matchup);
  }, [searchParams]);

  function copyAnswer(id: string, text: string) {
    void navigator.clipboard?.writeText(text);
    setCopiedId(id);
    window.setTimeout(() => setCopiedId((cur) => (cur === id ? null : cur)), 1500);
  }

  return (
    <div className="panel-enter">
      <PageHeader
        eyebrow="05 // Bilingual Graph-RAG"
        title={t.assistant.title}
        intro={t.assistant.intro}
        stats={[
          { value: "2,683", label: "Chunks" },
          { value: "1.000", label: "Hit@5" },
          { value: "EN / ID", label: "Languages" },
        ]}
      />

      <section className="page-section">
        <div className="container stack-lg">
          <div className="sheet stack-sm">
            <div className="row-between">
              <span className="sub-title" style={{ fontSize: "var(--text-md)" }}>
                {t.assistant.pinTitle}
              </span>
              {pinA !== null && pinB !== null ? (
                <button
                  type="button"
                  className="btn btn-secondary btn-compact"
                  onClick={() => {
                    setPinA(null);
                    setPinB(null);
                  }}
                >
                  {t.assistant.pinClear}
                </button>
              ) : (
                <span className="muted-text" style={{ fontSize: "var(--text-xs)" }}>
                  {t.assistant.pinNone}
                </span>
              )}
            </div>

            <div className="pin-bar">
              <div>
                <label htmlFor="pin-a" className="field-label">{t.scout.fighterA}</label>
                <select
                  id="pin-a"
                  className="field-select"
                  value={pinA ?? ""}
                  onChange={(e) => setPinA(e.target.value === "" ? null : Number(e.target.value))}
                >
                  <option value="">None</option>
                  {topRoster.map((f) => (
                    <option key={f.u} value={f.u}>
                      {f.name} ({f.div})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="pin-b" className="field-label">{t.scout.fighterB}</label>
                <select
                  id="pin-b"
                  className="field-select"
                  value={pinB ?? ""}
                  onChange={(e) => setPinB(e.target.value === "" ? null : Number(e.target.value))}
                >
                  <option value="">None</option>
                  {topRoster.map((f) => (
                    <option key={f.u} value={f.u}>
                      {f.name} ({f.div})
                    </option>
                  ))}
                </select>
              </div>
              <button
                type="button"
                className="btn btn-secondary"
                disabled={messages.length === 0 || loading}
                onClick={() => {
                  setMessages([]);
                  setActiveEvidence([]);
                }}
              >
                {t.common.clear}
              </button>
            </div>
          </div>

          <div className="prompt-chips" aria-label="Sample bilingual questions">
            {t.assistant.starters.map((prompt) => (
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
                <h2 className="sub-title">{t.assistant.consoleTitle}</h2>
                <span className="muted-text">{t.assistant.chunksLabel}</span>
              </div>

              <div className="chat-log" ref={logRef} aria-live="polite">
                <div className="msg-bot">
                  <div className="msg-body">{t.assistant.welcome}</div>
                </div>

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
                          <div className="row-gap">
                            <span className={rb.cls}>{rb.label}</span>
                            <span className="badge badge-neutral">
                              {msg.meta.language === "id" ? "Bahasa Indonesia" : "English"}
                            </span>
                          </div>
                          <div className="row-gap">
                            <span className="muted-text num" style={{ fontSize: "var(--text-xs)" }}>
                              {msg.meta.latencyMs !== null
                                ? `${msg.meta.modelUsed} (${msg.meta.latencyMs.toFixed(1)} ms)`
                                : t.assistant.streamingLabel}
                            </span>
                            {!msg.streaming && msg.text ? (
                              <button
                                type="button"
                                className="cite-pill"
                                onClick={() => copyAnswer(msg.id, msg.text)}
                              >
                                {copiedId === msg.id ? t.common.copied : t.common.copy}
                              </button>
                            ) : null}
                          </div>
                        </div>
                      ) : null}

                      {msg.meta?.liveMatchup ? (
                        <div className="rule-top rule-bottom stack-xs">
                          <span className="muted-text" style={{ fontSize: "var(--text-xs)" }}>
                            Live GNN inference: {msg.meta.liveMatchup.fighterA.name} vs{" "}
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
                        {msg.text || (msg.streaming ? t.assistant.retrievingLabel : "")}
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
                  {t.assistant.title}
                </label>
                <input
                  id="rag-query-input"
                  type="text"
                  className="field-input"
                  placeholder={t.assistant.placeholder}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  disabled={loading}
                />
                <button type="submit" className="btn btn-primary" disabled={loading || !input.trim()}>
                  {t.assistant.send}
                </button>
              </form>
            </div>

            <aside className="sheet sticky-col stack-md" aria-label={t.assistant.inspectorTitle}>
              <div className="row-between rule-bottom">
                <h2 className="sub-title">{t.assistant.inspectorTitle}</h2>
                <span className="muted-text num">{filteredEvidence.length}</span>
              </div>

              {activeEvidence.length > 0 ? (
                <div className="prompt-chips">
                  {(
                    [
                      ["all", t.assistant.filterAll],
                      ["docs", t.assistant.filterDocs],
                      ["fighters", t.assistant.filterFighters],
                    ] as const
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      className="chip chip-btn"
                      aria-pressed={evidenceFilter === id}
                      onClick={() => setEvidenceFilter(id)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              ) : null}

              {filteredEvidence.length === 0 ? (
                <p className="muted-text">{t.assistant.inspectorEmpty}</p>
              ) : (
                <div className="stack-md">
                  {filteredEvidence.map((chunk) => {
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
                            {chunk.score.toFixed(3)} ({chunk.matchedBy})
                          </span>
                        </div>
                        <strong style={{ fontSize: "var(--text-sm)" }}>{chunk.title}</strong>
                        <p className="evidence-text">{chunk.text}</p>
                        {chunk.collection === "docs" ? (
                          <Link href="/models" prefetch={true} className="muted-text" style={{ fontSize: "var(--text-xs)" }}>
                            {t.nav.models}
                          </Link>
                        ) : (
                          <Link href="/fighters" prefetch={true} className="muted-text" style={{ fontSize: "var(--text-xs)" }}>
                            {t.nav.fighters}
                          </Link>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </aside>
          </div>
        </div>
      </section>
    </div>
  );
}
