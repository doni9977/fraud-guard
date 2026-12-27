import numpy as np

from fraudguard_ml.evaluate import bootstrap_f1_diff, metrics, tune_thresholds


def test_metrics_and_fpr():
    m = metrics([0, 0, 1, 1], [0.1, 0.8, 0.9, 0.2], 0.5)
    assert m["confusion_matrix"] == {"tn": 1, "fp": 1, "fn": 1, "tp": 1}
    assert m["fpr"] == 0.5


def test_thresholds_are_ordered_and_respect_fpr():
    rng = np.random.default_rng(0)
    y = np.array([0] * 200 + [1] * 50)
    p = np.concatenate([rng.uniform(0, 0.6, 200), rng.uniform(0.4, 1, 50)])
    t_s, t_f = tune_thresholds(y, p)
    assert t_s <= t_f - 0.10 + 1e-9  # non-empty Suspicious band
    assert metrics(y, p, t_f)["fpr"] <= 0.05


def test_bootstrap_detects_a_clearly_better_model():
    y = np.array([0, 1] * 100)
    good, bad = y.astype(float), np.zeros(len(y))
    res = bootstrap_f1_diff(y, good, 0.5, bad, 0.5, n=200)
    assert res["better"] and res["ci95"][0] > 0


def test_threshold_ties_go_to_the_documented_defaults():
    # Perfect separation between 0.1 and 0.9: every threshold in between has the same F1.
    y, p = np.array([0] * 50 + [1] * 50), np.array([0.1] * 50 + [0.9] * 50)
    assert tune_thresholds(y, p) == (0.30, 0.70)
