import csv

from fraudguard_ml.train import append_history


def test_history_keeps_every_run(tmp_path):
    report = {"model_version": "v1", "selected_model": "m", "rq2_external": None, "rq1_hypothesis_met": False,
              "data": {"split": {"train": 10}, "spam_policy": "exclude"},
              "models": {"m": {"thresholds": {"suspicious": 0.3, "fraudulent": 0.7}, "cv_f1_macro_mean": 0.9,
                               "test": {"f1_macro": 0.8, "recall": 0.7, "fpr": 0.01}}}}
    path = tmp_path / "history.csv"
    append_history(path, report)
    append_history(path, {**report, "model_version": "v2"})
    with open(path, newline="", encoding="utf-8") as f:
        assert [r["model_version"] for r in csv.DictReader(f)] == ["v1", "v2"]
