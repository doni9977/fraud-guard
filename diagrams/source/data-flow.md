# Data Flow Diagram

> Shows the movement of data through the system: what happens to a message from the moment it is received to the final result.

## Flow 1 — Analysis via Web Form

```mermaid
flowchart TD
    Start(("👤 User")) -->|"Enters message text"| Input["Text Input\nin MessageInput"]
    Input -->|"Clicks 'Analyze'"| Validate["Client-Side Validation\n(length 1–10,000 chars,\nsanitization)"]
    Validate -->|"POST /api/v1/messages/analyze\nJSON payload"| Gateway["Go API Gateway\n(Rate Limiter + Auth)"]
    Gateway -->|"JSON body validation,\nmetadata extraction"| Handler["Message Handler"]
    Handler -->|"POST /predict\n{text: '...'}"| Preprocess["Text Preprocessor\n(Unicode, lowercase,\nURL→<URL>, Email→<EMAIL>)"]
    Preprocess --> Extract["Feature Extractor\n(TF-IDF vectorization:\nunigrams + bigrams)"]
    Extract --> Classify["Classifier\n(Compute P_fraud, P_legit)"]
    Classify --> Explain["Explainer\n(Top-K token attributions)"]
    Explain -->|"verdict, confidence,\nindicators[]"| RiskPolicy["Risk Policy Engine"]

    RiskPolicy -->|"Safe ✅"| SafeResult["Return: Safe\nconfidence, indicators"]
    RiskPolicy -->|"Suspicious ⚠️"| SuspResult["Return: Suspicious\nconfidence, indicators,\nwarning"]
    RiskPolicy -->|"Fraudulent 🚨"| FraudResult["Return: Fraudulent\nconfidence, indicators,\nurgent warning"]

    SafeResult --> Persist["Save to PostgreSQL\n(analyses table)"]
    SuspResult --> Persist
    FraudResult --> Persist
    FraudResult -->|"Trigger"| Notify["Notification Service\n⚠️ Risk Warning"]

    Persist --> Response["HTTP 200 JSON Response"]
    Response --> Render["ResultDisplay Component\n(Badge, Score, Highlights)"]
    Render --> User(("👤 User sees result"))
    Notify -->|"Warning UI / Channel"| User

    style FraudResult fill:#ff6b6b,color:#fff
    style SuspResult fill:#ffd93d,color:#333
    style SafeResult fill:#6bcb77,color:#fff
```

## Flow 2 — Analysis via SMS / Telegram

```mermaid
flowchart TD
    Adapter(("📱 SMS App /\n✈️ Telegram Bot")) -->|"Normalized HTTPS payload\n{message, source, received_at,\nsender, message_id}"| Ingest["Ingestion API\n(POST /api/v1/messages/ingest)"]
    Ingest -->|"Validate source,\nassign idempotency key"| Normalizer["Message Normalizer\n(Unify format from\ndifferent channels)"]
    Normalizer -->|"Normalized text"| ML["ML Service Pipeline\n(Preprocess → TF-IDF →\nClassify → Explain)"]
    ML -->|"verdict, confidence,\nindicators"| Risk["Risk Assessment\n& Policy Engine"]

    Risk -->|"Result stored"| Dashboard["Web Dashboard\n(History updated)"]
    Risk -->|"High-risk detected"| Warning["⚠️ Warning returned\nto adapter channel"]
    Warning --> UserNotify(("👤 User receives\nwarning via SMS/TG"))
    Dashboard --> UserView(("👤 User views\nin web history"))
```

## Data Structures

### Input Payload

```json
{
  "message": "Your account will be blocked. Click here to verify...",
  "source": "telegram",
  "received_at": "2026-10-22T10:00:00Z",
  "sender": "optional",
  "message_id": "optional"
}
```

### Analysis Result

```json
{
  "id": "analysis_12345",
  "classification": "fraudulent",
  "confidence": 0.94,
  "indicators": [
    "urgent language detected",
    "suspicious URL pattern",
    "request for personal data"
  ],
  "warning": true,
  "processing_time_ms": 187
}
```

## Requirements Traceability

| Flow Stage | Requirement |
|---|---|
| Text input | FR-1: Message Submission |
| Classifier | FR-2: ML-Based Classification |
| Explainer | FR-3: Result Explanation |
| Save to DB | FR-4: Analysis History |
| Ingestion API | FR-11: External Message Ingestion |
| Risk Warning | FR-12: Risk Notification |
| Client Validation | NFR-6: Data Privacy |
