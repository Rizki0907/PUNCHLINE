from __future__ import annotations

import json
import logging
import math
import re
from pathlib import Path
from types import SimpleNamespace
from typing import Any, Dict, List, Tuple

import networkx as nx
import numpy as np
import pandas as pd
import torch
import torch.nn as nn
import torch.nn.functional as F
import xgboost as xgb
from sklearn.mixture import GaussianMixture

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")
logger = logging.getLogger("punchline.export_web")

ROOT = Path(__file__).resolve().parent.parent
RAW_DIR = ROOT / "data" / "raw"
PROC_DIR = ROOT / "data" / "processed"
TAB_DIR = ROOT / "outputs" / "tables"
ART_DIR = ROOT / "artifacts"
WEB_DATA_DIR = ROOT / "web" / "src" / "data"

CLASSES = ["KO/TKO", "SUB", "DEC"]
REL3 = ["ko", "sub", "dec"]
NODE_T = ["fighter", "division", "stance", "style"]
ALL_REL_KEYS = [
    ("fighter", "beat_ko", "fighter"),
    ("fighter", "lost_ko", "fighter"),
    ("fighter", "beat_sub", "fighter"),
    ("fighter", "lost_sub", "fighter"),
    ("fighter", "beat_dec", "fighter"),
    ("fighter", "lost_dec", "fighter"),
    ("fighter", "in_div", "division"),
    ("division", "div_has", "fighter"),
    ("fighter", "has_stance", "stance"),
    ("stance", "stance_has", "fighter"),
    ("fighter", "has_style", "style"),
    ("style", "style_has", "fighter"),
]

STANCES = ["Orthodox", "Southpaw", "Switch", "Other", "Unknown"]

ACC_KEYS = [
    "n", "win", "min_all", "ko_w", "sub_w", "dec_w", "ko_l", "sub_l", "min_s",
    "sig", "sig_att", "tot_str", "tot_att", "td", "td_att", "sub", "kd", "rev", "ctrl",
    "sig_abs", "sig_abs_att", "td_abs", "td_abs_att", "sub_abs", "kd_abs",
    "r1_sig", "r1_ctrl", "r1_min", "r1_fin", "late_sig", "late_rnds",
]

RATE_DEFS = [
    ("sig_pm", "sig", "min_s", 1.0, "min"),
    ("sig_acc", "sig", "sig_att", 1.0, "att"),
    ("sig_abs_pm", "sig_abs", "min_s", 1.0, "min"),
    ("sig_abs_rate", "sig_abs", "sig_abs_att", 1.0, "att"),
    ("td_pm", "td", "min_s", 1.0, "min"),
    ("td_acc", "td", "td_att", 1.0, "td"),
    ("td_abs_pm", "td_abs", "min_s", 1.0, "min"),
    ("td_abs_rate", "td_abs", "td_abs_att", 1.0, "td"),
    ("sub_pm", "sub", "min_s", 1.0, "min"),
    ("sub_abs_pm", "sub_abs", "min_s", 1.0, "min"),
    ("kd_pm", "kd", "min_s", 1.0, "min"),
    ("kd_abs_pm", "kd_abs", "min_s", 1.0, "min"),
    ("ctrl_share", "ctrl", "min_s", 60.0, "min"),
    ("total_str_acc", "tot_str", "tot_att", 1.0, "att"),
    ("rev_pm", "rev", "min_s", 1.0, "min"),
    ("win_rate", "win", "n", 1.0, "fight"),
    ("ko_win_rate", "ko_w", "n", 1.0, "fight"),
    ("sub_win_rate", "sub_w", "n", 1.0, "fight"),
    ("dec_win_rate", "dec_w", "n", 1.0, "fight"),
    ("ko_loss_rate", "ko_l", "n", 1.0, "fight"),
    ("sub_loss_rate", "sub_l", "n", 1.0, "fight"),
    ("avg_min", "min_all", "n", 1.0, "fight"),
    ("r1_sig_pm", "r1_sig", "r1_min", 1.0, "min"),
    ("r1_ctrl_share", "r1_ctrl", "r1_min", 60.0, "min"),
    ("r1_finish_rate", "r1_fin", "n", 1.0, "fight"),
    ("late_sig_per_rnd", "late_sig", "late_rnds", 1.0, "fight"),
]

V2_FEAT_NAMES = (
    [d[0] for d in RATE_DEFS]
    + [
        "str_def", "td_def", "sig_diff_pm", "late_round_pace_ratio",
        "log_n_fights", "days_rest_log", "is_debut",
        "height_cm", "reach_cm", "weight_kg", "ape_index", "rh_ratio", "reach_missing", "height_missing",
        "log_cum_sig_abs", "log_cum_kd_abs",
        "ewma_ko_w", "ewma_sub_w", "ewma_dec_w", "ewma_ko_l", "ewma_sub_l", "ewma_min",
        "elo_norm", "opp_elo_norm", "pr_dom_log", "pr_vuln_log",
        "career_span_yr", "fights_last_365d", "recent_fin_3", "recent_kol_3",
    ]
)

STYLE_COLS = [
    "sig_pm", "sig_acc", "td_pm", "td_acc", "sub_pm",
    "kd_pm", "ctrl_share", "ko_win_rate", "sub_win_rate", "dec_win_rate",
]

PAIR_NAMES_V2 = [
    "div_p_ko", "div_p_sub", "div_p_dec", "is_women",
    "is_main_event", "is_5rnd_era_main", "is_comain", "is_main_card", "card_pos_norm",
    "is_apex", "is_ppv", "is_high_altitude",
    "abs_dhgt", "abs_drch", "abs_dape", "stance_diff", "style_cos",
    "is_rematch", "log_rematch_n", "rem_prev_ko", "rem_prev_sub", "rem_prev_dec",
    "ko_danger_clash", "sub_danger_clash", "td_def_clash", "str_def_clash",
    "dec_rate_prod", "finish_rate_prod", "r1_finish_sum",
    "abs_elo_diff", "sum_elo", "abs_pr_dom_diff",
    "min_log_exp", "abs_exp_diff", "has_debut_pair",
]


def parse_method_class(method_text: str) -> int:
    text = str(method_text).strip().upper()
    if text.startswith("KO/TKO") or text.startswith("TKO") or text.startswith("KO "):
        return 0
    if text.startswith("SUB"):
        return 1
    if "DEC" in text and "OVERTURNED" not in text and "DQ" not in text:
        return 2
    return -1


def parse_clock_to_seconds(clock_text: object) -> float:
    try:
        parts = str(clock_text).strip().split(":")
        return float(int(parts[0]) * 60 + int(parts[1]))
    except Exception:
        return np.nan


def parse_height_cm(text: object) -> float:
    match = re.match(r"\s*(\d+)'\s*(\d+)", str(text))
    return (int(match.group(1)) * 12 + int(match.group(2))) * 2.54 if match else np.nan


def parse_reach_cm(text: object) -> float:
    try:
        return float(str(text).replace('"', "").strip()) * 2.54
    except Exception:
        return np.nan


def parse_weight_kg(text: object) -> float:
    match = re.search(r"(\d+(?:\.\d+)?)", str(text))
    return float(match.group(1)) * 0.45359237 if match else np.nan


def shrink_rate(num: np.ndarray, den: np.ndarray, prior: np.ndarray, k: float) -> np.ndarray:
    out = (num + k * prior) / np.maximum(den + k, 1e-9)
    return np.where(den + k > 0, out, prior)


def apply_temperature(probs: np.ndarray, temp: float) -> np.ndarray:
    logits = np.log(np.clip(probs, 1e-12, 1.0)) / max(float(temp), 1e-6)
    logits = logits - logits.max(axis=-1, keepdims=True)
    ex = np.exp(logits)
    return ex / ex.sum(axis=-1, keepdims=True)


def run_rgcn_embed(sd: Dict[str, torch.Tensor], x_fighter: torch.Tensor, eid: Dict, ewt: Dict, node_n: Dict[str, int], layers: int, num_bases: int) -> Tuple[torch.Tensor, torch.Tensor]:
    hid = sd["inp.0.weight"].shape[0]
    h0 = F.linear(x_fighter, sd["inp.0.weight"], sd["inp.0.bias"])
    h0 = F.layer_norm(h0, (hid,), sd["inp.1.weight"], sd["inp.1.bias"])
    h0 = F.relu(h0)
    h0 = F.linear(h0, sd["inp.4.weight"], sd["inp.4.bias"])

    h = {"fighter": h0}
    for t in NODE_T[1:]:
        h[t] = sd[f"emb.{t}.weight"]
    jk_hist = [h["fighter"]]

    offs, cur = {}, 0
    for t in NODE_T:
        offs[t] = cur
        cur += node_n[t]
    rel_to_id = {k: idx for idx, k in enumerate(ALL_REL_KEYS)}

    ei_parts, et_parts, ew_parts = [], [], []
    for k, v in eid.items():
        if v.shape[1] == 0:
            continue
        off_src, off_dst = offs[k[0]], offs[k[2]]
        ei_parts.append(v + torch.tensor([[off_src], [off_dst]], dtype=torch.long))
        et_parts.append(torch.full((v.shape[1],), rel_to_id[k], dtype=torch.long))
        ew_parts.append(ewt[k])
    ei_cat = torch.cat(ei_parts, dim=1)
    et_cat = torch.cat(et_parts, dim=0)
    ew_cat = torch.cat(ew_parts, dim=0)
    src_all, dst_all = ei_cat[0], ei_cat[1]

    for l_idx in range(layers):
        cat = torch.cat([h[t] for t in NODE_T], dim=0)
        bases = sd[f"convs.{l_idx}.bases"]
        comp = sd[f"convs.{l_idx}.comp"]
        rel_mats = torch.einsum("rb,bio->rio", comp, bases)
        out = F.linear(cat, sd[f"convs.{l_idx}.self_lin.weight"], sd[f"convs.{l_idx}.self_lin.bias"])

        deg = torch.zeros(cat.size(0), dtype=cat.dtype)
        deg.index_add_(0, dst_all, ew_cat.to(cat.dtype))
        deg = deg.clamp(min=1.0)
        norm_w = ew_cat.to(cat.dtype) / deg[dst_all]

        msg_acc = torch.zeros_like(out)
        for r in range(len(ALL_REL_KEYS)):
            mask = et_cat == r
            if not mask.any():
                continue
            msg = torch.matmul(cat[src_all[mask]], rel_mats[r]) * norm_w[mask].unsqueeze(-1)
            msg_acc.index_add_(0, dst_all[mask], msg)
        o_cat = out + msg_acc

        new_h = {}
        for t in NODE_T:
            upd = o_cat[offs[t] : offs[t] + node_n[t]]
            upd_act = F.relu(upd)
            g_val = torch.sigmoid(F.linear(torch.cat([h[t], upd_act], dim=-1), sd[f"gates.{l_idx}.weight"], sd[f"gates.{l_idx}.bias"]))
            new_h[t] = F.layer_norm(h[t] + g_val * upd_act, (hid,), sd[f"norms.{l_idx}.weight"], sd[f"norms.{l_idx}.bias"])
        h = new_h
        jk_hist.append(h["fighter"])

    jk_in = torch.cat(jk_hist, dim=-1)
    hf = F.linear(jk_in, sd["jk_proj.0.weight"], sd["jk_proj.0.bias"])
    hf = F.layer_norm(hf, (hid,), sd["jk_proj.1.weight"], sd["jk_proj.1.bias"])
    hf = F.relu(hf)
    return hf, x_fighter


def run_sage_embed(sd: Dict[str, torch.Tensor], x_fighter: torch.Tensor, eid: Dict, node_n: Dict[str, int], layers: int) -> Tuple[torch.Tensor, torch.Tensor]:
    hid = sd["inp.0.weight"].shape[0]
    h0 = F.linear(x_fighter, sd["inp.0.weight"], sd["inp.0.bias"])
    h0 = F.layer_norm(h0, (hid,), sd["inp.1.weight"], sd["inp.1.bias"])
    h0 = F.relu(h0)
    h0 = F.linear(h0, sd["inp.4.weight"], sd["inp.4.bias"])

    h = {"fighter": h0}
    for t in NODE_T[1:]:
        h[t] = sd[f"emb.{t}.weight"]
    jk_hist = [h["fighter"]]

    for l_idx in range(layers):
        per_dst: Dict[str, List[torch.Tensor]] = {t: [] for t in NODE_T}
        for k in ALL_REL_KEYS:
            ei = eid[k]
            if ei.shape[1] == 0:
                continue
            src_t, rel_nm, dst_t = k
            key_str = f"convs.{l_idx}.convs.<{src_t}___{rel_nm}___{dst_t}>"
            w_l = sd[f"{key_str}.lin_l.weight"]
            b_l = sd[f"{key_str}.lin_l.bias"]
            w_r = sd[f"{key_str}.lin_r.weight"]

            src_idx, dst_idx = ei[0], ei[1]
            n_dst = node_n[dst_t]
            agg = torch.zeros((n_dst, hid), dtype=h[src_t].dtype)
            cnt = torch.zeros((n_dst, 1), dtype=h[src_t].dtype)
            agg.index_add_(0, dst_idx, h[src_t][src_idx])
            cnt.index_add_(0, dst_idx, torch.ones((src_idx.numel(), 1), dtype=h[src_t].dtype))
            mean_nbr = agg / cnt.clamp(min=1.0)
            out_rel = F.linear(mean_nbr, w_l, b_l) + F.linear(h[dst_t], w_r)
            per_dst[dst_t].append(out_rel)

        new_h = {}
        for t in NODE_T:
            if not per_dst[t]:
                new_h[t] = h[t]
            else:
                upd = torch.stack(per_dst[t], dim=0).mean(dim=0)
                upd_act = F.relu(upd)
                g_val = torch.sigmoid(F.linear(torch.cat([h[t], upd_act], dim=-1), sd[f"gates.{l_idx}.weight"], sd[f"gates.{l_idx}.bias"]))
                new_h[t] = F.layer_norm(h[t] + g_val * upd_act, (hid,), sd[f"norms.{l_idx}.weight"], sd[f"norms.{l_idx}.bias"])
        h = new_h
        jk_hist.append(h["fighter"])

    jk_in = torch.cat(jk_hist, dim=-1)
    hf = F.linear(jk_in, sd["jk_proj.0.weight"], sd["jk_proj.0.bias"])
    hf = F.layer_norm(hf, (hid,), sd["jk_proj.1.weight"], sd["jk_proj.1.bias"])
    hf = F.relu(hf)
    return hf, x_fighter


def run_hgt_embed(sd: Dict[str, torch.Tensor], x_fighter: torch.Tensor, eid: Dict, node_n: Dict[str, int], layers: int, heads: int = 4) -> Tuple[torch.Tensor, torch.Tensor]:
    hid = sd["inp.0.weight"].shape[0]
    d_head = hid // heads
    scale = math.sqrt(d_head)

    h0 = F.linear(x_fighter, sd["inp.0.weight"], sd["inp.0.bias"])
    h0 = F.layer_norm(h0, (hid,), sd["inp.1.weight"], sd["inp.1.bias"])
    h0 = F.relu(h0)
    h0 = F.linear(h0, sd["inp.4.weight"], sd["inp.4.bias"])

    h = {"fighter": h0}
    for t in NODE_T[1:]:
        h[t] = sd[f"emb.{t}.weight"]
    jk_hist = [h["fighter"]]

    rel_index = {k: idx for idx, k in enumerate(ALL_REL_KEYS)}

    for l_idx in range(layers):
        k_dict, q_dict, v_dict = {}, {}, {}
        for t in NODE_T:
            kqv = F.linear(h[t], sd[f"convs.{l_idx}.kqv_lin.lins.{t}.weight"], sd[f"convs.{l_idx}.kqv_lin.lins.{t}.bias"])
            k_t, q_t, v_t = torch.chunk(kqv, 3, dim=-1)
            k_dict[t] = k_t.view(-1, heads, d_head)
            q_dict[t] = q_t.view(-1, heads, d_head)
            v_dict[t] = v_t.view(-1, heads, d_head)

        k_rel_w = sd[f"convs.{l_idx}.k_rel.weight"].view(heads, len(ALL_REL_KEYS), d_head, d_head).transpose(0, 1)
        v_rel_w = sd[f"convs.{l_idx}.v_rel.weight"].view(heads, len(ALL_REL_KEYS), d_head, d_head).transpose(0, 1)

        dst_edges: Dict[str, List[Tuple[torch.Tensor, torch.Tensor, torch.Tensor]]] = {t: [] for t in NODE_T}
        for k in ALL_REL_KEYS:
            ei = eid[k]
            if ei.shape[1] == 0:
                continue
            src_t, rel_nm, dst_t = k
            r_idx = rel_index[k]
            src_idx, dst_idx = ei[0], ei[1]

            k_s = torch.einsum("nhd,hde->nhe", k_dict[src_t][src_idx], k_rel_w[r_idx])
            v_s = torch.einsum("nhd,hde->nhe", v_dict[src_t][src_idx], v_rel_w[r_idx])
            q_d = q_dict[dst_t][dst_idx]
            p_r = sd[f"convs.{l_idx}.p_rel.{src_t}__{rel_nm}__{dst_t}"].view(1, heads)
            att_score = ((q_d * k_s).sum(dim=-1) * p_r) / scale
            dst_edges[dst_t].append((dst_idx, att_score, v_s))

        outd = {}
        for t in NODE_T:
            if not dst_edges[t]:
                outd[t] = None
                continue
            n_dst = node_n[t]
            all_dst = torch.cat([x[0] for x in dst_edges[t]], dim=0)
            all_att = torch.cat([x[1] for x in dst_edges[t]], dim=0)
            all_val = torch.cat([x[2] for x in dst_edges[t]], dim=0)

            max_per_dst = torch.full((n_dst, heads), -1e30, dtype=all_att.dtype)
            max_per_dst.scatter_reduce_(0, all_dst.unsqueeze(-1).expand(-1, heads), all_att, reduce="amax", include_self=True)
            exp_att = torch.exp(all_att - max_per_dst[all_dst])
            sum_exp = torch.zeros((n_dst, heads), dtype=all_att.dtype)
            sum_exp.index_add_(0, all_dst, exp_att)
            alpha = exp_att / sum_exp[all_dst].clamp(min=1e-12)

            msg = alpha.unsqueeze(-1) * all_val
            agg = torch.zeros((n_dst, heads, d_head), dtype=all_val.dtype)
            agg.index_add_(0, all_dst, msg)
            agg_flat = agg.reshape(n_dst, hid)

            out_lin = F.linear(F.gelu(agg_flat), sd[f"convs.{l_idx}.out_lin.lins.{t}.weight"], sd[f"convs.{l_idx}.out_lin.lins.{t}.bias"])
            beta = torch.sigmoid(sd[f"convs.{l_idx}.skip.{t}"])
            outd[t] = beta * out_lin + (1.0 - beta) * h[t]

        new_h = {}
        for t in NODE_T:
            upd = outd.get(t)
            if upd is None:
                new_h[t] = h[t]
            else:
                upd_act = F.relu(upd)
                g_val = torch.sigmoid(F.linear(torch.cat([h[t], upd_act], dim=-1), sd[f"gates.{l_idx}.weight"], sd[f"gates.{l_idx}.bias"]))
                new_h[t] = F.layer_norm(h[t] + g_val * upd_act, (hid,), sd[f"norms.{l_idx}.weight"], sd[f"norms.{l_idx}.bias"])
        h = new_h
        jk_hist.append(h["fighter"])

    jk_in = torch.cat(jk_hist, dim=-1)
    hf = F.linear(jk_in, sd["jk_proj.0.weight"], sd["jk_proj.0.bias"])
    hf = F.layer_norm(hf, (hid,), sd["jk_proj.1.weight"], sd["jk_proj.1.bias"])
    hf = F.relu(hf)
    return hf, x_fighter


def run_head_score(sd: Dict[str, torch.Tensor], ha: torch.Tensor, hb: torch.Tensor, xa: torch.Tensor, xb: torch.Tensor, e: torch.Tensor) -> torch.Tensor:
    hid = sd["graph_head.0.weight"].shape[0]
    zg = torch.cat([ha + hb, (ha - hb).abs(), ha * hb, e], dim=-1)
    zf = torch.cat([xa + xb, (xa - xb).abs(), e], dim=-1)

    lg = F.linear(zg, sd["graph_head.0.weight"], sd["graph_head.0.bias"])
    lg = F.layer_norm(lg, (hid,), sd["graph_head.1.weight"], sd["graph_head.1.bias"])
    lg = F.relu(lg)
    lg = F.linear(lg, sd["graph_head.4.weight"], sd["graph_head.4.bias"])

    lf = F.linear(zf, sd["skip_head.0.weight"], sd["skip_head.0.bias"])
    lf = F.layer_norm(lf, (hid,), sd["skip_head.1.weight"], sd["skip_head.1.bias"])
    lf = F.relu(lf)
    lf = F.linear(lf, sd["skip_head.4.weight"], sd["skip_head.4.bias"])

    alpha = torch.sigmoid(sd["fusion_gate"])
    return alpha * lg + (1.0 - alpha) * lf


def extract_head_weights(sd: Dict[str, torch.Tensor]) -> Dict[str, Any]:
    def _r(t: torch.Tensor, dec: int = 6) -> Any:
        return np.round(t.detach().cpu().numpy().astype(np.float64), dec).tolist()

    return {
        "fusion_gate": round(float(sd["fusion_gate"].item()), 6),
        "graph_head": {
            "w0": _r(sd["graph_head.0.weight"]),
            "b0": _r(sd["graph_head.0.bias"]),
            "ln_w": _r(sd["graph_head.1.weight"]),
            "ln_b": _r(sd["graph_head.1.bias"]),
            "w1": _r(sd["graph_head.4.weight"]),
            "b1": _r(sd["graph_head.4.bias"]),
        },
        "skip_head": {
            "w0": _r(sd["skip_head.0.weight"]),
            "b0": _r(sd["skip_head.0.bias"]),
            "ln_w": _r(sd["skip_head.1.weight"]),
            "ln_b": _r(sd["skip_head.1.bias"]),
            "w1": _r(sd["skip_head.4.weight"]),
            "b1": _r(sd["skip_head.4.bias"]),
        },
    }


def compact_xgb_trees(xgb_json_path: Path) -> Dict[str, Any]:
    raw = json.loads(xgb_json_path.read_text(encoding="utf-8"))
    base_str = raw["learner"]["learner_model_param"]["base_score"].strip("[]")
    base_scores = [float(x) for x in base_str.split(",")]
    attrs = raw["learner"].get("attributes", {})
    best_iter = int(attrs["best_iteration"]) if "best_iteration" in attrs else None
    model_block = raw["learner"]["gradient_booster"]["model"]
    trees_raw = model_block["trees"]
    tree_info = model_block["tree_info"]
    limit = (best_iter + 1) * 3 if best_iter is not None else len(trees_raw)
    compact = []
    for idx in range(min(limit, len(trees_raw))):
        tr = trees_raw[idx]
        compact.append(
            {
                "c": int(tree_info[idx]),
                "l": tr["left_children"],
                "r": tr["right_children"],
                "f": tr["split_indices"],
                "t": [float(v) for v in tr["split_conditions"]],
                "w": [float(v) for v in tr["base_weights"]],
                "d": tr["default_left"],
            }
        )
    return {"base_scores": base_scores, "best_iteration": best_iter, "trees": compact}


def build_pipeline_state() -> SimpleNamespace:
    cfg = json.loads((ART_DIR / "logs" / "config.json").read_text(encoding="utf-8"))["cfg"]
    start_year = int(cfg["start_year"])
    train_end = str(cfg["train_end"])
    master_seed = int(cfg["master_seed"])
    ewma_alpha = float(cfg["ewma_alpha"])
    style_soft_thresh = float(cfg["style_soft_thresh"])
    kappa = {
        "min": float(cfg["kappa_min"]),
        "att": float(cfg["kappa_att"]),
        "td": float(cfg["kappa_td"]),
        "fight": float(cfg["kappa_fight"]),
    }

    raw_events = pd.read_csv(RAW_DIR / "events.csv")
    raw_fights = pd.read_csv(RAW_DIR / "fights.csv")
    raw_fighters = pd.read_csv(RAW_DIR / "fighters.csv")
    raw_tot = pd.read_csv(RAW_DIR / "fight_stats_total.csv")
    raw_rnd = pd.read_csv(RAW_DIR / "fight_stats_round.csv")

    events_clean = raw_events.drop_duplicates(subset=["event_id"]).copy()
    events_clean["date"] = pd.to_datetime(events_clean["date"], errors="coerce")
    events_comp = events_clean[events_clean["upcoming"].astype(str).str.lower() != "true"].copy()

    fights_dedup = raw_fights.drop_duplicates(subset=["fight_id"]).copy()
    fights_dedup["bout_pos"] = fights_dedup.groupby("event_id").cumcount()
    fights_dedup["event_n_bouts"] = fights_dedup.groupby("event_id")["fight_id"].transform("count")

    fg = fights_dedup.merge(events_comp[["event_id", "name", "date", "location"]], on="event_id", how="left")
    fg = fg[fg["date"].notna()].copy()
    fg = fg[fg["date"].dt.year >= start_year].copy()
    fg = fg[fg["winner"] == "fighter1"].copy()
    fg["y"] = fg["method"].map(parse_method_class)
    fg = fg[(fg["y"] >= 0) & (fg["fighter1_id"] != fg["fighter2_id"])].copy()
    fg = fg.rename(columns={"weight_class": "division", "name": "event_name"}).sort_values(["date", "fight_id"]).reset_index(drop=True)
    fg["year"] = fg["date"].dt.year.astype(int)
    fg["round_num_end"] = pd.to_numeric(fg["round_"], errors="coerce")
    fg["time_sec_end"] = fg["time_"].map(parse_clock_to_seconds)
    fg["minutes"] = ((fg["round_num_end"] - 1.0) * 5.0 + fg["time_sec_end"] / 60.0).clip(lower=0.1)
    fg["q"] = (fg["year"] - start_year) * 4 + (fg["date"].dt.month - 1) // 3
    fg["split"] = np.where(fg["date"] <= pd.Timestamp(train_end), "train", "test")
    fg["is_main_event"] = (fg["bout_pos"] == 0).astype(float)
    fg["is_5rnd_era_main"] = ((fg["bout_pos"] == 0) & (fg["date"] >= pd.Timestamp("2011-11-01"))).astype(float)
    fg["is_comain"] = (fg["bout_pos"] == 1).astype(float)
    fg["is_main_card"] = (fg["bout_pos"] <= 4).astype(float)
    fg["card_pos_norm"] = fg["bout_pos"] / np.maximum(fg["event_n_bouts"] - 1.0, 1.0)
    fg["is_apex"] = (
        (fg["date"] >= pd.Timestamp("2020-05-01"))
        & fg["location"].astype(str).str.contains("Las Vegas", na=False)
        & fg["event_name"].astype(str).str.contains("Fight Night", na=False)
    ).astype(float)
    fg["is_ppv"] = fg["event_name"].astype(str).str.match(r"^UFC\s+\d+", na=False).astype(float)
    fg["is_high_altitude"] = fg["location"].astype(str).str.contains("Salt Lake City|Denver|Mexico City|Bogota", case=False, na=False).astype(float)

    fid = pd.Index(pd.unique(pd.concat([fg["fighter1_id"], fg["fighter2_id"]])))
    n_fighters = len(fid)
    fidx_map = {f: i for i, f in enumerate(fid)}
    divs = sorted(fg["division"].unique())
    didx_map = {d: i for i, d in enumerate(divs)}

    fg["w"] = fg["fighter1_id"].map(fidx_map).astype(int)
    fg["l"] = fg["fighter2_id"].map(fidx_map).astype(int)
    fg["d"] = fg["division"].map(didx_map).astype(int)

    nf = len(fg)
    qmax = int(fg["q"].max())
    w_arr = fg["w"].to_numpy()
    l_arr = fg["l"].to_numpy()
    y_arr = fg["y"].to_numpy()
    q_arr = fg["q"].to_numpy()
    dd_arr = fg["d"].to_numpy()
    min_arr = fg["minutes"].to_numpy(float)
    end_r_arr = fg["round_num_end"].fillna(3.0).to_numpy(float)
    split_arr = fg["split"].to_numpy()
    qix = {q: np.where(q_arr == q)[0] for q in range(qmax + 2)}
    tr_ix = np.where(split_arr == "train")[0]
    f_days = (fg["date"] - pd.Timestamp(f"{start_year}-01-01")).dt.days.to_numpy(float)

    st_tot = raw_tot.copy()
    stat_tot_cols = ["kd", "sig_str", "sig_str_att", "total_str", "total_str_att", "td", "td_att", "sub_att", "rev", "ctrl_sec"]
    for col in stat_tot_cols[:-1]:
        st_tot[col] = pd.to_numeric(st_tot[col], errors="coerce").fillna(0.0)
    st_tot["ctrl_sec"] = st_tot["ctrl"].map(parse_clock_to_seconds).fillna(0.0)
    st_tot_idx = st_tot.drop_duplicates(subset=["fight_id", "fighter_id"]).set_index(["fight_id", "fighter_id"])[stat_tot_cols]
    sw = st_tot_idx.reindex(pd.MultiIndex.from_arrays([fg["fight_id"], fg["fighter1_id"]])).to_numpy(float)
    sl = st_tot_idx.reindex(pd.MultiIndex.from_arrays([fg["fight_id"], fg["fighter2_id"]])).to_numpy(float)
    has_s = (~np.isnan(sw[:, 1])) & (~np.isnan(sl[:, 1]))

    st_round = raw_rnd.copy()
    for col in ["kd", "sig_str", "sig_str_att", "td", "sub_att"]:
        st_round[col] = pd.to_numeric(st_round[col], errors="coerce").fillna(0.0)
    st_round["ctrl_sec"] = st_round["ctrl"].map(parse_clock_to_seconds).fillna(0.0)
    r1_agg = st_round[st_round["round_num"] == 1].groupby(["fight_id", "fighter_id"]).agg(r1_sig=("sig_str", "sum"), r1_ctrl=("ctrl_sec", "sum"), r1_td=("td", "sum"))
    late_agg = st_round[st_round["round_num"] >= 2].groupby(["fight_id", "fighter_id"]).agg(late_sig=("sig_str", "sum"), late_rounds=("round_num", "count"))
    round_idx = r1_agg.join(late_agg, how="outer").fillna(0.0)
    rw = round_idx.reindex(pd.MultiIndex.from_arrays([fg["fight_id"], fg["fighter1_id"]])).to_numpy(float)
    rl = round_idx.reindex(pd.MultiIndex.from_arrays([fg["fight_id"], fg["fighter2_id"]])).to_numpy(float)
    has_r = (~np.isnan(rw[:, 0])) & (~np.isnan(rl[:, 0]))

    fighters_parsed = raw_fighters.drop_duplicates(subset=["fighter_id"]).set_index("fighter_id").reindex(fid)
    names = (fighters_parsed["first_name"].fillna("") + " " + fighters_parsed["last_name"].fillna("")).str.strip().to_numpy()
    hgt_raw = fighters_parsed["height"].map(parse_height_cm).to_numpy(float)
    rch_raw = fighters_parsed["reach"].map(parse_reach_cm).to_numpy(float)
    wgt_raw = fighters_parsed["weight"].map(parse_weight_kg).to_numpy(float)
    hgt_na = np.isnan(hgt_raw).astype(float)
    rch_na = np.isnan(rch_raw).astype(float)
    stance = fighters_parsed["stance"].map(
        lambda s: "Unknown" if pd.isna(s) or str(s).strip() == "" else (str(s).strip() if str(s).strip() in STANCES[:3] else "Other")
    ).map({s: i for i, s in enumerate(STANCES)}).to_numpy(int)

    train_div_s = pd.Series(np.concatenate([dd_arr[tr_ix], dd_arr[tr_ix]])).groupby(np.concatenate([w_arr[tr_ix], l_arr[tr_ix]]))
    global_div = int(pd.Series(dd_arr[tr_ix]).mode().iloc[0])
    dmode_train = train_div_s.agg(lambda s: s.value_counts().index[0]).reindex(range(n_fighters)).fillna(global_div).to_numpy(int)
    all_div_s = pd.Series(np.concatenate([dd_arr, dd_arr])).groupby(np.concatenate([w_arr, l_arr]))
    dmode = all_div_s.agg(lambda s: s.value_counts().index[0]).reindex(range(n_fighters)).fillna(global_div).to_numpy(int)

    train_f_mask = np.zeros(n_fighters, dtype=bool)
    train_f_mask[np.unique(np.concatenate([w_arr[tr_ix], l_arr[tr_ix]]))] = True

    def impute_train_only(arr_raw: np.ndarray) -> np.ndarray:
        arr = arr_raw.copy()
        gmed = float(np.nanmedian(arr[train_f_mask]))
        dmed = {}
        for d_id in range(len(divs)):
            m = train_f_mask & (dmode_train == d_id) & (~np.isnan(arr))
            dmed[d_id] = float(np.median(arr[m])) if m.any() else gmed
        for idx in range(n_fighters):
            if np.isnan(arr[idx]):
                arr[idx] = dmed.get(int(dmode_train[idx]), gmed)
        return arr

    hgt = impute_train_only(hgt_raw)
    rch = impute_train_only(rch_raw)
    wgt = impute_train_only(wgt_raw)
    ape_index = rch - hgt
    rh_ratio = rch / np.maximum(hgt, 1.0)

    firstq = np.full(n_fighters, 10**6)
    np.minimum.at(firstq, w_arr, q_arr)
    np.minimum.at(firstq, l_arr, q_arr)

    def extract_side_vals(ix: np.ndarray, who: str) -> dict:
        y_s, mn, end_r = y_arr[ix], min_arr[ix], end_r_arr[ix]
        has, has_rv = has_s[ix].astype(float), has_r[ix].astype(float)
        me, op = (sw, sl) if who == "w" else (sl, sw)
        rm = rw if who == "w" else rl
        g = lambda mat, col: np.nan_to_num(mat[ix, col]) * has
        gr = lambda mat, col: np.nan_to_num(mat[ix, col]) * has_rv
        is_w = float(who == "w")
        r1_dur = np.minimum(mn, 5.0) * has_rv
        return {
            "n": np.ones(len(ix)), "win": np.full(len(ix), is_w), "min_all": mn,
            "ko_w": (y_s == 0) * is_w, "sub_w": (y_s == 1) * is_w, "dec_w": (y_s == 2) * is_w,
            "ko_l": (y_s == 0) * (1.0 - is_w), "sub_l": (y_s == 1) * (1.0 - is_w), "min_s": mn * has,
            "sig": g(me, 1), "sig_att": g(me, 2), "tot_str": g(me, 3), "tot_att": g(me, 4),
            "td": g(me, 5), "td_att": g(me, 6), "sub": g(me, 7), "kd": g(me, 0), "rev": g(me, 8), "ctrl": g(me, 9),
            "sig_abs": g(op, 1), "sig_abs_att": g(op, 2), "td_abs": g(op, 5), "td_abs_att": g(op, 6),
            "sub_abs": g(op, 7), "kd_abs": g(op, 0),
            "r1_sig": gr(rm, 0), "r1_ctrl": gr(rm, 1), "r1_min": r1_dur,
            "r1_fin": ((y_s < 2) & (end_r <= 1.0)).astype(float), "late_sig": gr(rm, 3), "late_rnds": gr(rm, 4),
        }

    dacc = {k: np.zeros(len(divs)) for k in ACC_KEYS}
    for who in ("w", "l"):
        v_tr = extract_side_vals(tr_ix, who)
        for k in ACC_KEYS:
            np.add.at(dacc[k], dd_arr[tr_ix], v_tr[k])
    prior = {}
    for name, num, den, sc, kt in RATE_DEFS:
        gl = dacc[num].sum() / max(dacc[den].sum() * sc, 1e-9)
        m0 = kappa[kt] * sc
        prior[name] = (dacc[num] + m0 * gl) / np.maximum(dacc[den] * sc + m0, 1e-9)

    acc_snaps, ewma_snaps, elo_snaps, pr_snaps, traj_snaps, divq, days_list = [], [], [], [], [], [], []
    acc = {k: np.zeros(n_fighters) for k in ACC_KEYS}
    ewma = np.column_stack([prior[k][dmode_train] for k in ["ko_win_rate", "sub_win_rate", "dec_win_rate", "ko_loss_rate", "sub_loss_rate", "avg_min"]])
    elo = np.full(n_fighters, 1500.0)
    opp_elo_sum = np.zeros(n_fighters)
    first_day = np.full(n_fighters, np.nan)
    last_day = np.full(n_fighters, np.nan)
    fight_dates_hist = [[] for _ in range(n_fighters)]
    recent_fin_hist = [[] for _ in range(n_fighters)]
    recent_kol_hist = [[] for _ in range(n_fighters)]
    divcur = np.full(n_fighters, -1)

    g_dom = nx.DiGraph()
    g_vuln = nx.DiGraph()
    g_dom.add_nodes_from(range(n_fighters))
    g_vuln.add_nodes_from(range(n_fighters))
    t0_origin = pd.Timestamp(f"{start_year}-01-01")

    def compute_pr_vec(graph_nx: nx.DiGraph) -> np.ndarray:
        if graph_nx.number_of_edges() == 0:
            return np.zeros(n_fighters, dtype=float)
        pr_dict = nx.pagerank(graph_nx, alpha=0.85, max_iter=50, tol=1e-5)
        vec = np.array([pr_dict.get(i, 0.0) for i in range(n_fighters)], dtype=float)
        return np.log1p(vec * n_fighters)

    logger.info("Building %d quarterly point-in-time snapshots...", qmax + 1)
    for q in range(qmax + 1):
        ix = qix[q]
        for ids in (w_arr[ix], l_arr[ix]):
            divcur[ids] = dd_arr[ix]
        qday = (pd.Timestamp(year=start_year + q // 4, month=(q % 4) * 3 + 1, day=1) - t0_origin).days
        acc_snaps.append(({k: v.copy() for k, v in acc.items()}, last_day.copy()))
        ewma_snaps.append(ewma.copy())
        avg_opp_e = (opp_elo_sum + 2.0 * 1500.0) / (acc["n"] + 2.0)
        elo_snaps.append(np.column_stack([(elo - 1500.0) / 100.0, (avg_opp_e - 1500.0) / 100.0]))
        pr_snaps.append(np.column_stack([compute_pr_vec(g_dom), compute_pr_vec(g_vuln)]))
        c_span = np.where(np.isnan(first_day), 0.0, np.clip((qday - first_day) / 365.25, 0.0, 20.0))
        act_365 = np.array([sum(1 for d_prev in fight_dates_hist[u] if qday - d_prev <= 365.0) for u in range(n_fighters)], dtype=float)
        rec_fin3 = np.array([np.mean(recent_fin_hist[u][-3:]) if recent_fin_hist[u] else 0.5 for u in range(n_fighters)], dtype=float)
        rec_kol3 = np.array([np.mean(recent_kol_hist[u][-3:]) if recent_kol_hist[u] else 0.15 for u in range(n_fighters)], dtype=float)
        traj_snaps.append(np.column_stack([c_span, act_365, rec_fin3, rec_kol3]))
        divq.append(np.where(divcur >= 0, divcur, dmode_train))
        days_list.append(qday)

        for who, ids in (("w", w_arr[ix]), ("l", l_arr[ix])):
            vals = extract_side_vals(ix, who)
            for k in ACC_KEYS:
                np.add.at(acc[k], ids, vals[k])
            obs = np.column_stack([vals["ko_w"], vals["sub_w"], vals["dec_w"], vals["ko_l"], vals["sub_l"], vals["min_all"]])
            for j_idx, u in enumerate(ids):
                ewma[u] = (1.0 - ewma_alpha) * ewma[u] + ewma_alpha * obs[j_idx]

        for f_i in ix:
            w_u, l_u, y_u, d_u = int(w_arr[f_i]), int(l_arr[f_i]), int(y_arr[f_i]), float(f_days[f_i])
            ew_u, el_u = elo[w_u], elo[l_u]
            opp_elo_sum[w_u] += el_u
            opp_elo_sum[l_u] += ew_u
            exp_w = 1.0 / (1.0 + 10.0 ** ((el_u - ew_u) / 400.0))
            k_val = 32.0 if y_u < 2 else 24.0
            elo[w_u] = ew_u + k_val * (1.0 - exp_w)
            elo[l_u] = el_u - k_val * (1.0 - exp_w)
            g_dom.add_edge(l_u, w_u)
            g_vuln.add_edge(w_u, l_u)
            for u in (w_u, l_u):
                if np.isnan(first_day[u]):
                    first_day[u] = d_u
                last_day[u] = d_u if np.isnan(last_day[u]) else max(last_day[u], d_u)
                fight_dates_hist[u].append(d_u)
                recent_fin_hist[u].append(1.0 if y_u < 2 else 0.0)
            recent_kol_hist[w_u].append(0.0)
            recent_kol_hist[l_u].append(1.0 if y_u == 0 else 0.0)

    active = [firstq <= q for q in range(qmax + 1)]
    npre = [a[0]["n"] for a in acc_snaps]

    rate_names = [d[0] for d in RATE_DEFS]
    fe_v2 = []
    for q in range(qmax + 1):
        s_q, ld_q = acc_snaps[q]
        d_q = divq[q]
        r_cols = [shrink_rate(s_q[num], s_q[den] * sc, prior[name][d_q], kappa[kt] * sc) for name, num, den, sc, kt in RATE_DEFS]
        str_def = 1.0 - r_cols[rate_names.index("sig_abs_rate")]
        td_def = 1.0 - r_cols[rate_names.index("td_abs_rate")]
        sig_diff = r_cols[rate_names.index("sig_pm")] - r_cols[rate_names.index("sig_abs_pm")]
        r1_rate = r_cols[rate_names.index("r1_sig_pm")]
        late_rate = r_cols[rate_names.index("late_sig_per_rnd")]
        pace_ratio = late_rate / np.maximum(r1_rate * 5.0 + 1.0, 1.0)
        days_v = np.where(np.isnan(ld_q), 365.0, np.clip(days_list[q] - ld_q, 0.0, 1500.0))
        extra_cols = [
            str_def, td_def, sig_diff, pace_ratio,
            np.log1p(s_q["n"]), np.log1p(days_v), (s_q["n"] == 0).astype(float),
            hgt, rch, wgt, ape_index, rh_ratio, rch_na, hgt_na,
            np.log1p(s_q["sig_abs"]), np.log1p(s_q["kd_abs"]),
        ]
        fe_v2.append(np.hstack([np.column_stack(r_cols + extra_cols), ewma_snaps[q], elo_snaps[q], pr_snaps[q], traj_snaps[q]]))

    q_val0 = (pd.Timestamp(train_end).year + 1 - start_year) * 4
    six = [V2_FEAT_NAMES.index(c) for c in STYLE_COLS]
    x_style_fit = fe_v2[q_val0][npre[q_val0] >= 3][:, six]
    mu_st, sd_st = x_style_fit.mean(0), x_style_fit.std(0) + 1e-9
    x_style_z = (x_style_fit - mu_st) / sd_st
    gm = GaussianMixture(n_components=6, covariance_type="diag", reg_covar=1e-3, n_init=5, random_state=master_seed).fit(x_style_z)
    gam_v2 = [gm.predict_proba((fe[:, six] - mu_st) / sd_st).astype(np.float32) for fe in fe_v2]

    rem_n = np.zeros(nf)
    rem_m = np.zeros((nf, 3))
    hist_p: Dict[Tuple[int, int], List[int]] = {}
    for i in np.argsort(fg["date"].to_numpy(), kind="stable"):
        pk = (min(int(w_arr[i]), int(l_arr[i])), max(int(w_arr[i]), int(l_arr[i])))
        if pk in hist_p:
            rem_n[i] = len(hist_p[pk])
            rem_m[i, hist_p[pk][-1]] = 1.0
        hist_p.setdefault(pk, []).append(int(y_arr[i]))

    rng_ab = np.random.default_rng(master_seed)
    swap_mask = rng_ab.random(nf) < 0.5
    a_all = np.where(swap_mask, l_arr, w_arr)
    b_all = np.where(swap_mask, w_arr, l_arr)

    gdiv = np.zeros((len(divs), 3))
    for c in range(3):
        gdiv[:, c] = np.bincount(dd_arr[tr_ix][y_arr[tr_ix] == c], minlength=len(divs))
    gdiv = (gdiv + 3.0) / (gdiv.sum(1, keepdims=True) + 9.0)
    is_women = np.array([d.startswith("Women") for d in divs], dtype=float)

    full_snaps = [np.hstack([fe_v2[q], gam_v2[q]]) for q in range(qmax + 1)]
    tr_rows = np.vstack([np.vstack([full_snaps[q_arr[i]][a_all[i]], full_snaps[q_arr[i]][b_all[i]]]) for i in tr_ix[::2]])
    mu_x, sd_x = tr_rows.mean(0), tr_rows.std(0) + 1e-6
    xq_norm = [((x - mu_x) / sd_x).astype(np.float32) for x in full_snaps]

    fidx = {n: idx for idx, n in enumerate(V2_FEAT_NAMES)}
    fa = np.stack([fe_v2[q_arr[i]][a_all[i]] for i in range(nf)])
    fb = np.stack([fe_v2[q_arr[i]][b_all[i]] for i in range(nf)])
    ga = np.array([gam_v2[q_arr[i]][a_all[i]] for i in range(nf)])
    gb = np.array([gam_v2[q_arr[i]][b_all[i]] for i in range(nf)])
    style_cos = (ga * gb).sum(1) / (np.linalg.norm(ga, axis=1) * np.linalg.norm(gb, axis=1) + 1e-8)

    e_raw = np.column_stack(
        [
            gdiv[dd_arr],
            is_women[dd_arr],
            fg["is_main_event"].to_numpy(float),
            fg["is_5rnd_era_main"].to_numpy(float),
            fg["is_comain"].to_numpy(float),
            fg["is_main_card"].to_numpy(float),
            fg["card_pos_norm"].to_numpy(float),
            fg["is_apex"].to_numpy(float),
            fg["is_ppv"].to_numpy(float),
            fg["is_high_altitude"].to_numpy(float),
            np.abs(hgt[a_all] - hgt[b_all]) / 10.0,
            np.abs(rch[a_all] - rch[b_all]) / 10.0,
            np.abs(ape_index[a_all] - ape_index[b_all]) / 10.0,
            (stance[a_all] != stance[b_all]).astype(float),
            style_cos,
            (rem_n > 0).astype(float),
            np.log1p(rem_n),
            rem_m,
            fa[:, fidx["ko_win_rate"]] * fb[:, fidx["ko_loss_rate"]] + fb[:, fidx["ko_win_rate"]] * fa[:, fidx["ko_loss_rate"]],
            fa[:, fidx["sub_win_rate"]] * fb[:, fidx["sub_loss_rate"]] + fb[:, fidx["sub_win_rate"]] * fa[:, fidx["sub_loss_rate"]],
            fa[:, fidx["td_pm"]] * (1.0 - fb[:, fidx["td_def"]]) + fb[:, fidx["td_pm"]] * (1.0 - fa[:, fidx["td_def"]]),
            fa[:, fidx["sig_pm"]] * (1.0 - fb[:, fidx["str_def"]]) + fb[:, fidx["sig_pm"]] * (1.0 - fa[:, fidx["str_def"]]),
            fa[:, fidx["dec_win_rate"]] * fb[:, fidx["dec_win_rate"]],
            (fa[:, fidx["ko_win_rate"]] + fa[:, fidx["sub_win_rate"]]) * (fb[:, fidx["ko_win_rate"]] + fb[:, fidx["sub_win_rate"]]),
            fa[:, fidx["r1_finish_rate"]] + fb[:, fidx["r1_finish_rate"]],
            np.abs(fa[:, fidx["elo_norm"]] - fb[:, fidx["elo_norm"]]),
            fa[:, fidx["elo_norm"]] + fb[:, fidx["elo_norm"]],
            np.abs(fa[:, fidx["pr_dom_log"]] - fb[:, fidx["pr_dom_log"]]),
            np.minimum(fa[:, fidx["log_n_fights"]], fb[:, fidx["log_n_fights"]]),
            np.abs(fa[:, fidx["log_n_fights"]] - fb[:, fidx["log_n_fights"]]),
            np.maximum(fa[:, fidx["is_debut"]], fb[:, fidx["is_debut"]]),
        ]
    )
    e_mu, e_sd = e_raw[tr_ix].mean(0), e_raw[tr_ix].std(0) + 1e-6

    edge_src = {r: np.where(y_arr == idx)[0] for idx, r in enumerate(REL3)}
    cnt = {r: np.searchsorted(q_arr[edge_src[r]], np.arange(qmax + 2), side="left") for r in REL3}
    node_n = {"fighter": n_fighters, "division": len(divs), "stance": len(STANCES), "style": 6}

    def build_qmax_snapshot(soft_style: bool = True, half_life: float | None = None) -> Tuple[Dict, Dict]:
        eid, ewt = {}, {}
        q_yr = qmax / 4.0
        for r in REL3:
            n_e = cnt[r][qmax]
            src = edge_src[r][:n_e]
            w_e, l_e = w_arr[src], l_arr[src]
            if half_life is None or len(src) == 0:
                wt = np.ones(len(src), dtype=np.float32)
            else:
                dt_yr = np.maximum(0.0, q_yr - (q_arr[src] / 4.0))
                wt = np.exp(-math.log(2.0) * dt_yr / float(half_life)).astype(np.float32)
            eid[("fighter", f"beat_{r}", "fighter")] = torch.as_tensor(np.stack([w_e, l_e]), dtype=torch.long)
            ewt[("fighter", f"beat_{r}", "fighter")] = torch.as_tensor(wt, dtype=torch.float32)
            eid[("fighter", f"lost_{r}", "fighter")] = torch.as_tensor(np.stack([l_e, w_e]), dtype=torch.long)
            ewt[("fighter", f"lost_{r}", "fighter")] = torch.as_tensor(wt, dtype=torch.float32)

        act = np.where(active[qmax])[0]
        ones_a = torch.ones(len(act), dtype=torch.float32)
        eid[("fighter", "in_div", "division")] = torch.as_tensor(np.stack([act, divq[qmax][act]]), dtype=torch.long)
        ewt[("fighter", "in_div", "division")] = ones_a
        eid[("division", "div_has", "fighter")] = torch.as_tensor(np.stack([divq[qmax][act], act]), dtype=torch.long)
        ewt[("division", "div_has", "fighter")] = ones_a
        eid[("fighter", "has_stance", "stance")] = torch.as_tensor(np.stack([act, stance[act]]), dtype=torch.long)
        ewt[("fighter", "has_stance", "stance")] = ones_a
        eid[("stance", "stance_has", "fighter")] = torch.as_tensor(np.stack([stance[act], act]), dtype=torch.long)
        ewt[("stance", "stance_has", "fighter")] = ones_a

        gam_act = gam_v2[qmax][act]
        top1 = gam_act.argmax(1)
        if not soft_style:
            f_nodes, s_nodes, w_st = act, top1, np.ones(len(act), dtype=np.float32)
        else:
            order = np.argsort(-gam_act, axis=1)
            top2 = order[:, 1]
            p1 = gam_act[np.arange(len(act)), top1].astype(np.float32)
            p2 = gam_act[np.arange(len(act)), top2].astype(np.float32)
            keep2 = p2 >= style_soft_thresh
            f_nodes = np.concatenate([act, act[keep2]])
            s_nodes = np.concatenate([top1, top2[keep2]])
            w_st = np.concatenate([p1, p2[keep2]]).astype(np.float32)
        eid[("fighter", "has_style", "style")] = torch.as_tensor(np.stack([f_nodes, s_nodes]), dtype=torch.long)
        ewt[("fighter", "has_style", "style")] = torch.as_tensor(w_st, dtype=torch.float32)
        eid[("style", "style_has", "fighter")] = torch.as_tensor(np.stack([s_nodes, f_nodes]), dtype=torch.long)
        ewt[("style", "style_has", "fighter")] = torch.as_tensor(w_st, dtype=torch.float32)
        return eid, ewt

    return SimpleNamespace(
        fg=fg, fid=fid, names=names, divs=divs, didx=didx_map, dmode=dmode,
        stance=stance, hgt=hgt, rch=rch, wgt=wgt, ape_index=ape_index,
        fe_qmax=fe_v2[qmax], gam_qmax=gam_v2[qmax], xq_qmax=xq_norm[qmax],
        mu_x=mu_x, sd_x=sd_x, e_mu=e_mu, e_sd=e_sd, gdiv=gdiv, is_women=is_women,
        hist_p=hist_p, node_n=node_n, build_qmax_snapshot=build_qmax_snapshot,
    )


def main() -> None:
    WEB_DATA_DIR.mkdir(parents=True, exist_ok=True)
    state = build_pipeline_state()
    meta = json.loads((ART_DIR / "models" / "ensemble_and_calibration_metadata.json").read_text(encoding="utf-8"))

    x_t = torch.as_tensor(state.xq_qmax, dtype=torch.float32)
    ckpts = {
        "R-GCN": torch.load(ART_DIR / "models" / "rgcn_best.pt", map_location="cpu", weights_only=False),
        "GraphSAGE": torch.load(ART_DIR / "models" / "graphsage_best.pt", map_location="cpu", weights_only=False),
        "HGT": torch.load(ART_DIR / "models" / "hgt_best.pt", map_location="cpu", weights_only=False),
    }

    with torch.no_grad():
        eid_rgcn, ewt_rgcn = state.build_qmax_snapshot(
            soft_style=bool(ckpts["R-GCN"]["hp"].get("soft_style", True)),
            half_life=ckpts["R-GCN"]["hp"].get("half_life", 4.0),
        )
        hf_rgcn, _ = run_rgcn_embed(
            ckpts["R-GCN"]["state_dict"], x_t, eid_rgcn, ewt_rgcn, state.node_n,
            layers=int(ckpts["R-GCN"]["hp"]["layers"]), num_bases=int(ckpts["R-GCN"]["hp"]["num_bases"]),
        )

        eid_sage, _ = state.build_qmax_snapshot(soft_style=bool(ckpts["GraphSAGE"]["hp"].get("soft_style", True)), half_life=None)
        hf_sage, _ = run_sage_embed(
            ckpts["GraphSAGE"]["state_dict"], x_t, eid_sage, state.node_n,
            layers=int(ckpts["GraphSAGE"]["hp"]["layers"]),
        )

        eid_hgt, _ = state.build_qmax_snapshot(soft_style=bool(ckpts["HGT"]["hp"].get("soft_style", True)), half_life=None)
        hf_hgt, _ = run_hgt_embed(
            ckpts["HGT"]["state_dict"], x_t, eid_hgt, state.node_n,
            layers=int(ckpts["HGT"]["hp"]["layers"]), heads=int(ckpts["HGT"]["hp"]["heads"]),
        )

    hf_map = {"R-GCN": hf_rgcn, "GraphSAGE": hf_sage, "HGT": hf_hgt}

    xgb_booster = xgb.Booster()
    xgb_booster.load_model(str(ART_DIR / "models" / "xgboost_best.json"))
    xgb_raw_meta = json.loads((ART_DIR / "models" / "xgboost_best.json").read_text(encoding="utf-8"))
    xgb_best_iter = int(xgb_raw_meta["learner"].get("attributes", {}).get("best_iteration", 9999))

    fidx = {n: idx for idx, n in enumerate(V2_FEAT_NAMES)}
    name_to_u = {str(nm): idx for idx, nm in enumerate(state.names)}

    def build_pair_vec(u_a: int, u_b: int, div_id: int, is_main: float = 1.0, is_apex: float = 0.0, is_ppv: float = 1.0, is_high_alt: float = 0.0) -> np.ndarray:
        fa, fb = state.fe_qmax[u_a], state.fe_qmax[u_b]
        ga, gb = state.gam_qmax[u_a], state.gam_qmax[u_b]
        style_cos = float((ga * gb).sum() / (np.linalg.norm(ga) * np.linalg.norm(gb) + 1e-8))
        pk = (min(u_a, u_b), max(u_a, u_b))
        prev_h = state.hist_p.get(pk, [])
        rem_n_v = float(len(prev_h))
        rem_m_v = np.zeros(3, dtype=float)
        if prev_h:
            rem_m_v[prev_h[-1]] = 1.0
        e_raw_1 = np.concatenate(
            [
                state.gdiv[div_id],
                [
                    float(state.is_women[div_id]), is_main, is_main, 0.0, 1.0,
                    0.0 if is_main > 0.5 else 0.5, is_apex, is_ppv, is_high_alt,
                    abs(state.hgt[u_a] - state.hgt[u_b]) / 10.0,
                    abs(state.rch[u_a] - state.rch[u_b]) / 10.0,
                    abs(state.ape_index[u_a] - state.ape_index[u_b]) / 10.0,
                    float(state.stance[u_a] != state.stance[u_b]),
                    style_cos, float(rem_n_v > 0), math.log1p(rem_n_v),
                ],
                rem_m_v,
                [
                    fa[fidx["ko_win_rate"]] * fb[fidx["ko_loss_rate"]] + fb[fidx["ko_win_rate"]] * fa[fidx["ko_loss_rate"]],
                    fa[fidx["sub_win_rate"]] * fb[fidx["sub_loss_rate"]] + fb[fidx["sub_win_rate"]] * fa[fidx["sub_loss_rate"]],
                    fa[fidx["td_pm"]] * (1.0 - fb[fidx["td_def"]]) + fb[fidx["td_pm"]] * (1.0 - fa[fidx["td_def"]]),
                    fa[fidx["sig_pm"]] * (1.0 - fb[fidx["str_def"]]) + fb[fidx["sig_pm"]] * (1.0 - fa[fidx["str_def"]]),
                    fa[fidx["dec_win_rate"]] * fb[fidx["dec_win_rate"]],
                    (fa[fidx["ko_win_rate"]] + fa[fidx["sub_win_rate"]]) * (fb[fidx["ko_win_rate"]] + fb[fidx["sub_win_rate"]]),
                    fa[fidx["r1_finish_rate"]] + fb[fidx["r1_finish_rate"]],
                    abs(fa[fidx["elo_norm"]] - fb[fidx["elo_norm"]]),
                    fa[fidx["elo_norm"]] + fb[fidx["elo_norm"]],
                    abs(fa[fidx["pr_dom_log"]] - fb[fidx["pr_dom_log"]]),
                    min(fa[fidx["log_n_fights"]], fb[fidx["log_n_fights"]]),
                    abs(fa[fidx["log_n_fights"]] - fb[fidx["log_n_fights"]]),
                    max(fa[fidx["is_debut"]], fb[fidx["is_debut"]]),
                ],
            ]
        )
        return ((e_raw_1 - state.e_mu) / state.e_sd).astype(np.float32)

    demo_df = pd.read_csv(TAB_DIR / "22_tactical_scout_inference_demo.csv")
    ens_w = meta["ensemble_weights"]
    temps = meta["temperatures"]
    stack_coef = np.asarray(meta["stacker_coef"], dtype=np.float64)
    stack_int = np.asarray(meta["stacker_intercept"], dtype=np.float64)
    stack_mu = np.asarray(meta["stacker_scaler_mean"], dtype=np.float64)
    stack_sd = np.asarray(meta["stacker_scaler_scale"], dtype=np.float64)
    ctx_idx = [PAIR_NAMES_V2.index(c) for c in ["is_main_event", "min_log_exp", "has_debut_pair"]]

    max_diff_ens = 0.0
    max_diff_stk = 0.0
    max_sym = 0.0
    for _, row in demo_df.iterrows():
        nm_a, nm_b = [s.strip() for s in str(row["matchup"]).split(" vs ")]
        u_a, u_b = name_to_u[nm_a], name_to_u[nm_b]
        div_id = state.didx[str(row["division"])]
        e_vec = build_pair_vec(u_a, u_b, div_id, is_main=1.0, is_apex=0.0, is_ppv=1.0)
        e_t = torch.as_tensor(e_vec[None, :], dtype=torch.float32)

        p_mods = {}
        with torch.no_grad():
            for m_nm in ["R-GCN", "GraphSAGE", "HGT"]:
                hf = hf_map[m_nm]
                lg_ab = run_head_score(ckpts[m_nm]["state_dict"], hf[u_a : u_a + 1], hf[u_b : u_b + 1], x_t[u_a : u_a + 1], x_t[u_b : u_b + 1], e_t)
                lg_ba = run_head_score(ckpts[m_nm]["state_dict"], hf[u_b : u_b + 1], hf[u_a : u_a + 1], x_t[u_b : u_b + 1], x_t[u_a : u_a + 1], e_t)
                p_ab = F.softmax(lg_ab, dim=1).numpy()[0]
                p_ba = F.softmax(lg_ba, dim=1).numpy()[0]
                max_sym = max(max_sym, float(np.max(np.abs(p_ab - p_ba))))
                p_mods[m_nm] = apply_temperature(p_ab, temps[m_nm])

        xa, xb = state.xq_qmax[u_a], state.xq_qmax[u_b]
        x_xgb = np.hstack([xa + xb, np.abs(xa - xb), xa * xb, e_vec])[None, :].astype(np.float32)
        p_xgb = xgb_booster.predict(xgb.DMatrix(x_xgb), iteration_range=(0, xgb_best_iter + 1))[0]
        p_mods["XGBoost"] = apply_temperature(p_xgb, temps["XGBoost"])

        p_ens = sum(float(ens_w[m]) * p_mods[m] for m in ["R-GCN", "GraphSAGE", "HGT"])
        log_feats = np.concatenate([np.log(np.clip(p_mods[m], 1e-4, 1.0)) for m in ["R-GCN", "GraphSAGE", "HGT", "XGBoost"]] + [e_vec[ctx_idx]])
        z_st = (log_feats - stack_mu) / stack_sd
        st_logits = stack_coef @ z_st + stack_int
        st_logits = st_logits - st_logits.max()
        p_st_raw = np.exp(st_logits) / np.exp(st_logits).sum()
        p_stk = apply_temperature(p_st_raw, temps["Hybrid Meta-Stacker"])

        ref_ens = np.array([row["p_KO_GraphEns"], row["p_SUB_GraphEns"], row["p_DEC_GraphEns"]])
        ref_stk = np.array([row["p_KO_Stacker"], row["p_SUB_Stacker"], row["p_DEC_Stacker"]])
        d_ens = float(np.max(np.abs(p_ens - ref_ens)))
        d_stk = float(np.max(np.abs(p_stk - ref_stk)))
        max_diff_ens = max(max_diff_ens, d_ens)
        max_diff_stk = max(max_diff_stk, d_stk)
        logger.info("Parity check %-36s | Ens diff=%.6f | Stacker diff=%.6f", row["matchup"], d_ens, d_stk)

    logger.info("PARITY SUMMARY | max_diff_ens=%.6f | max_diff_stk=%.6f | max_sym_err=%.2e", max_diff_ens, max_diff_stk, max_sym)
    if max_diff_ens > 1e-3 or max_diff_stk > 1e-3 or max_sym > 1e-7:
        raise RuntimeError(f"Parity check failed: ens={max_diff_ens}, stk={max_diff_stk}, sym={max_sym}")

    nodes_df = pd.read_csv(PROC_DIR / "graph_nodes.csv").set_index("fighter_id")
    edges_df = pd.read_csv(PROC_DIR / "graph_edges.csv")

    id_to_u = {str(fid_v): i for i, fid_v in enumerate(state.fid)}
    compact_edges = []
    for _, er in edges_df.iterrows():
        wu = id_to_u.get(str(er["winner_id"]))
        lu = id_to_u.get(str(er["loser_id"]))
        if wu is None or lu is None:
            continue
        compact_edges.append(
            [
                wu,
                lu,
                0 if er["outcome"] == "KO/TKO" else (1 if er["outcome"] == "SUB" else 2),
                str(er["date"])[:10],
                str(er["division"]),
            ]
        )

    style_names = list(meta["style_names"])
    fighters_list = []
    for u in range(len(state.fid)):
        fid_s = str(state.fid[u])
        nd = nodes_df.loc[fid_s] if fid_s in nodes_df.index else None
        fe_u = state.fe_qmax[u]
        gam_u = state.gam_qmax[u]
        fighters_list.append(
            {
                "u": u,
                "id": fid_s,
                "name": str(state.names[u]),
                "div": state.divs[int(state.dmode[u])],
                "div_id": int(state.dmode[u]),
                "stance": STANCES[int(state.stance[u])],
                "stance_id": int(state.stance[u]),
                "style_id": int(np.argmax(gam_u)),
                "style": style_names[int(np.argmax(gam_u))],
                "n_fights": int(nd["n_fights"]) if nd is not None else 0,
                "win_rate": round(float(nd["win_rate"]), 4) if nd is not None else 0.0,
                "pr_dom": round(float(nd["pagerank_dominance"]), 6) if nd is not None else 0.0,
                "pr_vuln": round(float(nd["pagerank_vulnerability"]), 6) if nd is not None else 0.0,
                "hgt": round(float(state.hgt[u]), 4),
                "rch": round(float(state.rch[u]), 4),
                "wgt": round(float(state.wgt[u]), 4),
                "ape": round(float(state.ape_index[u]), 4),
                "gam": [round(float(x), 5) for x in gam_u],
                "stats": {
                    "sig_pm": round(float(fe_u[fidx["sig_pm"]]), 5),
                    "sig_acc": round(float(fe_u[fidx["sig_acc"]]), 5),
                    "td_pm": round(float(fe_u[fidx["td_pm"]]), 5),
                    "td_def": round(float(fe_u[fidx["td_def"]]), 5),
                    "str_def": round(float(fe_u[fidx["str_def"]]), 5),
                    "sub_pm": round(float(fe_u[fidx["sub_pm"]]), 5),
                    "kd_pm": round(float(fe_u[fidx["kd_pm"]]), 5),
                    "ctrl_share": round(float(fe_u[fidx["ctrl_share"]]), 5),
                    "ko_win_rate": round(float(fe_u[fidx["ko_win_rate"]]), 5),
                    "sub_win_rate": round(float(fe_u[fidx["sub_win_rate"]]), 5),
                    "dec_win_rate": round(float(fe_u[fidx["dec_win_rate"]]), 5),
                    "ko_loss_rate": round(float(fe_u[fidx["ko_loss_rate"]]), 5),
                    "sub_loss_rate": round(float(fe_u[fidx["sub_loss_rate"]]), 5),
                    "avg_min": round(float(fe_u[fidx["avg_min"]]), 5),
                    "r1_finish_rate": round(float(fe_u[fidx["r1_finish_rate"]]), 5),
                    "elo_norm": round(float(fe_u[fidx["elo_norm"]]), 5),
                    "pr_dom_log": round(float(fe_u[fidx["pr_dom_log"]]), 5),
                    "log_n_fights": round(float(fe_u[fidx["log_n_fights"]]), 5),
                    "is_debut": round(float(fe_u[fidx["is_debut"]]), 1),
                },
            }
        )

    rematch_compact = {f"{k[0]}:{k[1]}": v for k, v in state.hist_p.items()}
    fighters_payload = {
        "divisions": state.divs,
        "stances": STANCES,
        "styles": style_names,
        "fighters": fighters_list,
        "edges": compact_edges,
        "rematches": rematch_compact,
    }
    (WEB_DATA_DIR / "fighters_catalog.json").write_text(json.dumps(fighters_payload, separators=(",", ":"), allow_nan=False), encoding="utf-8")

    pub_data_dir = ROOT / "web" / "public" / "data"
    pub_data_dir.mkdir(parents=True, exist_ok=True)
    roster_rows = [
        [
            f["u"], f["id"], f["name"], f["div_id"], f["stance_id"], f["style_id"],
            f["n_fights"], f["win_rate"], f["pr_dom"], f["pr_vuln"],
        ]
        for f in sorted(fighters_list, key=lambda x: x["pr_dom"], reverse=True)
    ]
    roster_min_payload = {
        "divisions": state.divs,
        "stances": STANCES,
        "styles": style_names,
        "rows": roster_rows,
    }
    (pub_data_dir / "roster_min.json").write_text(json.dumps(roster_min_payload, separators=(",", ":"), allow_nan=False), encoding="utf-8")

    inf_payload = {
        "e_mu": [float(v) for v in state.e_mu],
        "e_sd": [float(v) for v in state.e_sd],
        "gdiv": [[float(x) for x in row] for row in state.gdiv],
        "is_women": [float(x) for x in state.is_women],
        "xq_qmax": np.round(state.xq_qmax.astype(np.float64), 6).tolist(),
        "gnn": {
            m_nm: {
                "hf": np.round(hf_map[m_nm].numpy().astype(np.float64), 4).tolist(),
                "head": extract_head_weights(ckpts[m_nm]["state_dict"]),
                "temperature": float(temps[m_nm]),
                "multipliers": [float(v) for v in meta["class_multipliers"][m_nm]],
            }
            for m_nm in ["R-GCN", "GraphSAGE", "HGT"]
        },
        "xgb": {
            **compact_xgb_trees(ART_DIR / "models" / "xgboost_best.json"),
            "temperature": float(temps["XGBoost"]),
            "multipliers": [float(v) for v in meta["class_multipliers"]["XGBoost"]],
        },
        "ensemble": {
            "weights": {k: round(float(v), 6) for k, v in ens_w.items()},
            "temperature": float(temps["Graph Ensemble"]),
            "multipliers": [float(v) for v in meta["class_multipliers"]["Graph Ensemble"]],
        },
        "stacker": {
            "coef": [[round(float(x), 6) for x in row] for row in meta["stacker_coef"]],
            "intercept": [round(float(x), 6) for x in meta["stacker_intercept"]],
            "scaler_mean": [round(float(x), 6) for x in meta["stacker_scaler_mean"]],
            "scaler_scale": [round(float(x), 6) for x in meta["stacker_scaler_scale"]],
            "ctx_indices": ctx_idx,
            "temperature": float(temps["Hybrid Meta-Stacker"]),
            "multipliers": [float(v) for v in meta["class_multipliers"]["Hybrid Meta-Stacker"]],
        },
        "parity_verified": {
            "max_diff_ens": round(max_diff_ens, 6),
            "max_diff_stacker": round(max_diff_stk, 6),
            "max_symmetry_err": max_sym,
        },
    }
    (WEB_DATA_DIR / "model_inference_bundle.json").write_text(json.dumps(inf_payload, separators=(",", ":")), encoding="utf-8")

    def _csv_records(fname: str) -> List[Dict[str, Any]]:
        df = pd.read_csv(TAB_DIR / fname)
        return json.loads(df.to_json(orient="records"))

    analytics_payload = {
        "main_results": _csv_records("08_main_results_test.csv"),
        "paired_bootstrap": _csv_records("09_paired_bootstrap.csv"),
        "calibration": _csv_records("08b_calibration_before_after.csv"),
        "diversity": _csv_records("08c_model_diversity_matrix.csv"),
        "ablation": _csv_records("11_ablation.csv"),
        "cold_start": _csv_records("12_error_vs_experience.csv"),
        "style_clash": _csv_records("13_style_clash.csv"),
        "network_stats": _csv_records("14_network_statistics.csv"),
        "top_pagerank": _csv_records("15_top_pagerank.csv"),
        "hgt_attention": _csv_records("15b_hgt_attention_by_relation.csv"),
        "yearly": _csv_records("17_results_by_year.csv"),
        "static_vs_wf": _csv_records("17b_static_vs_walkforward.csv"),
        "subgroups": _csv_records("18_subgroups.csv"),
        "integrity_controls": _csv_records("19_rewiring_and_shuffled_labels.csv"),
        "perturbations": _csv_records("20_inference_perturbations.csv"),
        "scout_demo": _csv_records("22_tactical_scout_inference_demo.csv"),
        "rag_benchmark": _csv_records("23_rag_embedding_benchmark.csv"),
        "rag_guardrails": _csv_records("25_rag_guardrail_and_qa_audit.csv"),
    }
    (WEB_DATA_DIR / "analytics_bundle.json").write_text(json.dumps(analytics_payload, separators=(",", ":"), allow_nan=False), encoding="utf-8")

    enriched = json.loads((ART_DIR / "rag_index" / "chunks_enriched.json").read_text(encoding="utf-8"))
    smalltalk = json.loads((ART_DIR / "rag_knowledge_base" / "smalltalk.json").read_text(encoding="utf-8"))
    rag_cfg = json.loads((ART_DIR / "rag_knowledge_base" / "rag_config.json").read_text(encoding="utf-8"))
    rag_sum = json.loads((ART_DIR / "rag_index" / "rag_benchmark_summary.json").read_text(encoding="utf-8"))
    rag_payload = {
        "docs": enriched["docs"],
        "fighters": enriched["fighters"],
        "smalltalk": smalltalk,
        "config": rag_cfg,
        "benchmark_summary": rag_sum,
    }
    (WEB_DATA_DIR / "rag_web_bundle.json").write_text(json.dumps(rag_payload, separators=(",", ":")), encoding="utf-8")

    for fn in ["fighters_catalog.json", "model_inference_bundle.json", "analytics_bundle.json", "rag_web_bundle.json"]:
        sz = (WEB_DATA_DIR / fn).stat().st_size / (1024.0 * 1024.0)
        logger.info("Exported %-30s %.2f MB", fn, sz)


if __name__ == "__main__":
    main()
