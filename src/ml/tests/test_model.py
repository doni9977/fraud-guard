import pandas as pd

from fraudguard_ml.model import KeywordRuleBaseline


def test_classify_uses_thresholds(toy_model):
    assert toy_model.classify(0.1) == "safe"
    assert toy_model.classify(0.5) == "suspicious"
    assert toy_model.classify(0.9) == "fraudulent"


def test_top_terms_point_towards_fraud(toy_model):
    terms = toy_model.top_terms("Pay the fee to unblock your bank account")
    assert terms and all(t["weight"] > 0 for t in terms)


def test_keyword_baseline():
    b = KeywordRuleBaseline().fit([])
    assert list(b.predict(["Claim your prize at http://x.top", "see you soon"])) == [1, 0]


def test_top_terms_work_for_calibrated_svm(toy_df):
    from sklearn.calibration import CalibratedClassifierCV
    from sklearn.feature_extraction.text import TfidfVectorizer
    from sklearn.pipeline import Pipeline
    from sklearn.svm import LinearSVC
    from fraudguard_ml.model import FraudModel
    est = Pipeline([("tfidf", TfidfVectorizer()), ("clf", CalibratedClassifierCV(LinearSVC(), cv=2))])
    est.fit(toy_df["text"].tolist(), toy_df["label"])
    assert FraudModel("svm", est, 0.3, 0.7, "t").top_terms("Your bank account is blocked, pay the fee")


def test_top_terms_are_readable_words(toy_df):
    from fraudguard_ml.model import FraudModel, build_candidates
    df = pd.concat([toy_df] * 3)
    est = build_candidates()["logreg_tfidf"].fit(df["text"].tolist(), df["label"])
    text = "Your bank account is blocked"
    terms = [t["term"] for t in FraudModel("m", est, 0.3, 0.7, "t").top_terms(text)]
    assert "your" not in terms and "account" in terms
    assert terms and all(t in text.lower() for t in terms) and all(t == t.strip() and len(t) > 1 for t in terms)


def test_placeholders_and_function_words_in_terms():
    from fraudguard_ml.model import _readable
    assert _readable("at url") == "at [link]" and _readable("call num") == "call [number]"
    assert _readable("to num") is None and _readable("your") is None


def test_explain_agrees_with_batch_prediction(toy_model):
    text = "Pay the fee to unblock your bank account"
    p, terms = toy_model.explain(text)
    assert abs(p - toy_model.p_fraud([text])[0]) < 1e-9 and terms == toy_model.top_terms(text)
