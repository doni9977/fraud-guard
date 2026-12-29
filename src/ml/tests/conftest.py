"""Shared fixtures. The texts below are short synthetic examples written for unit tests only;
they are not part of any dataset and are not used to report model quality."""
import pandas as pd
import pytest
from sklearn.linear_model import LogisticRegression
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.pipeline import Pipeline

from fraudguard_ml.model import FraudModel
from fraudguard_ml.normalize import normalize

FRAUD = [
    "Your bank account is blocked. Verify now at http://secure-bank-login.xyz",
    "Congratulations, you won a gift card! Claim it here: bit.ly/prize-now",
    "Your parcel is held. Pay the delivery fee today: http://post-delivery.top",
    "Send me the code from SMS urgently, I am from the bank security team",
    "Final notice: pay your outstanding fine within 24 hours at www.fines-pay.info",
    "You have a refund waiting, confirm your card number at http://refund-tax.site",
]
SAFE = [
    "Are we still meeting for lunch tomorrow?",
    "I will be home late, start dinner without me",
    "Thanks for the notes from the lecture yesterday",
    "Can you send me the photos from the weekend?",
    "Mum says hi, call her when you are free",
    "The meeting moved to room 204 at 3 pm",
]


@pytest.fixture
def toy_df():
    return pd.DataFrame({"text": FRAUD + SAFE, "label": [1] * len(FRAUD) + [0] * len(SAFE)})


@pytest.fixture
def toy_model(toy_df):
    est = Pipeline([("tfidf", TfidfVectorizer(preprocessor=normalize)), ("clf", LogisticRegression(C=10))])
    est.fit(toy_df["text"].tolist(), toy_df["label"])
    return FraudModel("logreg_tfidf", est, 0.30, 0.70, "test-0")


@pytest.fixture
def model_file(tmp_path, toy_model, monkeypatch):
    import joblib
    from fraudguard_ml import service
    path = tmp_path / "model.joblib"
    joblib.dump(toy_model, path)
    monkeypatch.setenv("FRAUDGUARD_MODEL", str(path))
    service.get_model.cache_clear(), service.get_russian_model.cache_clear()
    yield path
    service.get_model.cache_clear(), service.get_russian_model.cache_clear()
