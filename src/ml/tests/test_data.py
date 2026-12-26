import pandas as pd

from fraudguard_ml import data as D


def test_spam_is_excluded_until_relabelled():
    raw = pd.DataFrame({"text": ["a", "b", "c"], "source_label": ["ham", "spam", "smishing"], "source": "D1"})
    out = D.apply_label_policy(raw)
    assert list(out["label"]) == [0, 1] and "spam" not in set(out["source_label"])


def test_manual_relabels_are_applied():
    import hashlib
    raw = pd.DataFrame({"text": ["win a prize, call now"], "source_label": ["spam"], "source": "D2"})
    rel = pd.DataFrame({"text_sha256": [hashlib.sha256(b"win a prize, call now").hexdigest()], "label": [1]})
    assert list(D.apply_label_policy(raw, relabels=rel)["label"]) == [1]


def test_dedup_removes_exact_near_and_conflicting_duplicates():
    base = "Your account has been suspended, please verify your details at our website today"
    df = pd.DataFrame({
        "text": [base, base.upper(), base + "!", "Lunch at noon?", "Same text", "same text"],
        "label": [1, 1, 1, 0, 0, 1],
    })
    out = D.deduplicate(df)
    assert sum(out["text"].str.lower().str.startswith("your account")) == 1  # exact + near duplicates
    assert not out["text"].str.lower().eq("same text").any()                # conflicting labels dropped


def test_split_is_stratified_and_reproducible():
    df = pd.DataFrame({"text": [f"m{i}" for i in range(200)], "label": [i % 4 == 0 for i in range(200)]}).astype({"label": int})
    a = D.split(df)
    b = D.split(df)
    assert [len(x) for x in a] == [140, 30, 30]
    assert all(x.equals(y) for x, y in zip(a, b))
    assert abs(a[2]["label"].mean() - df["label"].mean()) < 0.05


def test_load_d3_accepts_csv_and_xlsx(tmp_path):
    import pandas as pd
    from fraudguard_ml.data import load_d3
    df = pd.DataFrame({"Fulltext": ["Text Message\nThu, 19:10\nYour parcel is held", "Today 9:00"],
                       "MainText": ["Your parcel is held, pay at http://a.example", None]})
    df.to_csv(tmp_path / "s.csv", index=False)
    df.to_excel(tmp_path / "s.xlsx", index=False)
    for f in ("s.csv", "s.xlsx"):
        out = load_d3(tmp_path / f)
        assert out["label"].tolist() == [1] and out["text"][0].startswith("Your parcel")
