"""Build a DEMO model from a few synthetic sentences so that the whole platform can be started and shown
before the real model is trained. Its quality is not measured and its results must not be reported.

    python -m fraudguard_ml.demo_model            # -> artifacts/demo.joblib

The version is always "demo-not-evaluated", so stored analyses and the web interface show which model was used.
"""
from __future__ import annotations

import argparse
from pathlib import Path

import joblib
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.pipeline import Pipeline

from .model import SEED, FraudModel
from .normalize import normalize

VERSION = "demo-not-evaluated"

FRAUD = [
    "Your bank account will be blocked today. Verify now at http://secure-login.example",
    "Congratulations, you have won a gift card! Claim your prize here: http://prize.example",
    "Your parcel is held. Pay the delivery fee today: http://post-fee.example",
    "Send me the verification code from the SMS urgently, I am from the bank security team",
    "Final notice: pay your outstanding fine within 24 hours at http://fines.example",
    "You have a tax refund waiting, confirm your card number at http://refund.example",
    "Your account was suspended. Confirm your password at http://account-check.example",
    "Mum, my phone broke, this is my new number. Please transfer money urgently",
    "Your card is locked. Call our support team immediately and tell the PIN",
    "Winner! Reply with your bank details to receive the lottery bonus",
    "Unusual payment detected. Click http://cancel-payment.example to stop the transfer",
    "Last chance to claim your cashback, enter your card details at http://bonus.example",
]
SAFE = [
    "Are we still meeting for lunch tomorrow?",
    "I will be home late, start dinner without me",
    "Thanks for the notes from the lecture yesterday",
    "Can you send me the photos from the weekend?",
    "Mum says hi, call her when you are free",
    "The meeting is moved to 3 pm tomorrow in room 204. See you there",
    "Happy birthday! Have a great day",
    "The bus is late again, I will be there in ten minutes",
    "Do you want to watch a film tonight?",
    "Please bring your laptop to the seminar on Monday",
    "I left the keys with the neighbour",
    "Great game yesterday, shall we play again next week?",
]


def build() -> FraudModel:
    est = Pipeline([
        ("tfidf", TfidfVectorizer(preprocessor=normalize, ngram_range=(1, 2), sublinear_tf=True)),
        ("clf", LogisticRegression(C=30.0, random_state=SEED)),
    ])
    est.fit(FRAUD + SAFE, [1] * len(FRAUD) + [0] * len(SAFE))
    return FraudModel("demo_logreg_tfidf", est, 0.30, 0.70, VERSION)


def main(argv=None) -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--out", default="artifacts/demo.joblib")
    out = Path(ap.parse_args(argv).out)
    out.parent.mkdir(parents=True, exist_ok=True)
    joblib.dump(build(), out)
    print(f"demo model written to {out}; train the real model with run_training.sh")


if __name__ == "__main__":
    main()
