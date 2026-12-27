import pandas as pd
import pytest

from fraudguard_ml.relabel import cohen_kappa, export, read_codes, text_hash, to_relabels


def test_export_only_spam_and_import_without_text(tmp_path):
    d2 = tmp_path / "SMSSpamCollection"
    d2.write_text("ham\tsee you at 5\nspam\tWIN a prize now, call 09061234567\nspam\t50% off pizza today\n",
                  encoding="utf-8")
    todo = export(None, str(d2), tmp_path / "todo.csv")
    assert len(todo) == 2 and set(todo["source"]) == {"D2"}

    coded = pd.read_csv(tmp_path / "todo.csv", dtype=str, keep_default_na=False, encoding="utf-8-sig")
    coded.loc[coded["text"].str.contains("prize"), "code"] = "F2"
    coded.loc[coded["text"].str.contains("pizza"), "code"] = "n1"
    coded.to_csv(tmp_path / "todo.csv", index=False, encoding="utf-8-sig")

    rel = to_relabels(read_codes(tmp_path / "todo.csv"))
    assert list(rel.columns) == ["text_sha256", "label"]
    assert dict(zip(rel["text_sha256"], rel["label"])) == {
        text_hash("WIN a prize now, call 09061234567"): 1, text_hash("50% off pizza today"): 0}


def test_unknown_code_is_rejected(tmp_path):
    f = tmp_path / "c.csv"
    pd.DataFrame({"text_sha256": ["a"], "code": ["X9"]}).to_csv(f, index=False)
    with pytest.raises(ValueError):
        read_codes(f)


def test_kappa():
    a = pd.DataFrame({"text_sha256": list("abcd"), "code": ["F1", "N1", "F2", "N2"]})
    assert cohen_kappa(a, a.copy())["kappa"] == 1.0
    b = a.assign(code=["F1", "N1", "N1", "N2"])
    assert cohen_kappa(a, b)["kappa"] == 0.5
