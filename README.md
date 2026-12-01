# PUNCHLINE

**A Temporal Heterogeneous Knowledge Graph + GNN for Predicting MMA Fight Outcomes (KO/TKO, Submission, Decision) and Analyzing Style Clashes.**

UAS Graf Sains Data (3 SKS), S1 Sains Data, FMIPA Universitas Negeri Surabaya (Kelas INT24, Gasal 2026/2027). Theme: Sport Science.

## Research Objective

PUNCHLINE investigates whether opponent-network structure, derived fighting-style representations (GMM soft membership), and multi-hop relational context in a temporal heterogeneous UFC fight graph improve 3-class finish-method prediction (`KO/TKO`, `Submission`, `Decision`) over strong tabular baselines (`XGBoost`), while statistically analyzing how style-clash pairings associate with finish distributions.

## Team (INT24)

| Role | Name | NIM |
| :-- | :-- | :-- |
| Ketua | Rizki Piji Fathoni | 24031554029 |
| Anggota 1 | Mylovia Mahesa Ayu | 24031554001 |
| Anggota 2 | Alfin Jayadi | 24031554082 |
| Anggota 3 | Nazril Ravi Pratama | 24031554129 |

## Dataset Summary (`data/raw/`, Audited 2026-12-01)

Scraped directly from `ufcstats.com` (`1993-11-12` to `2026-11-21` completed events + upcoming events):

| File | Rows | Description |
| :-- | :-- | :-- |
| `events.csv` | 807 (806 unique) | 799 completed events + 7 unique upcoming events |
| `fighters.csv` | 4,629 | Fighter physical profiles (`height`, `weight`, `reach`, `stance`) |
| `fights.csv` | 9,021 | Fight outcomes (`8,839` decisive 3-class target bouts; `8,612` from `>= 2000`) |
| `fight_stats_total.csv` | 17,998 | Per-fighter total bout statistics (`kd`, `sig_str`, `total_str`, `td`, `sub_att`, `rev`, `ctrl`) |
| `fight_stats_round.csv` | 42,338 | Per-fighter per-round bout statistics |

## Anti-Leakage Policy

- All fighter performance statistics, imputers, scalers, division shrinkage estimators, and GMM fighting-style clusters are computed strictly from historical bouts prior to the target bout date (`<= 2022` training cutoff for parameter fitting).
- Because `fighter1` is always the winner on decisive bouts in `fights.csv`, finish-method prediction uses symmetric pair embedding aggregation (`concat(h_A + h_B, |h_A - h_B|, h_A * h_B)`).

## Repository Structure

| Path | Purpose |
| :-- | :-- |
| `data/raw/` | Scraped UFCStats CSV tables |
| `data/processed/` | Cleaned matchups and point-in-time fighter features |
| `src/` | Python modules (`scraper.py`, preprocessing, graph builder, models, evaluation) |
| `notebooks/` | Documented Jupyter Notebooks (`00_colab_ufcstats_html_inspector.ipynb`, `01_scraper_run.ipynb`, ...) |
| `outputs/figures/` | Raw exploratory and model visualizations |
| `artifacts/` | Saved graphs, checkpoints, embeddings, and predictions |
| `web/` | Interactive dashboard and Graph-RAG Tactical Scout (Phase 4) |

## Setup

```bash
pip install -r requirements.txt
```

## Timeline

- Proposal (in person): 2-3 Dec 2026
- Progress Report (GitHub `main`): 9-10 Dec 2026
- Final Seminar & Report: 16-17 Dec 2026
