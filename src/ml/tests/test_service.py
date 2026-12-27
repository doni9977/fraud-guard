from fastapi.testclient import TestClient

from fraudguard_ml.service import app


def test_healthz_reports_model_version(model_file):
    r = TestClient(app).get("/healthz")
    assert r.status_code == 200 and r.json()["model_version"] == "test-0"
    assert r.json()["algorithm"] == "logreg_tfidf" and r.json()["thresholds"] == {"suspicious": 0.3, "fraudulent": 0.7}


def test_predict_returns_probability_indicators_and_terms(model_file):
    text = "Your bank account is blocked, verify at http://secure-bank-login.xyz"
    r = TestClient(app).post("/predict", json={"text": text})
    body = r.json()
    assert r.status_code == 200
    assert 0.0 <= body["p_fraud"] <= 1.0 and body["p_fraud"] > 0.5
    assert all(i["evidence"] in text for i in body["indicators"])
    assert body["model_version"] == "test-0"


def test_benign_message_scores_low_and_has_no_indicators(model_file):
    body = TestClient(app).post("/predict", json={"text": "See you at lunch tomorrow"}).json()
    assert body["p_fraud"] < 0.5 and body["indicators"] == []


def test_validation_errors(model_file):
    c = TestClient(app)
    assert c.post("/predict", json={"text": ""}).status_code == 422
    assert c.post("/predict", json={"text": "   "}).status_code == 422
    assert c.post("/predict", json={"text": "x" * 10_001}).status_code == 422


def test_missing_model_returns_503(tmp_path, monkeypatch):
    from fraudguard_ml import service
    monkeypatch.setenv("FRAUDGUARD_MODEL", str(tmp_path / "missing.joblib"))
    service.get_model.cache_clear()
    assert TestClient(app).post("/predict", json={"text": "hello"}).status_code == 503
    service.get_model.cache_clear()


def test_unsupported_language_uses_rules_and_says_so(model_file):
    c = TestClient(app)
    fallback = c.get("/healthz").json()["fallback"]
    benign = c.post("/predict", json={"text": "Привет, завтра встречаемся в 5 у кино?"}).json()
    assert benign["language_supported"] is False and benign["model_version"] == fallback["model_version"]
    assert benign["p_fraud"] < fallback["thresholds"]["suspicious"] and benign["top_terms"] == []
    scam = c.post("/predict", json={"text": "Ваша карта заблокирована, введите код из смс: http://kaspi-help.xyz"}).json()
    assert scam["p_fraud"] >= fallback["thresholds"]["fraudulent"]


def test_english_uses_the_model(model_file):
    body = TestClient(app).post("/predict", json={"text": "See you at lunch"}).json()
    assert body["language_supported"] is True and body["model_version"] == "test-0"
