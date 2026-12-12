<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="web/public/brand/punchline-banner-dark.png" />
    <source media="(prefers-color-scheme: light)" srcset="web/public/brand/punchline-banner-light.png" />
    <img alt="PUNCHLINE" src="web/public/brand/punchline-banner-light.png" width="560" />
  </picture>
</p>

# PUNCHLINE

**A Temporal Heterogeneous Knowledge Graph + GNN Framework for Predicting MMA Fight Finish Methods (KO/TKO, Submission, Decision) and Analyzing Style Clashes.**

UAS Graf Sains Data (3 SKS), S1 Sains Data, FMIPA Universitas Negeri Surabaya (Class INT24, Gasal 2026/2027). Theme: **Sport Science**.

## Research Objective

PUNCHLINE investigates whether opponent-network structure, unsupervised fighting-style archetypes (diagonal GMM soft membership), and multi-hop relational message passing in a strictly point-in-time temporal heterogeneous UFC knowledge graph improve 3-class finish-method prediction (`KO/TKO`, `Submission`, `Decision`) and probability calibration over strong tabular baselines (`XGBoost`), while uncovering tactical style clashes, community structure, relation attention patterns, and rematch persistence.

## Team & Consolidated Model Tracks (Group 1 — INT24)

| Role | Name | NIM | Individual Track (`notebooks/experiments/`) | Key Contribution in `notebooks/PunchLine_final.ipynb` |
| :-- | :-- | :-- | :-- | :-- |
| **Team Lead** | Rizki Piji Fathoni | 24031554029 | `exp_rizki_graphsage.ipynb`, `exp_rizki_graphsage_v2.ipynb` | 5-table audit, per-round Sport Science EDA, PSI drift, leak-free `62`-node + `35`-pair backbone, `ACTIVE[q]` Soft Top-2 Style snapshots, upgraded `JK-Gated Hetero-GraphSAGE`, TreeSHAP, Plotly dashboards & final integration |
| **Member 1** | Mylovia Mahesa Ayu | 24031554001 | `exp_hesa_hgt.ipynb` | Clustering stability audit (CV log-lik & seed ARI), upgraded 4-Head `HGT` (`H64 L1 Heads4`, Temperature Scaling) & **HGT Relation Attention Mass/Lift Analysis** |
| **Member 2** | Alfin Jayadi | 24031554082 | `exp_alfin_rgcn.ipynb` | Upgraded `R-GCN` (`WeightedRGCNLayer` basis decomposition + exponential temporal edge decay `tau=4yr`, gated residuals, Jumping Knowledge & Top-3 SWA) |
| **Member 3** | Nazril Ravi Pratama | 24031554129 | `exp_nazril_baseline_ensemble.ipynb` | Core walk-forward architecture, Validation-Weighted `Graph Ensemble`, Before/After Calibration Audit, Model Diversity Matrix, Context-Aware OOF `Hybrid Meta-Stacker`, ablations `A0-A16`, network/style-clash suite & Grounded Graph-RAG KB |

## Dataset Summary (`data/raw/` -> `data/processed/`)

Self-curated dataset scraped directly from `ufcstats.com` (`1993-11-12` to `2026-11-21` completed events + upcoming events):

| File | Rows | Description |
| :-- | :-- | :-- |
| `data/raw/events.csv` | 807 (806 unique) | 799 completed events + 7 unique upcoming events |
| `data/raw/fighters.csv` | 4,629 | Fighter physical profiles (`height`, `weight`, `reach`, `stance`) |
| `data/raw/fights.csv` | 9,021 | Fight outcomes (`8,839` decisive 3-class bouts all-years; `8,612` modern `>= 2000`) |
| `data/raw/fight_stats_total.csv` | 17,998 | Per-fighter total bout statistics (`kd`, `sig_str`, `total_str`, `td`, `sub_att`, `rev`, `ctrl`) |
| `data/raw/fight_stats_round.csv` | 42,338 | Per-fighter per-round bout statistics |
| `data/processed/fights_clean.csv` | 8,612 | Cleaned modern-era (`>= 2000`) modeling cohort (`2,615` fighters, `14` divisions, `99.99%` stat coverage) |

## Final Unified Results (`notebooks/PunchLine_final.ipynb`, FULL 5-Seed Walk-Forward `2023-2026`, `n = 2,038` Test Bouts)

All models are benchmarked strictly apple-to-apple on the identical leak-free `62`-node + `35`-pair backbone (`10-year` sliding window chosen on `2020-2022` validation folds, `12`-relation `ACTIVE[q]` quarterly snapshots, exact A/B symmetry error = `0.00e+00`, Validation Temperature Scaling + L2-regularized Class Multipliers):

| Model | Macro-F1 (Tuned) | 95% CI | ROC-AUC | PR-AUC SUB | Bal NLL | ECE | Significance vs XGBoost |
| :-- | --: | :--: | --: | --: | --: | --: | :-- |
| Always DEC Baseline | `0.2187` | `0.2123 - 0.2251` | `0.5000` | `0.1781` | `3.5356` | `0.5018` | — |
| Division Prior Baseline | `0.3102` | `0.2954 - 0.3262` | `0.5692` | `0.1870` | `1.1621` | `0.0278` | — |
| Uniform Random Baseline | `0.3100` | `0.2887 - 0.3302` | `0.4969` | `0.1783` | `1.5175` | `0.2878` | — |
| **XGBoost v2** (Tabular) | `0.4545` | `0.4330 - 0.4769` | `0.6455` | `0.2572` | `1.0413` | `0.0315` | Reference |
| **R-GCN** (`Decay4yr H64 L2 B4`) | `0.4499` | `0.4284 - 0.4733` | `0.6445` | `0.2701` | `1.0406` | `0.0207` | `p_F1=0.575`, `p_NLL=0.828` |
| **Hetero-GraphSAGE** (`JK-Gated L3 H64`) | `0.4502` | `0.4282 - 0.4724` | `0.6443` | `0.2685` | `1.0407` | `0.0177` | Best `F1_SUB` (`0.3341`) |
| **HGT** (`H64 L1 Heads4`) | `0.4538` | `0.4308 - 0.4763` | `0.6455` | `0.2702` | `1.0397` | `0.0074` | **McNemar `p=0.0124`** |
| **Graph Ensemble** (Val-Weighted Pure GNN) | `0.4538` | `0.4310 - 0.4768` | `0.6451` | **`0.2709`** | `1.0397` | `0.0173` | Train-test gap `+0.030` vs XGB `+0.077` |
| **Hybrid Meta-Stacker** (Context-Aware OOF) | **`0.4573`** | **`0.4356 - 0.4801`** | **`0.6510`** | `0.2699` | **`1.0338`** | **`0.0057`** | **Bal NLL `p=0.0120` (Significant!)** |

### Verified Scientific & Graph Highlights
- **Walk-Forward vs Static Proof (`2024-2026`, `n = 1,535`):** Yearly `10yr` walk-forward outperforms Static (`<=2022` train, `2023` val) across both `R-GCN` (`0.4303 -> 0.4534`, `+0.0231`) and `XGBoost` (`0.4411 -> 0.4537`, `+0.0126`), countering `6` severe PSI-drifted features.
- **Ablation Proof (`A0-A16` on `R-GCN`, `A0 = 0.4380`):** Disabling the graph (`A1 MLP only`) drops Macro-F1 by `-0.0113`, disabling reverse `lost_*` edges (`A5`) by `-0.0137`, disabling attribute nodes (`A3`) by `-0.0129`, asymmetric head (`A8`) by `-0.0139`, disabling Jumping Knowledge (`A16`) by `-0.0126`, depth `L=1` (`-0.0128`) & `L=3` (`-0.0068`), and merging 12 relations into 8 (`A2`) by `-0.0022`.
- **Sport Science & Graph Interpretability:** `Main Events` lift KO/TKO `+15.1 pp` (`45.5%` vs `30.4%` Prelims; subgroup Macro-F1 `0.5111-0.5342`), `25ft UFC Apex` lifts Submissions (`19.2%` vs `16.8%`), rematches (`2.15%`) repeat prior finishes `50.8%` vs `37.3%` chance, `12/63` style-clash combinations are significant (`q_BH < 0.05`, `1,000` perms), Louvain modularity = `0.70` (`NMI = 0.69` vs divisions), and HGT prioritizes structural attribute relations (`style_has 1.39x`, `div_has 1.35x`, `stance_has 1.25x`).
- **Leakage Controls:** Exact A/B symmetry error = `0.00e+00` across all 3 GNNs and all 5 live Tactical Scout demo matchups; Global Label Shuffling collapses strictly to random chance (`R-GCN 0.3333`, `XGBoost 0.3321`).

## Repository Structure

| Path | Contents |
| :-- | :-- |
| `notebooks/` | **`PunchLine_final.ipynb`** (executed unified final pipeline), **`02_rag_evaluation_and_export.ipynb`** (Phase 4A Graph-RAG evaluation & int8 export), `01_scraper_run.ipynb`, `00_colab_ufcstats_html_inspector.ipynb` |
| `notebooks/experiments/` | All 4 individual team exploration tracks (`exp_rizki_graphsage.ipynb`, `exp_rizki_graphsage_v2.ipynb`, `exp_hesa_hgt.ipynb`, `exp_alfin_rgcn.ipynb`, `exp_nazril_baseline_ensemble.ipynb`) |
| `src/` | `scraper.py` (resumable UFCStats scraper), `rag_engine.py` (Phase 4A bilingual Graph-RAG engine), `export_web_artifacts.py` (parity-verified web bundle exporter) |
| `data/raw/` | 5 scraped UFCStats CSV tables |
| `data/processed/` | 6 final processed tables (`fights_clean`, `fighter_features_latest`, `graph_nodes`, `graph_edges`, `fighter_embeddings_latest`, `test_predictions`) |
| `outputs/figures/` | 28 high-DPI (300 DPI) static PNG visualizations (EDA, PSI drift, SHAP, calibration, diversity, ablations `A0-A16`, style clash, HGT attention, UMAP, 4 KG plots, robustness, RAG embedding benchmark) |
| `outputs/interactive/` | 8 interactive Plotly HTML dashboards (EDA, style radar, graph growth, model benchmark, style clash, UMAP embeddings, yearly/subgroups, Tactical Scout matchups) |
| `outputs/tables/` | 37 tidy CSV audit, benchmark, calibration, diversity, SHAP, Static vs Walk-Forward, ablation, attention, network, subgroup, robustness, Tactical Scout, and Graph-RAG benchmark tables |
| `outputs/experiments/` | Isolated artifacts from per-member exploration tracks (`rizki/`, `alfin/`, `hesa/`, etc.) |
| `artifacts/` | Final checkpoints & calibration/stacker metadata (`models/`), run logs (`logs/`), Grounded Graph-RAG KB (`rag_knowledge_base/`), and quantized `int8` RAG index (`rag_index/`) |
| `web/` | Next.js 15 v2.0 Dual-Theme (Light/Dark) + Bilingual (EN/ID) platform: 6 static CDN routes (`/`, `/scout`, `/science`, `/fighters`, `/models`, `/assistant`), live symmetric 6-model `/api/predict`, 2,038-bout backtest, 1,833-node 2D GNN embedding canvas, and SSE-streaming Graph-RAG `/api/chat` |

## Setup

### Python ML & RAG Pipeline
```bash
pip install -r requirements.txt
```

### Phase 4B Web Application (`web/`, 100% Vercel-Ready)
```bash
cd web
npm install
cp .env.example .env.local
# Optional: set GEMINI_API_KEY in .env.local for live Gemini 3.5 Flash-Lite synthesis
# Without GEMINI_API_KEY, /api/chat runs automatically in grounded retrieval mode.
npm run dev
```

To deploy on Vercel, import this GitHub repository, set **Root Directory** to `web`, and optionally configure `GEMINI_API_KEY` and `GEMINI_MODEL=gemini-3.5-flash-lite` under Project Environment Variables.

## Timeline

- Proposal & Revision: 2-5 Dec 2026 (Done)
- Progress Report & Team Model Exploration: 8-11 Dec 2026 (Done)
- Unified Final Pipeline & Phase 4A Graph-RAG Export: 10-11 Dec 2026 (Done)
- Phase 4B Interactive Web Dashboard & Tactical Scout (`web/`): 11 Dec 2026 (Done)
- Final Seminar, Report & AI Declaration: 16-17 Dec 2026 (Upcoming)
