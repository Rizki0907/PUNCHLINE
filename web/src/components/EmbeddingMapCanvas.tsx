"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { usePrefs } from "./PreferencesProvider";

type EmbTuple = [
  number, string, number, number, number, number, number,
  number, number, number, number
];

interface EmbBundle {
  divisions: string[];
  styles: string[];
  rows: EmbTuple[];
}

let cachedEmb: EmbBundle | null = null;

const STYLE_TOKENS = [
  "--color-style-0",
  "--color-style-1",
  "--color-style-2",
  "--color-style-3",
  "--color-style-4",
  "--color-style-5",
];

const SHORT_STYLE_NAMES = [
  "S0 Sub specialist",
  "S1 KO power",
  "S2 Control wrestler",
  "S3 Point striker",
  "S4 Volume striker",
  "S5 Grinder DEC",
];

export function EmbeddingMapCanvas({
  onSelectFighter,
}: {
  onSelectFighter: (u: number) => void;
}) {
  const { theme, t } = usePrefs();
  const [bundle, setBundle] = useState<EmbBundle | null>(() => cachedEmb);
  const [proj, setProj] = useState<"tsne" | "pca">("tsne");
  const [colorBy, setColorBy] = useState<"style" | "div">("style");
  const [highlightQuery, setHighlightQuery] = useState("");
  const [hovered, setHovered] = useState<{ row: EmbTuple; px: number; py: number } | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const coordsRef = useRef<Array<{ x: number; y: number; row: EmbTuple }>>([]);
  const animT = useRef<number>(0);

  useEffect(() => {
    if (bundle) return;
    fetch("/data/embeddings_2d.json", { cache: "force-cache" })
      .then((r) => r.json() as Promise<EmbBundle>)
      .then((d) => {
        cachedEmb = d;
        setBundle(d);
      });
  }, [bundle]);

  const highlightedUs = useMemo(() => {
    const q = highlightQuery.trim().toLowerCase();
    if (!q || !bundle) return new Set<number>();
    const set = new Set<number>();
    for (const r of bundle.rows) {
      if (r[1].toLowerCase().includes(q)) set.add(r[0]);
    }
    return set;
  }, [highlightQuery, bundle]);

  useEffect(() => {
    if (!bundle || !canvasRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const stylesCss = getComputedStyle(document.documentElement);
    const palette = STYLE_TOKENS.map((tok) => stylesCss.getPropertyValue(tok).trim());
    const bgColor = stylesCss.getPropertyValue("--color-paper").trim();
    const ruleColor = stylesCss.getPropertyValue("--color-rule").trim();
    const inkColor = stylesCss.getPropertyValue("--color-ink").trim();
    const accentColor = stylesCss.getPropertyValue("--color-accent").trim();

    const targetT = proj === "tsne" ? 0 : 1;
    const startT = animT.current;
    const startTime = performance.now();
    const dur = 340;
    let rafId = 0;

    function drawFrame(now: number) {
      if (!bundle || !ctx) return;
      const elapsed = Math.min(1, (now - startTime) / dur);
      const ease = 1 - Math.pow(1 - elapsed, 3);
      const mix = startT + (targetT - startT) * ease;
      animT.current = mix;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const cssW = canvas.clientWidth || 860;
      const cssH = 440;
      if (canvas.width !== Math.round(cssW * dpr) || canvas.height !== Math.round(cssH * dpr)) {
        canvas.width = Math.round(cssW * dpr);
        canvas.height = Math.round(cssH * dpr);
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = bgColor;
      ctx.fillRect(0, 0, cssW, cssH);

      const pad = 34;
      const w = cssW - pad * 2;
      const h = cssH - pad * 2;

      ctx.strokeStyle = ruleColor;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(pad, cssH / 2);
      ctx.lineTo(cssW - pad, cssH / 2);
      ctx.moveTo(cssW / 2, pad);
      ctx.lineTo(cssW / 2, cssH - pad);
      ctx.stroke();

      const mapped: Array<{ x: number; y: number; row: EmbTuple }> = [];
      const hasSearch = highlightedUs.size > 0;

      for (const r of bundle.rows) {
        const nx = r[7] * (1 - mix) + r[9] * mix;
        const ny = r[8] * (1 - mix) + r[10] * mix;
        const px = pad + ((nx + 1) / 2) * w;
        const py = pad + ((1 - ny) / 2) * h;
        mapped.push({ x: px, y: py, row: r });

        const isHit = highlightedUs.has(r[0]);
        const colIdx = colorBy === "style" ? r[3] % 6 : r[2] % 6;
        ctx.fillStyle = palette[colIdx] || accentColor;
        ctx.globalAlpha = hasSearch ? (isHit ? 1 : 0.14) : 0.78;
        ctx.beginPath();
        ctx.arc(px, py, isHit ? 5.5 : 3.2, 0, Math.PI * 2);
        ctx.fill();

        if (isHit) {
          ctx.globalAlpha = 1;
          ctx.strokeStyle = inkColor;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(px, py, 8, 0, Math.PI * 2);
          ctx.stroke();
        }
      }

      ctx.globalAlpha = 1;
      coordsRef.current = mapped;

      if (elapsed < 1) {
        rafId = window.requestAnimationFrame(drawFrame);
      }
    }

    rafId = window.requestAnimationFrame(drawFrame);
    return () => window.cancelAnimationFrame(rafId);
  }, [bundle, proj, colorBy, highlightedUs, theme]);

  function findNearest(clientX: number, clientY: number) {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const mx = clientX - rect.left;
    const my = clientY - rect.top;
    let best: { row: EmbTuple; px: number; py: number; d: number } | null = null;
    for (const pt of coordsRef.current) {
      const d = Math.hypot(pt.x - mx, pt.y - my);
      if (d < 12 && (!best || d < best.d)) {
        best = { row: pt.row, px: pt.x, py: pt.y, d };
      }
    }
    return best ? { row: best.row, px: best.px, py: best.py } : null;
  }

  return (
    <div className="sheet stack-md">
      <div className="row-between">
        <div>
          <h2 className="sub-title">{t.fighters.mapTitle}</h2>
          <p className="muted-text" style={{ fontSize: "var(--text-xs)", marginTop: "var(--space-2xs)" }}>
            {t.fighters.mapIntro}
          </p>
        </div>
      </div>

      <div className="filter-bar" style={{ gridTemplateColumns: "minmax(0, 1.5fr) repeat(2, minmax(0, 1fr))" }}>
        <div>
          <label htmlFor="emb-search" className="field-label">{t.fighters.mapHighlight}</label>
          <input
            id="emb-search"
            className="field-input"
            placeholder={t.common.searchPlaceholder}
            value={highlightQuery}
            onChange={(e) => setHighlightQuery(e.target.value)}
          />
        </div>
        <div>
          <span className="field-label">{t.fighters.mapProjection}</span>
          <div className="prompt-chips">
            <button
              type="button"
              className="chip chip-btn"
              aria-pressed={proj === "tsne"}
              onClick={() => setProj("tsne")}
            >
              t-SNE 2D Manifold
            </button>
            <button
              type="button"
              className="chip chip-btn"
              aria-pressed={proj === "pca"}
              onClick={() => setProj("pca")}
            >
              PCA 2D Global
            </button>
          </div>
        </div>
        <div>
          <span className="field-label">{t.fighters.mapColorBy}</span>
          <div className="prompt-chips">
            <button
              type="button"
              className="chip chip-btn"
              aria-pressed={colorBy === "style"}
              onClick={() => setColorBy("style")}
            >
              6 GMM Styles
            </button>
            <button
              type="button"
              className="chip chip-btn"
              aria-pressed={colorBy === "div"}
              onClick={() => setColorBy("div")}
            >
              Weight Division
            </button>
          </div>
        </div>
      </div>

      <div className="canvas-frame">
        <canvas
          ref={canvasRef}
          style={{ width: "100%", height: "440px", display: "block", cursor: hovered ? "pointer" : "crosshair" }}
          aria-label="Interactive 2D scatter plot of 1,833 learned GNN UFC fighter embeddings"
          role="img"
          onMouseMove={(e) => setHovered(findNearest(e.clientX, e.clientY))}
          onMouseLeave={() => setHovered(null)}
          onClick={(e) => {
            const hit = findNearest(e.clientX, e.clientY);
            if (hit) onSelectFighter(hit.row[0]);
          }}
        />
        {hovered && bundle ? (
          <div
            className="canvas-tooltip stack-xs"
            style={{
              left: `${Math.min(Math.max(12, hovered.px + 14), 600)}px`,
              top: `${Math.max(12, hovered.py - 12)}px`,
            }}
          >
            <strong>{hovered.row[1]}</strong>
            <span className="muted-text">{bundle.divisions[hovered.row[2]]}</span>
            <span>{SHORT_STYLE_NAMES[hovered.row[3]] ?? bundle.styles[hovered.row[3]]}</span>
            <span className="num">
              {hovered.row[4]} bouts | WR {(hovered.row[5] * 100).toFixed(0)}% | PR {hovered.row[6].toFixed(5)}
            </span>
          </div>
        ) : null}
      </div>

      {bundle && colorBy === "style" ? (
        <div className="prob-legend" style={{ fontSize: "var(--text-xs)" }}>
          {bundle.styles.map((s, idx) => (
            <span key={s} className="legend-item" title={s}>
              <span className="swatch" style={{ background: `var(${STYLE_TOKENS[idx]})` }} />
              <span>{SHORT_STYLE_NAMES[idx] ?? s}</span>
            </span>
          ))}
        </div>
      ) : null}
    </div>
  );
}
