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
