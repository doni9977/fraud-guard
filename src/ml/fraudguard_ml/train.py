"""Train and evaluate the baselines and candidate models (docs/verification-plan.md, 2.6).

Procedure: load -> label policy -> deduplicate -> split 70/15/15 (seed 42) -> 5-fold CV on train ->
select the model and thresholds on the validation split -> evaluate once on the test split ->
external recall on D3 (RQ2) -> save the model artifact and a metrics report.

Example:
    python -m fraudguard_ml.train --d1 data/raw/Dataset_5971.csv --d2 data/raw/SMSSpamCollection \
        --d3 data/raw/smishtank.csv --out artifacts
"""
from __future__ import annotations

import argparse
import csv
import datetime as dt
import json
import time
from pathlib import Path

import joblib
import numpy as np
import sklearn
import pandas as pd
from sklearn.base import clone
from sklearn.model_selection import StratifiedKFold, cross_val_score

from . import data as D
from .evaluate import bootstrap_f1_diff, bootstrap_metric_ci, metrics, tune_thresholds
from .model import BASELINES, EXPLAINABLE, FraudModel, build_candidates


def prepare(args) -> tuple[pd.DataFrame, dict]:
    frames, manifest = [], {"files": {}}
    if args.d1:
        frames.append(D.load_d1(Path(args.d1)))
        manifest["files"]["D1"] = {"path": Path(args.d1).name, "sha256": D.sha256(Path(args.d1))}
    if args.d2:
        frames.append(D.load_d2(Path(args.d2)))
        manifest["files"]["D2"] = {"path": Path(args.d2).name, "sha256": D.sha256(Path(args.d2))}
    if not frames:
        raise SystemExit("at least one of --d1/--d2 is required")
    raw = pd.concat(frames, ignore_index=True)
    manifest["raw_counts"] = raw.groupby(["source", "source_label"]).size().rename("n").reset_index().to_dict("records")
    relabels = pd.read_csv(args.relabels) if args.relabels else None
    labelled = D.apply_label_policy(raw, spam_policy="exclude", relabels=relabels)
    manifest["spam_policy"] = "manual relabels" if relabels is not None else "exclude (not yet relabelled)"
    clean = D.deduplicate(labelled)
    manifest["after_labelling"] = int(len(labelled))
    manifest["after_dedup"] = int(len(clean))
    manifest["class_balance"] = {str(k): int(v) for k, v in clean["label"].value_counts().items()}
    return clean, manifest


def run(args) -> dict:
    df, manifest = prepare(args)
    train, val, test = D.split(df)
    manifest["split"] = {"train": len(train), "validation": len(val), "test": len(test), "seed": D.SEED}

    results, fitted = {}, {}
    cv = StratifiedKFold(n_splits=5, shuffle=True, random_state=D.SEED)
    for name, est in build_candidates().items():
        if args.only and name not in args.only.split(",") and name not in BASELINES:
            continue
        cv_scores = cross_val_score(clone(est), train["text"].tolist(), train["label"], cv=cv, scoring="f1_macro", n_jobs=5)
        model = clone(est).fit(train["text"].tolist(), train["label"])
        p_val = model.predict_proba(val["text"].tolist())[:, 1]
        t_susp, t_fraud = (0.5, 0.5) if name == "keyword_rules" else tune_thresholds(val["label"], p_val)
        results[name] = {"cv_f1_macro_mean": round(float(cv_scores.mean()), 4),
                         "cv_f1_macro_std": round(float(cv_scores.std()), 4),
                         "validation": metrics(val["label"], p_val, t_fraud),
                         "thresholds": {"suspicious": t_susp, "fraudulent": t_fraud}}
        fitted[name] = model

    candidates = [n for n in results if n in EXPLAINABLE]
    if not candidates:
        raise SystemExit(f"--only must include at least one deployable model: {', '.join(EXPLAINABLE)}")
    best = max(candidates, key=lambda n: (results[n]["validation"]["f1_macro"], results[n]["cv_f1_macro_mean"]))

    # Test split: used once, after model and thresholds are fixed.
    y_test, texts = test["label"].to_numpy(), test["text"].tolist()
    p_test = {n: fitted[n].predict_proba(texts)[:, 1] for n in results}
    for n in results:
        results[n]["test"] = metrics(y_test, p_test[n], results[n]["thresholds"]["fraudulent"])
        results[n]["test_flagged"] = metrics(y_test, p_test[n], results[n]["thresholds"]["suspicious"])  # not Safe
    tb = results[best]["thresholds"]["fraudulent"]
    results[best]["test"].update(bootstrap_metric_ci(y_test, p_test[best], tb))
    comparison = {b: bootstrap_f1_diff(y_test, p_test[best], tb, p_test[b], results[b]["thresholds"]["fraudulent"])
                  for b in BASELINES if b in results}

    external = None
    if args.d3:
        d3 = D.load_d3(Path(args.d3))
        manifest["files"]["D3"] = {"path": Path(args.d3).name, "sha256": D.sha256(Path(args.d3))}
        p3 = fitted[best].predict_proba(d3["text"].tolist())[:, 1]
        ts = results[best]["thresholds"]["suspicious"]
        external = {"n": int(len(d3)), "recall_d3": round(float((p3 >= tb).mean()), 4),
                    "recall_test": results[best]["test"]["recall"],
                    # share of external fraud shown as Suspicious or Fraudulent, i.e. not called Safe
                    "flagged_d3": round(float((p3 >= ts).mean()), 4)}
        external["drop_pp"] = round(100 * (external["recall_test"] - external["recall_d3"]), 1)

    sample = texts[: min(200, len(texts))]
    start = time.perf_counter()
    fitted[best].predict_proba(sample)
    latency_ms = 1000 * (time.perf_counter() - start) / max(1, len(sample))

    # With the time: the backend stores thresholds per version, so two runs on one day need two versions.
    version = f"{best}-{dt.datetime.now():%Y%m%d-%H%M%S}"
    fm = FraudModel(best, fitted[best], results[best]["thresholds"]["suspicious"], tb, version,
                    {"test": results[best]["test"]})
    out = Path(args.out)
    out.mkdir(parents=True, exist_ok=True)
    joblib.dump(fm, out / "model.joblib")
    report = {"model_version": version, "scikit_learn": sklearn.__version__, "selected_model": best, "data": manifest, "models": results,
              "rq1_comparison_with_baselines": comparison, "rq2_external": external,
              "selection": "best validation macro F1 among explainable models (FR-3)",
              "inference_ms_per_message_cpu": round(latency_ms, 3),
              "rq1_hypothesis_met": bool(results[best]["test"]["f1_macro"] >= 0.85 and results[best]["test"]["fpr"] <= 0.05
                                         and all(c["better"] for c in comparison.values()))}
    (out / "metrics.json").write_text(json.dumps(report, indent=2, ensure_ascii=False), encoding="utf-8")
    append_history(out / "history.csv", report)
    return report


def append_history(path: Path, report: dict) -> None:
    """Add one line per training run, so that earlier results stay visible after the model is replaced."""
    best = report["models"][report["selected_model"]]
    ext = report["rq2_external"] or {}
    row = {"model_version": report["model_version"], "selected_model": report["selected_model"],
           "train_size": report["data"]["split"]["train"], "spam_policy": report["data"]["spam_policy"],
           "threshold_suspicious": best["thresholds"]["suspicious"], "threshold_fraudulent": best["thresholds"]["fraudulent"],
           "cv_f1_macro": best["cv_f1_macro_mean"], "test_f1_macro": best["test"]["f1_macro"],
           "test_recall": best["test"]["recall"], "test_fpr": best["test"]["fpr"], "d3_recall": ext.get("recall_d3", ""),
           "rq1_hypothesis_met": report["rq1_hypothesis_met"]}
    new = not path.exists()
    with open(path, "a", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=list(row))
        if new:
            w.writeheader()
        w.writerow(row)


def main(argv=None) -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--d1"), ap.add_argument("--d2"), ap.add_argument("--d3")
    ap.add_argument("--relabels", help="CSV with text_sha256,label for relabelled source spam")
    ap.add_argument("--only", help="comma-separated candidate names to train in addition to the baselines")
    ap.add_argument("--out", default="artifacts")
    report = run(ap.parse_args(argv))
    best = report["selected_model"]
    print(json.dumps({"model_version": report["model_version"], "test": report["models"][best]["test"],
                      "vs_baselines": report["rq1_comparison_with_baselines"], "rq2": report["rq2_external"]}, indent=2))


if __name__ == "__main__":
    np.seterr(all="ignore")
    main()
