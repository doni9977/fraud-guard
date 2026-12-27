"""ML inference service (FastAPI). Called only by the Go backend over the private network.

POST /predict  {"text": "..."} -> {"p_fraud", "indicators", "top_terms", "model_version", "language_supported",
                               "processing_time_ms"}
GET  /healthz  -> {"status", "model_version", "algorithm", "thresholds", "test_metrics", "fallback"}

Text that is not in Latin script is outside the training data; it is scored by the indicator rules under the
version of ``fallback`` and marked with ``language_supported: false`` (see language.py).

The service does not assign the risk level: the backend maps p_fraud to Safe / Suspicious / Fraudulent
with the thresholds of the model version (docs/architecture.md, Risk Policy).
Run: FRAUDGUARD_MODEL=artifacts/model.joblib uvicorn fraudguard_ml.service:app --port 8000
"""
from __future__ import annotations

import os
import time
from functools import lru_cache

import joblib
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field

from .indicators import detect_indicators
from .language import RULES_THRESHOLDS, RULES_VERSION, is_supported, rules_score
from .model import FraudModel

MAX_LEN = 10_000


class PredictRequest(BaseModel):
    text: str = Field(..., min_length=1, max_length=MAX_LEN)


class PredictResponse(BaseModel):
    p_fraud: float
    indicators: list[dict]
    top_terms: list[dict]
    model_version: str
    language_supported: bool
    processing_time_ms: float


@lru_cache(maxsize=1)
def get_model() -> FraudModel:
    path = os.environ.get("FRAUDGUARD_MODEL", "artifacts/model.joblib")
    if not os.path.exists(path):
        raise FileNotFoundError(f"model artifact not found: {path}")
    return joblib.load(path)


app = FastAPI(title="FraudGuard ML service", version="0.1.0")


@app.get("/healthz")
def healthz() -> dict:
    try:
        m = get_model()
    except FileNotFoundError as e:
        raise HTTPException(status_code=503, detail=str(e)) from e
    return {"status": "ok", "model_version": m.version, "algorithm": m.name, "test_metrics": m.metrics.get("test"),
            "thresholds": {"suspicious": m.threshold_suspicious, "fraudulent": m.threshold_fraudulent},
            "fallback": {"model_version": RULES_VERSION, "algorithm": "keyword_rules", "thresholds": RULES_THRESHOLDS}}


@app.post("/predict", response_model=PredictResponse)
async def predict(req: PredictRequest) -> PredictResponse:
    # Deliberately not a thread-pool endpoint: a prediction takes a few milliseconds of pure CPU work, and
    # dozens of threads competing for the GIL made it many times slower under load.
    if not req.text.strip():
        raise HTTPException(status_code=422, detail="text must not be blank")
    try:
        m = get_model()
    except FileNotFoundError as e:
        raise HTTPException(status_code=503, detail=str(e)) from e
    start = time.perf_counter()
    indicators = detect_indicators(req.text)
    supported = is_supported(req.text)
    p, terms = m.explain(req.text) if supported else (rules_score(indicators), [])
    return PredictResponse(
        p_fraud=round(p, 4),
        indicators=[i.to_dict() for i in indicators],
        top_terms=terms,
        model_version=m.version if supported else RULES_VERSION,
        language_supported=supported,
        processing_time_ms=round(1000 * (time.perf_counter() - start), 2),
    )
