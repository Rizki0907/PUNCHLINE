# PUNCHLINE Team Experiments

This directory isolates per-member model exploration notebooks so all four collaborators can iterate in parallel without merge conflicts on `notebooks/PunchLine_colab_EN_done_run.ipynb` (locked as the verified baseline).

## Member Focus & File Naming

| Member | Model & Exploration Focus | Notebook File | Output Directory |
| :-- | :-- | :-- | :-- |
| Rizki Piji Fathoni | Hetero-GraphSAGE + Leakage Fixes & Per-Round Sport Science Features | `exp_rizki_graphsage.ipynb` | `outputs/experiments/rizki/` |
| Alfin Jayadi | R-GCN + Temporal Decay Edge Weighting & Style Clustering Validation | `exp_alfin_rgcn.ipynb` | `outputs/experiments/alfin/` |
| Mylovia Mahesa Ayu (Hesa) | HGT + Attention Analysis, Loss/Imbalance Tuning & Robustness | `exp_hesa_hgt.ipynb` | `outputs/experiments/hesa/` |
| Nazril Ravi Pratama | Validation-Weighted Ensemble, Calibration, Hybrid Stacking & Integration | `exp_nazril_ensemble.ipynb` | `outputs/experiments/nazril/` |

## Workflow & Push Hygiene Rules

1. Do **not** overwrite `notebooks/PunchLine_colab_EN_done_run.ipynb` directly during exploration.
2. Always `git pull origin main` before starting or pushing (or work on `exp/<name>` and merge via Pull Request).
3. Save all figures, tables, interactive charts, and checkpoints strictly inside `outputs/experiments/<name>/`.
4. Never commit `.zip`, `.pdf`, `.mp4`, or notebooks at the repository root. Unpack Colab outputs cleanly before pushing.
5. Keep code cells clean (English, no `#` inline comments, no emojis, no ASCII separator lines) and keep executed outputs saved before committing.
6. Use `PUNCHLINE_MODE=FAST` (~3-5 min on Colab GPU) while iterating; run `PUNCHLINE_MODE=FULL` once the configuration is finalized.
