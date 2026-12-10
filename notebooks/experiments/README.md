# PUNCHLINE Team Experiments

This directory archives all four collaborators' individual exploration notebooks and original baseline so every team member's contributions remain traceable before and after consolidation into the unified final pipeline ([`../PunchLine_final.ipynb`](../PunchLine_final.ipynb)).

## Member Focus, Status & File Mapping

| Member | Model & Exploration Focus | Notebook File | Output Directory | Track Status |
| :-- | :-- | :-- | :-- | :-- |
| **Rizki Piji Fathoni** | **Hetero-GraphSAGE** + Leakage Fixes, Pre-Fight Context (`is_main_event`/`is_apex`), Defense/Elo/PageRank, Per-Round Sport Science & `JK-Gated` Architecture | `exp_rizki_graphsage.ipynb`, `exp_rizki_graphsage_v2.ipynb` | `outputs/experiments/rizki/`, `outputs/experiments/rizki_v2/` | **Integrated into `PunchLine_final.ipynb`** (v2 standalone record: `V2_03` F1 `0.4615`; `V2_02` AUC `0.6472`, Bal NLL `1.0400`) |
| **Mylovia Mahesa Ayu (Hesa)** | **HGT** + Relation Attention Mass/Lift Analysis, Clustering Stability & Optuna Tuning | `exp_hesa_hgt.ipynb` | `outputs/experiments/hesa/` | **Integrated into `PunchLine_final.ipynb`** (Final HGT: F1 `0.4538`, Bal NLL `1.0397`, ECE `0.0074`, McNemar `p=0.0124`; attention lift `style_has 1.39x`) |
| **Alfin Jayadi** | **R-GCN (Weighted JK-Gated)** + Temporal Decay Edge Weighting, Basis Decomposition & Optuna | `exp_alfin_rgcn.ipynb` | `outputs/experiments/alfin/` | **Integrated into `PunchLine_final.ipynb`** (Final R-GCN `Decay4yr`: F1 `0.4499`, AUC `0.6445`, Bal NLL `1.0406`, best single GNN on validation) |
| **Nazril Ravi Pratama** | **Full End-to-End Baseline Pipeline**, Validation-Weighted Ensemble, Calibration, Hybrid Meta-Stacking, Ablations, Network Analysis & Grounded Graph-RAG KB | `exp_nazril_baseline_ensemble.ipynb` *(archived from original `PunchLine_colab_EN_done_run.ipynb`)* | `outputs/experiments/nazril/` *(consolidated final outputs in root `outputs/` & `artifacts/`)* | **Integrated & Upgraded in `PunchLine_final.ipynb`** (Final `Graph Ensemble`: F1 `0.4538`, Bal NLL `1.0397`; `Hybrid Meta-Stacker`: F1 `0.4573`, AUC `0.6510`, Bal NLL `1.0338` `p=0.0120` sig. vs XGBoost, ECE `0.0057`) |

## Workflow & Push Hygiene Rules

1. Keep `notebooks/PunchLine_final.ipynb` as the authoritative unified executed notebook at `notebooks/`.
2. Preserve all individual experiment notebooks inside `notebooks/experiments/` with executed outputs intact.
3. Never commit `.zip`, `.pdf`, `.mp4`, or credentials anywhere in the repository. Unpack Colab/Kaggle outputs cleanly into `outputs/`, `data/processed/`, and `artifacts/` before pushing.
4. Keep code cells clean (Academic English, no `#` inline comments, no emojis, no decorative ASCII separators).
