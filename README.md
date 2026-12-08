# PUNCHLINE

**A Temporal Heterogeneous Knowledge Graph + GNN for Predicting MMA Fight Outcomes (KO/TKO, Submission, Decision) and Analyzing Style Clashes.**

UAS Graf Sains Data (3 SKS), S1 Sains Data, FMIPA Universitas Negeri Surabaya (Kelas INT24, Gasal 2026/2027). Theme: Sport Science.

## Research Objective

PUNCHLINE investigates whether opponent-network structure, derived fighting-style representations (GMM soft membership), and multi-hop relational context in a temporal heterogeneous UFC fight graph improve 3-class finish-method prediction (`KO/TKO`, `Submission`, `Decision`) over strong tabular baselines (`XGBoost`), while analyzing how style-clash pairings, community structure, and rematch history associate with fight finishes.

## Team (Group 1 — INT24)

| Role | Name | NIM |
| :-- | :-- | :-- |
| Ketua | Rizki Piji Fathoni | 24031554029 |
| Anggota 1 | Mylovia Mahesa Ayu | 24031554001 |
| Anggota 2 | Alfin Jayadi | 24031554082 |
| Anggota 3 | Nazril Ravi Pratama | 24031554129 |

## Dataset Summary (`data/raw/` -> `data/processed/`)

Scraped directly from `ufcstats.com` (`1993-11-12` to `2026-11-21` completed events + upcoming events):

| File | Rows | Description |
| :-- | :-- | :-- |
| `data/raw/events.csv` | 807 (806 unique) | 799 completed events + 7 unique upcoming events |
| `data/raw/fighters.csv` | 4,629 | Fighter physical profiles (`height`, `weight`, `reach`, `stance`) |
| `data/raw/fights.csv` | 9,021 | Fight outcomes (`8,839` decisive 3-class bouts all-years; `8,612` modern `>= 2000`) |
| `data/raw/fight_stats_total.csv` | 17,998 | Per-fighter total bout statistics (`kd`, `sig_str`, `total_str`, `td`, `sub_att`, `rev`, `ctrl`) |
| `data/raw/fight_stats_round.csv` | 42,338 | Per-fighter per-round bout statistics |
| `data/processed/fights_clean.csv` | 8,612 | Cleaned modern-era (`>= 2000`) modeling cohort (`2,615` fighters, `14` divisions) |

## Key Progress Results (Walk-Forward 2023–2026, `n = 2,038` Test Bouts)

All models are evaluated using a strict leak-free temporal walk-forward protocol (12-year sliding window selected on pre-test years `2020–2022`, quarterly temporal graph snapshots, symmetric prediction head):

| Model | Test Macro-F1 | Balanced NLL | Notes |
| :-- | :-: | :-: | :-- |
| Always-Decision Baseline | 0.219 | — | Majority-class collapse |
| Division Prior Baseline | 0.308 | — | Per-division historical prior |
| Random Baseline | ~0.320 | — | Uniform baseline |
| **XGBoost** (Tabular) | 0.443 | 1.050 | Train–test gap `+0.067` |
| **R-GCN** | 0.440 | 1.048 | 1 layer, `hid=64` |
| **HGT** | 0.448 | 1.048 | 2 layers, `hid=32`, 2 heads |
| **Hetero-GraphSAGE** | **0.454** | **1.047** | Best single model Macro-F1 |
| **Graph Ensemble** (R-GCN + SAGE + HGT) | 0.447 | **1.047** | Train–test gap `+0.012`; `+0.014` trend on debut cold-start (`n=403`) |

- **Relation Schema Ablation (`A0` vs `A2`):** Separating fight outcomes into 3 typed relations (`beat_ko`, `beat_sub`, `beat_dec` + `lost_*`; 6 base / 12 total) outperforms merging them into a single relation (4 base / 8 total) by `+0.012` Macro-F1 (`0.438` vs `0.426`).
- **Network & Style-Clash Highlights:** 6 GMM styles (`BIC`), 7/63 style-clash pairs significant at `q < 0.05`, Louvain communities align with weight divisions (`NMI = 0.67`), Directed PageRank correlates `r = 0.72` with win rate, and `51%` of rematches repeat the prior finish method (vs `~37%` chance).

## Repository Structure

| Path | Contents |
| :-- | :-- |
| `notebooks/` | `00_colab_ufcstats_html_inspector.ipynb`, `01_scraper_run.ipynb`, `PunchLine_colab_EN_done_run.ipynb` (full executed pipeline) |
| `src/` | `scraper.py` (modular resumable UFCStats scraper) |
| `data/raw/` | 5 scraped UFCStats CSV tables |
| `data/processed/` | Cleaned fights, point-in-time fighter features, graph nodes/edges, embeddings, test predictions |
| `outputs/figures/` | 19 exploratory, KG topology, benchmark, calibration, ablation, and robustness figures (PNG) |
| `outputs/tables/` | 21 audit, benchmark, bootstrap CI, ablation (`A0–A11`), style-clash, and robustness CSV tables |
| `artifacts/` | Trained checkpoints (`models/`), run logs (`logs/`), and RAG knowledge base (`rag_knowledge_base/`) |
| `web/` | Planned interactive dashboard & Graph-RAG Tactical Scout (Phase 4) |

## Setup

```bash
pip install -r requirements.txt
```

## Timeline

- Proposal & Revision: 2–5 Dec 2026 (Done)
- Progress Report (GitHub `main`): 9–10 Dec 2026
- Final Seminar & Report: 16–17 Dec 2026
