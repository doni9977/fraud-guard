"""Baselines, candidate models and the deployable model wrapper (docs/verification-plan.md, 2.4-2.6)."""
from __future__ import annotations

from dataclasses import dataclass, field

import numpy as np
from sklearn.base import BaseEstimator, ClassifierMixin
from sklearn.calibration import CalibratedClassifierCV
from sklearn.ensemble import RandomForestClassifier
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.naive_bayes import MultinomialNB
from sklearn.pipeline import FeatureUnion, Pipeline
from sklearn.svm import LinearSVC

from .indicators import detect_indicators
from .normalize import normalize

SEED = 42
_FRAUD_RULE_TYPES = {"suspicious_url", "sensitive_info", "reward_or_prize", "payment_request"}


class KeywordRuleBaseline(BaseEstimator, ClassifierMixin):
    """Baseline 1: flags a message when it contains a typical fraud keyword or a link."""

    def fit(self, texts, y=None):
        self.classes_ = np.array([0, 1])
        return self

    def predict_proba(self, texts):
        p = np.array([1.0 if {i.type for i in detect_indicators(t)} & _FRAUD_RULE_TYPES else 0.0 for t in texts])
        return np.column_stack([1 - p, p])

    def predict(self, texts):
        return (self.predict_proba(texts)[:, 1] >= 0.5).astype(int)


def _features() -> FeatureUnion:
    return FeatureUnion([
        ("word", TfidfVectorizer(preprocessor=normalize, ngram_range=(1, 2), min_df=2, sublinear_tf=True)),
        ("char", TfidfVectorizer(preprocessor=normalize, analyzer="char_wb", ngram_range=(3, 5), min_df=3, sublinear_tf=True)),
    ])


def build_candidates() -> dict[str, BaseEstimator]:
    """Baselines first, then candidate models. All work on raw text."""
    return {
        "keyword_rules": KeywordRuleBaseline(),
        "naive_bayes_tfidf": Pipeline([
            ("tfidf", TfidfVectorizer(preprocessor=normalize, ngram_range=(1, 2), min_df=2)),
            ("clf", MultinomialNB()),
        ]),
        "logreg_tfidf": Pipeline([("features", _features()),
                                  ("clf", LogisticRegression(C=4.0, class_weight="balanced", max_iter=2000, random_state=SEED))]),
        "linear_svm_tfidf": Pipeline([("features", _features()),
                                      ("clf", CalibratedClassifierCV(LinearSVC(C=0.5, class_weight="balanced", random_state=SEED), cv=3))]),
        "random_forest_tfidf": Pipeline([
            ("tfidf", TfidfVectorizer(preprocessor=normalize, ngram_range=(1, 2), min_df=2, max_features=20000)),
            ("clf", RandomForestClassifier(n_estimators=300, class_weight="balanced", n_jobs=-1, random_state=SEED)),
        ]),
    }


BASELINES = ("keyword_rules", "naive_bayes_tfidf")


def _linear_coef(clf):
    """Coefficient vector of a linear classifier, also inside CalibratedClassifierCV (averaged)."""
    if hasattr(clf, "coef_"):
        return clf.coef_[0]
    if isinstance(clf, CalibratedClassifierCV):
        coefs = [c.estimator.coef_[0] for c in clf.calibrated_classifiers_ if hasattr(c.estimator, "coef_")]
        if coefs:
            return np.mean(coefs, axis=0)
    return None


@dataclass
class FraudModel:
    """Deployable model: estimator + thresholds + version, as stored in the model artifact."""

    name: str
    estimator: BaseEstimator
    threshold_suspicious: float
    threshold_fraudulent: float
    version: str
    metrics: dict = field(default_factory=dict)

    def p_fraud(self, texts: list[str]) -> np.ndarray:
        return self.estimator.predict_proba(texts)[:, 1]

    def classify(self, p: float) -> str:
        if p >= self.threshold_fraudulent:
            return "fraudulent"
        if p >= self.threshold_suspicious:
            return "suspicious"
        return "safe"

    def top_terms(self, text: str, k: int = 5) -> list[dict]:
        """Terms that pushed the score towards fraud (linear models only)."""
        est = self.estimator
        if not isinstance(est, Pipeline):
            return []
        coef = _linear_coef(est[-1])
        if coef is None:
            return []
        x = est[:-1].transform([text])
        names = est[:-1].get_feature_names_out() if hasattr(est[:-1], "get_feature_names_out") else None
        if names is None:
            return []
        contrib = x.multiply(coef).tocsr()
        idx = contrib.indices[np.argsort(-contrib.data)][:k]
        vals = dict(zip(contrib.indices, contrib.data))
        out = []
        for i in idx:
            if vals[i] <= 0:
                break
            term = str(names[i]).split("__", 1)[-1]
            out.append({"term": term, "weight": round(float(vals[i]), 4)})
        return out
