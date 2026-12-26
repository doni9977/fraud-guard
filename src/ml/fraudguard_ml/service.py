"""ML inference service (FastAPI). Called only by the Go backend over the private network.

POST /predict  {"text": "..."} -> {"p_fraud", "indicators", "top_terms", "model_version", "processing_time_ms"}
GET  /healthz  -> {"status", "model_version", "algorithm", "thresholds", "test_metrics"}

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
from .model import FraudModel

MAX_LEN = 10_000


class PredictRequest(BaseModel):
    text: str = Field(..., min_length=1, max_length=MAX_LEN)


class PredictResponse(BaseModel):
    p_fraud: float
    indicators: list[dict]
    top_terms: list[dict]
    model_version: str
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
            "thresholds": {"suspicious": m.threshold_suspicious, "fraudulent": m.threshold_fraudulent}}


@app.post("/predict", response_model=PredictResponse)
def predict(req: PredictRequest) -> PredictResponse:
    if not req.text.strip():
        raise HTTPException(status_code=422, detail="text must not be blank")
    try:
        m = get_model()
    except FileNotFoundError as e:
        raise HTTPException(status_code=503, detail=str(e)) from e
    start = time.perf_counter()
    p = float(m.p_fraud([req.text])[0])
    return PredictResponse(
        p_fraud=round(p, 4),
        indicators=[i.to_dict() for i in detect_indicators(req.text)],
        top_terms=m.top_terms(req.text),
        model_version=m.version,
        processing_time_ms=round(1000 * (time.perf_counter() - start), 2),
    )
