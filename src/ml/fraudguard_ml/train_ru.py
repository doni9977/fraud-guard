"""Train and evaluate the Russian model (FR-09).

Data: D4 (Telegram spam and chat) + D5 (Tatoeba sentences, "not fraud") + hand-written service messages (training only).
D4 is deduplicated and split 70/15/15 with seed 42. The model is selected on validation; the test split, unseen D5
sentences and the check set are scored once afterwards, for the model, the rules and the combined score.

    python -m fraudguard_ml.train_ru --d4 data/raw/telegram-spam.parquet --d5 data/raw/rus_sentences.tsv.bz2 \
        --d6 data/raw/kaz_sentences.tsv.bz2 --out artifacts

Reading D4 needs pyarrow (requirements-train.txt).
"""
from __future__ import annotations

import argparse
import datetime as dt
import json
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
import sklearn

from . import data as D
from .evaluate import bootstrap_f1_diff, bootstrap_metric_ci, metrics
from .indicators import detect_indicators
from .language import RULES_THRESHOLDS, RULES_VERSION, detect_language, rules_score
from .model import BASELINES, EXPLAINABLE, FraudModel, build_candidates
from .russian import normalize_ru, promises_income, service_messages

EVERYDAY_TRAIN, EVERYDAY_TEST, SERVICE_TRAIN = 15_000, 20_000, 3_000
CHECK = Path(__file__).resolve().parents[1] / "data" / "check_ru_kk.csv"
LOW, HIGH = RULES_THRESHOLDS["suspicious"], RULES_THRESHOLDS["fraudulent"]


def load_sentences(path: Path) -> pd.Series:
    df = pd.read_csv(path, sep="\t", header=None, names=["id", "lang", "text"], quoting=3)
    return df["text"].dropna().astype(str).drop_duplicates().reset_index(drop=True)


def rules(texts) -> np.ndarray:
    return np.array([rules_score(detect_indicators(t)) for t in texts])


def flagged(p) -> dict:
    return {"n": len(p), "suspicious_or_fraudulent": round(float((p >= LOW).mean()), 5),
            "fraudulent": round(float((p >= HIGH).mean()), 5)}


def check_report(model) -> dict:
    """Results on the hand-written check set. "dev" was used to write the rules, "check" was not."""
    df = pd.read_csv(CHECK)
    p = rules(df["text"])
    ru = df["text"].map(detect_language).eq("ru").to_numpy()
    p[ru] = np.maximum(p[ru], model.predict_proba(df["text"][ru].tolist())[:, 1])
    out = {}
    for (part, lang), i in df.groupby(["part", "lang"]).groups.items():
        y, q = df["label"][i].to_numpy(), p[i]
        out[f"{part}_{lang}"] = {
            "fraud": int(y.sum()), "fraud_flagged": int(((q >= LOW) & (y == 1)).sum()),
            "fraud_called_fraudulent": int(((q >= HIGH) & (y == 1)).sum()),
            "ordinary": int((y == 0).sum()), "ordinary_flagged": int(((q >= LOW) & (y == 0)).sum()),
            "ordinary_called_fraudulent": int(((q >= HIGH) & (y == 0)).sum()),
            "errors": [t for t, a, b in zip(df["text"][i], y, q) if (b >= LOW) != bool(a)]}
    return out


def run(args) -> dict:
    d4 = pd.read_parquet(args.d4)[["text", "label"]].assign(source="D4")
    raw = d4["label"].value_counts()
    d4 = D.deduplicate(d4)
    keep = d4["label"].eq(0) | d4["text"].map(promises_income)
    excluded, d4 = int((~keep).sum()), d4[keep]
    train, val, test = D.split(d4)
    d5 = load_sentences(Path(args.d5)).sample(EVERYDAY_TRAIN + EVERYDAY_TEST, random_state=D.SEED).tolist()
    everyday_train, everyday_test = d5[:EVERYDAY_TRAIN], d5[EVERYDAY_TRAIN:]
    extra = everyday_train + service_messages(SERVICE_TRAIN)
    texts, labels = train["text"].tolist() + extra, train["label"].tolist() + [0] * len(extra)

    fitted, results = {}, {}
    for name, est in build_candidates(normalize_ru).items():
        if name in BASELINES or name in EXPLAINABLE:
            fitted[name] = est.fit(texts, labels)
            results[name] = {"validation": metrics(val["label"], est.predict_proba(val["text"].tolist())[:, 1], HIGH)}
    best = max(EXPLAINABLE, key=lambda n: results[n]["validation"]["f1_macro"])

    y, t = test["label"].to_numpy(), test["text"].tolist()
    p = {n: m.predict_proba(t)[:, 1] for n, m in fitted.items()}
    by_rules, everyday = rules(t), rules(everyday_test)
    p["combined"] = np.maximum(p[best], by_rules)
    p["rules_only"] = by_rules
    for n, q in p.items():
        results.setdefault(n, {}).update(test=metrics(y, q, HIGH), test_flagged=metrics(y, q, LOW))
    results["combined"]["test"].update(bootstrap_metric_ci(y, p["combined"], HIGH))
    everyday_model = fitted[best].predict_proba(everyday_test)[:, 1]

    version = f"ru-{best}-{dt.datetime.now():%Y%m%d-%H%M%S}+{RULES_VERSION}"
    report = {
        "model_version": version, "scikit_learn": sklearn.__version__, "selected_model": best,
        "thresholds": RULES_THRESHOLDS,
        "data": {"files": {k: {"path": Path(f).name, "sha256": D.sha256(Path(f))}
                           for k, f in (("D4", args.d4), ("D5", args.d5), ("D6", args.d6)) if f},
                 "d4_raw": {"ham": int(raw[0]), "spam": int(raw[1])}, "after_dedup_and_policy": int(len(d4)),
                 "spam_without_income_promise_excluded": excluded,
                 "class_balance": {str(k): int(v) for k, v in d4["label"].value_counts().items()},
                 "split": {"train": len(train), "validation": len(val), "test": len(test), "seed": D.SEED},
                 "added_to_train": {"d5_sentences": EVERYDAY_TRAIN, "service_templates": SERVICE_TRAIN}},
        "models": results,
        "combined_vs_baselines": {b: bootstrap_f1_diff(y, p["combined"], HIGH, p[b], HIGH) for b in (*BASELINES, "rules_only")},
        "false_alarms_on_unseen_sentences": {
            "d5_russian": {"model": flagged(everyday_model), "combined": flagged(np.maximum(everyday_model, everyday))}},
        "check_set": check_report(fitted[best]),
        "note": "The test split holds one kind of fraud (promises of income in Telegram). Quality on fake relatives, banks and "
                "deliveries is seen only in the small hand-written check set, which is not a sample of real messages."}
    if args.d6:
        report["false_alarms_on_unseen_sentences"]["d6_kazakh_rules"] = flagged(rules(load_sentences(Path(args.d6))))

    out = Path(args.out)
    out.mkdir(parents=True, exist_ok=True)
    joblib.dump(FraudModel(f"{best}+rules", fitted[best], LOW, HIGH, version, {"test": results["combined"]["test"]}),
                out / "model_ru.joblib", compress=3)
    (out / "metrics_ru.json").write_text(json.dumps(report, indent=2, ensure_ascii=False), encoding="utf-8")
    return report


def main(argv=None) -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--d4", required=True), ap.add_argument("--d5", required=True), ap.add_argument("--d6")
    ap.add_argument("--out", default="artifacts")
    print(json.dumps(run(ap.parse_args(argv)), indent=2, ensure_ascii=False))


if __name__ == "__main__":
    main()
