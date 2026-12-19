# Sequence Diagram

> Shows the order of actions over time: in what sequence components interact during a single request.

## Scenario 1 — Manual Analysis via Web Form

```mermaid
sequenceDiagram
    autonumber
    actor User as 👤 End User
    participant FE as React Frontend<br/>(Vercel)
    participant BE as Go API Backend<br/>(Render)
    participant ML as Python ML Service<br/>(Render Private)
    participant DB as PostgreSQL<br/>(Managed DB)

    User->>FE: Enters message text and clicks "Analyze"
    FE->>FE: Client-side validation (1–10,000 chars)
    FE->>BE: POST /api/v1/messages/analyze<br/>{"message": "...", "source": "web"}

    activate BE
    BE->>BE: Rate Limiter check (100 req/min/IP)
    BE->>BE: JWT Auth validation
    BE->>BE: JSON body validation & sanitization

    BE->>ML: POST /predict<br/>{"text": "sanitized message"}
    activate ML
    ML->>ML: Text Preprocessor<br/>(unicode, lowercase, URL/email tokens)
    ML->>ML: Feature Extractor<br/>(TF-IDF vectorization)
    ML->>ML: Classifier inference<br/>(compute P_fraud, P_legit)
    ML->>ML: Explainer<br/>(top-K token attributions)
    ML-->>BE: 200 OK<br/>{"label": "fraudulent", "confidence": 0.94,<br/>"indicators": ["urgent language", "suspicious URL"]}
    deactivate ML

    BE->>DB: INSERT INTO analyses<br/>(user_id, source, classification, confidence, indicators, message_hash)
    activate DB
    DB-->>BE: OK (record_id: 12345)
    deactivate DB

    BE->>BE: Risk Policy evaluation
    BE-->>FE: 200 OK<br/>{"id": "12345", "classification": "fraudulent",<br/>"confidence": 0.94, "indicators": [...], "warning": true}
    deactivate BE

    FE-->>User: Displays: threat badge 🚨,<br/>risk meter 94%, highlighted keywords,<br/>warning & safety advice
```

## Scenario 2 — Analysis via SMS / Telegram Adapter

```mermaid
sequenceDiagram
    autonumber
    actor Adapter as 📱 SMS / ✈️ Telegram<br/>Adapter
    participant BE as Go API Backend
    participant ML as Python ML Service
    participant DB as PostgreSQL
    participant NS as Notification Service
    actor User as 👤 End User

    Adapter->>BE: POST /api/v1/messages/ingest<br/>{"message": "...", "source": "telegram",<br/>"received_at": "...", "message_id": "..."}

    activate BE
    BE->>BE: Validate source & assign idempotency key
    BE->>BE: Normalize message format

    BE->>ML: POST /predict<br/>{"text": "normalized message"}
    activate ML
    ML->>ML: Preprocess → TF-IDF → Classify → Explain
    ML-->>BE: 200 OK (verdict, confidence, indicators)
    deactivate ML

    BE->>DB: INSERT INTO analyses (source: "telegram", ...)
    activate DB
    DB-->>BE: OK (record_id)
    deactivate DB

    BE->>BE: Risk Policy: HIGH RISK detected

    BE->>NS: Create risk notification
    activate NS
    NS-->>Adapter: Return warning to channel
    NS-->>User: ⚠️ "Fraudulent message detected!<br/>Do not click any links."
    deactivate NS

    BE-->>Adapter: 200 OK (analysis result)
    deactivate BE
```

## Scenario 3 — Submitting Feedback

```mermaid
sequenceDiagram
    autonumber
    actor User as 👤 End User
    participant FE as React Frontend
    participant BE as Go API Backend
    participant DB as PostgreSQL

    User->>FE: Clicks "Report Misclassification"<br/>on analysis_id: 12345
    FE->>BE: POST /api/v1/feedback<br/>{"analysis_id": 12345, "correct_label": "safe",<br/>"comment": "This message is from my bank"}

    activate BE
    BE->>BE: Validate analysis_id exists
    BE->>DB: INSERT INTO feedback<br/>(analysis_id, user_id, correct_label, comment)
    activate DB
    DB-->>BE: OK (feedback_id: 789)
    deactivate DB
    BE-->>FE: 201 Created<br/>{"feedback_id": 789, "status": "recorded"}
    deactivate BE

    FE-->>User: "Thank you! Your feedback has been<br/>saved for model improvement."
```

## Requirements Traceability

| Scenario | Requirements |
|---|---|
| Manual web analysis | FR-1, FR-2, FR-3, FR-4, NFR-1 |
| SMS / Telegram adapter | FR-11, FR-12, NFR-4 |
| Feedback submission | FR-7 |
