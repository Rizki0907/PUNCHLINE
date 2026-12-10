# PUNCHLINE Team Experiments

This directory isolates per-member model exploration notebooks so all four collaborators can iterate in parallel without merge conflicts on `notebooks/PunchLine_colab_EN_done_run.ipynb` (locked as the verified baseline), before consolidating all winning model upgrades into one unified final pipeline (`notebooks/PunchLine_final.ipynb`).

## Member Focus, Status & File Naming

| Member | Model & Exploration Focus | Notebook File | Output Directory | Track Status |
| :-- | :-- | :-- | :-- | :-- |
| **Rizki Piji Fathoni** | **Hetero-GraphSAGE** + Leakage Fixes, Pre-Fight Context (`is_main_event`/`is_apex`), Defense/Elo/PageRank, Per-Round Sport Science & `JK-Gated` Architecture | **`exp_rizki_graphsage_v2.ipynb` `[FINAL]`** *(v1 EDA/Audit/PSI/GMM foundation: `exp_rizki_graphsage.ipynb`)* | `outputs/experiments/rizki_v2/` *(v1: `outputs/experiments/rizki/`)* | **FINALIZED** (`V2_03` 5-seed Macro-F1 = **`0.4615`**; `V2_02` ROC-AUC = **`0.6472`**, Bal NLL = **`1.0400`**, PR-AUC SUB = **`0.2711`**, Main Event = **`0.5398`**) |
| **Alfin Jayadi** | **R-GCN (JK-Gated)** + Temporal Decay Edge Weighting, Optuna & Style Clustering Validation | `exp_alfin_rgcn.ipynb` **`[FINAL]`** | `outputs/experiments/alfin/` | **FINALIZED** (`RGCN_JK_Optuna_Tuned` `τ=2.0yr`, Tuned Macro-F1 = **`0.4510`**, `+0.0207` vs XGBoost `p=0.05`; Unweighted Bal NLL = **`1.0441`**, Symmetry = `0.0`) |
| Mylovia Mahesa Ayu (Hesa) | **HGT** + Attention Analysis, Loss/Imbalance Tuning & Optuna Search | `exp_hesa_hgt.ipynb` | `outputs/experiments/hesa/` | **Executed** (HGT Optuna `hid=64, L=1, heads=4`, Val Bal NLL = `1.0419`, Test Macro-F1 = `0.4485`; relation attention mass & `K=2..8` style clustering audit) |
| Nazril Ravi Pratama | **Validation-Weighted Ensemble**, Calibration, Hybrid Stacking & Integration | `exp_nazril_ensemble.ipynb` | `outputs/experiments/nazril/` | In Progress |

## Integration Handoff Note (From Rizki's Finalized Hetero-GraphSAGE Track)

For the unified final notebook (`notebooks/PunchLine_final.ipynb`), the verified building blocks ready from Rizki's finalized track are:
1. **Shared Feature & Graph Backbone (`exp_rizki_graphsage_v2.ipynb`):** `62` leak-free point-in-time node features + `35` strictly symmetric pair features (`exact A/B swap error = 0.00e+00`, `global label shuffle = 0.2775`), full-history `12`-relation quarterly snapshots (`recency_q = 0`), and **Soft Top-2 `has_style` edges**.
2. **Finalized Hetero-GraphSAGE Models (`exp_rizki_graphsage_v2.ipynb`):** **`V2_02`** (`JK-Gated L2 H96 Mean SoftStyle`) and **`V2_03`** (`JK-Gated L3 H64 Mean SoftStyle`) with Top-3 SWA checkpoint averaging.
3. **Expanded Audit, EDA & Clustering Narrative (`exp_rizki_graphsage.ipynb`):** 5-table audit, per-round pacing EDA, PSI Feature Drift audit, and 4-metric style validation (BIC, AIC, Silhouette, DBI + GMM vs K-Means).

## Workflow & Push Hygiene Rules

1. Do **not** overwrite `notebooks/PunchLine_colab_EN_done_run.ipynb` directly during exploration.
2. Always `git pull origin main` before starting or pushing (or work on `exp/<name>` and merge via Pull Request).
3. Save all figures, tables, interactive charts, and checkpoints strictly inside `outputs/experiments/<name>/`.
4. Never commit `.zip`, `.pdf`, `.mp4`, or notebooks at the repository root. Unpack Colab/Kaggle outputs cleanly before pushing.
5. Keep code cells clean (English, no `#` inline comments, no emojis, no ASCII separator lines) and keep executed outputs saved before committing.
6. Use `PUNCHLINE_MODE=FAST` (~3-5 min on GPU) while iterating; run `PUNCHLINE_MODE=FULL` once the configuration is finalized.
