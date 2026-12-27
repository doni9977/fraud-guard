"""Metrics, threshold tuning and bootstrap confidence intervals (RQ1)."""
from __future__ import annotations

import numpy as np
from sklearn.metrics import confusion_matrix, f1_score, precision_score, recall_score, roc_auc_score

SEED = 42


def metrics(y_true, p, threshold: float = 0.5) -> dict:
    y_true = np.asarray(y_true)
    y_pred = (np.asarray(p) >= threshold).astype(int)
    tn, fp, fn, tp = confusion_matrix(y_true, y_pred, labels=[0, 1]).ravel()
    out = {
        "precision": precision_score(y_true, y_pred, zero_division=0),
        "recall": recall_score(y_true, y_pred, zero_division=0),
        "f1_macro": f1_score(y_true, y_pred, average="macro", zero_division=0),
        "f1_fraud": f1_score(y_true, y_pred, zero_division=0),
        "fpr": fp / (fp + tn) if (fp + tn) else 0.0,
        "confusion_matrix": {"tn": int(tn), "fp": int(fp), "fn": int(fn), "tp": int(tp)},
    }
    if len(np.unique(y_true)) == 2 and len(np.unique(p)) > 1:
        out["roc_auc"] = roc_auc_score(y_true, p)
    return {k: (round(float(v), 4) if isinstance(v, (float, np.floating)) else v) for k, v in out.items()}


DEFAULT_THRESHOLDS = (0.30, 0.70)  # FR-2


def tune_thresholds(y_val, p_val, max_fpr: float = 0.05, suspicious_recall: float = 0.95,
                    min_band: float = 0.10) -> tuple[float, float]:
    """Thresholds fixed on the validation split. Returns (suspicious, fraudulent).

    Fraudulent: the best macro F1 among thresholds with FPR <= max_fpr.
    Suspicious: at least ``min_band`` lower, reaches ``suspicious_recall`` and keeps FPR <= max_fpr;
    if no threshold does, ``fraudulent - min_band`` (not below 0.05), so the band is never empty.
    The validation split has few fraud messages, so many thresholds give exactly the same result. Such ties
    are resolved by the distance to the defaults of FR-2 (0.30 / 0.70), not by the order of the grid.
    """
    y_val, p_val = np.asarray(y_val), np.asarray(p_val)
    default_s, default_f = DEFAULT_THRESHOLDS
    scored = [(float(t), metrics(y_val, p_val, t)) for t in np.round(np.arange(0.05, 0.96, 0.01), 2)]
    allowed = [(t, m) for t, m in scored if m["fpr"] <= max_fpr]
    fraud = min(allowed, key=lambda x: (-x[1]["f1_macro"], abs(x[0] - default_f)))[0] if allowed else default_f
    upper = round(fraud - min_band, 2)
    band = [t for t, m in allowed if t <= upper and m["recall"] >= suspicious_recall]
    susp = min(band, key=lambda t: abs(t - default_s)) if band else max(0.05, upper)
    return min(susp, fraud), fraud


def bootstrap_f1_diff(y_true, p_a, t_a, p_b, t_b, n: int = 1000, seed: int = SEED) -> dict:
    """Paired bootstrap of macro F1(model A) - macro F1(model B) on the same test split."""
    rng = np.random.default_rng(seed)
    y_true = np.asarray(y_true)
    pa, pb = (np.asarray(p_a) >= t_a).astype(int), (np.asarray(p_b) >= t_b).astype(int)
    diffs = []
    for _ in range(n):
        i = rng.integers(0, len(y_true), len(y_true))
        diffs.append(f1_score(y_true[i], pa[i], average="macro", zero_division=0)
                     - f1_score(y_true[i], pb[i], average="macro", zero_division=0))
    lo, hi = np.percentile(diffs, [2.5, 97.5])
    return {"mean": round(float(np.mean(diffs)), 4), "ci95": [round(float(lo), 4), round(float(hi), 4)],
            "better": bool(lo > 0)}


def bootstrap_metric_ci(y_true, p, t, n: int = 1000, seed: int = SEED) -> dict:
    rng = np.random.default_rng(seed)
    y_true, pred = np.asarray(y_true), (np.asarray(p) >= t).astype(int)
    vals = [f1_score(y_true[i], pred[i], average="macro", zero_division=0)
            for i in (rng.integers(0, len(y_true), len(y_true)) for _ in range(n))]
    lo, hi = np.percentile(vals, [2.5, 97.5])
    return {"f1_macro_ci95": [round(float(lo), 4), round(float(hi), 4)]}
