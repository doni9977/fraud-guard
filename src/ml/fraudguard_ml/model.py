"""Baselines, candidate models and the deployable model wrapper (docs/verification-plan.md, 2.4-2.6)."""
from __future__ import annotations

from dataclasses import dataclass, field
from functools import cached_property

import numpy as np
from sklearn.base import BaseEstimator, ClassifierMixin
from sklearn.calibration import CalibratedClassifierCV
from sklearn.ensemble import RandomForestClassifier
from sklearn.feature_extraction.text import ENGLISH_STOP_WORDS, TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.naive_bayes import MultinomialNB
from sklearn.pipeline import FeatureUnion, Pipeline
from sklearn.svm import LinearSVC

from .indicators import detect_indicators
from .normalize import normalize
from .russian import FUNCTION_WORDS as RUSSIAN_FUNCTION_WORDS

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


def _features(preprocessor) -> FeatureUnion:
    return FeatureUnion([
        ("word", TfidfVectorizer(preprocessor=preprocessor, ngram_range=(1, 2), min_df=2, sublinear_tf=True)),
        ("char", TfidfVectorizer(preprocessor=preprocessor, analyzer="char_wb", ngram_range=(3, 5), min_df=3, sublinear_tf=True)),
    ])


def build_candidates(preprocessor=normalize) -> dict[str, BaseEstimator]:
    """Baselines first, then candidate models. All work on raw text."""
    return {
        "keyword_rules": KeywordRuleBaseline(),
        "naive_bayes_tfidf": Pipeline([
            ("tfidf", TfidfVectorizer(preprocessor=preprocessor, ngram_range=(1, 2), min_df=2)),
            ("clf", MultinomialNB()),
        ]),
        "logreg_tfidf": Pipeline([("features", _features(preprocessor)),
                                  ("clf", LogisticRegression(C=4.0, class_weight="balanced", max_iter=2000, random_state=SEED))]),
        "linear_svm_tfidf": Pipeline([("features", _features(preprocessor)),
                                      ("clf", CalibratedClassifierCV(LinearSVC(C=0.5, class_weight="balanced", random_state=SEED), cv=3))]),
        "random_forest_tfidf": Pipeline([
            ("tfidf", TfidfVectorizer(preprocessor=preprocessor, ngram_range=(1, 2), min_df=2, max_features=20000)),
            ("clf", RandomForestClassifier(n_estimators=300, class_weight="balanced", n_jobs=-1, random_state=SEED)),
        ]),
    }


BASELINES = ("keyword_rules", "naive_bayes_tfidf")
# FR-3 requires the terms behind a result, so only linear models can be deployed; the others are reported for comparison.
EXPLAINABLE = ("logreg_tfidf", "linear_svm_tfidf")


# Tokens that normalize() puts in place of links and numbers, as shown to the user.
_PLACEHOLDERS = {"url": "[link]", "num": "[number]"}
# The scikit-learn list also contains words that matter in fraud messages.
_FUNCTION_WORDS = (ENGLISH_STOP_WORDS - {"amount", "bill", "call", "detail", "fill", "find", "interest", "name", "system"}) | RUSSIAN_FUNCTION_WORDS


def _readable(term: str) -> str | None:
    """Term as shown to the user, or None when it consists only of function words and placeholders."""
    words = term.split()
    if all(w in _FUNCTION_WORDS or w == "num" for w in words):
        return None
    return " ".join(_PLACEHOLDERS.get(w, w) for w in words)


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

    def explain(self, text: str, k: int = 5) -> tuple[float, list[dict]]:
        """Fraud probability and top terms of one message; the text is vectorised only once."""
        if self._terms is None:
            return float(self.p_fraud([text])[0]), []
        x = self.estimator[:-1].transform([text])
        return float(self.estimator[-1].predict_proba(x)[0, 1]), self._top_terms(x, k)

    def classify(self, p: float) -> str:
        if p >= self.threshold_fraudulent:
            return "fraudulent"
        if p >= self.threshold_suspicious:
            return "suspicious"
        return "safe"

    @cached_property
    def _terms(self) -> tuple | None:
        """Feature names and coefficients. Building tens of thousands of names takes longer than a prediction."""
        est = self.estimator
        coef = _linear_coef(est[-1]) if isinstance(est, Pipeline) else None
        return None if coef is None else (est[:-1].get_feature_names_out(), coef)

    def top_terms(self, text: str, k: int = 5) -> list[dict]:
        return self.explain(text, k)[1]

    def _top_terms(self, x, k: int) -> list[dict]:
        """Words and word pairs that pushed the score towards fraud (linear models only).

        Character n-grams and function words ("to", "your") also take part in the score, but they explain
        nothing to a reader and are left out here.
        """
        names, coef = self._terms
        contrib = x.multiply(coef).tocsr()
        out = []
        for i in sorted(range(len(contrib.data)), key=lambda j: -contrib.data[j]):
            weight, name = float(contrib.data[i]), str(names[contrib.indices[i]])
            if weight <= 0 or len(out) == k:
                break
            term = None if name.startswith("char__") else _readable(name.split("__", 1)[-1])
            if term:
                out.append({"term": term, "weight": round(weight, 4)})
        return out
