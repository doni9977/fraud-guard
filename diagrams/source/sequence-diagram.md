# Sequence Diagrams

Purpose: show the order of calls in the two key scenarios, including errors, timeouts and duplicate deliveries.

## Scenario 1 — Analysis from the web form

```mermaid
sequenceDiagram
    autonumber
    actor User as End user
    participant FE as Web app (React)
    participant BE as Backend API (Go)
    participant ML as ML service (Python)
    participant DB as PostgreSQL

    User->>FE: Pastes message, clicks "Analyze"
    FE->>FE: Validate length (1-10,000 characters)
    FE->>BE: POST /api/v1/analyze {message, source: "web"}
    BE->>BE: Rate limit check (100 requests/min per IP)
    alt limit exceeded
        BE-->>FE: 429 Too Many Requests + Retry-After
        FE-->>User: "Too many requests, try again later"
    else allowed
        BE->>ML: POST /predict {text}
        alt ML responds within 3 s
            ML->>ML: Normalise text, TF-IDF, classify, explain
            ML-->>BE: {p_fraud, indicators[], top_terms[], model_version}
            BE->>BE: Risk policy: p_fraud -> Safe / Suspicious / Fraudulent, build warning
            BE->>DB: INSERT analyses (hash, preview, risk, indicators, model_version)
            DB-->>BE: id
            BE-->>FE: 200 {id, classification, confidence, indicators, warning, model_version}
            FE-->>User: Risk badge, indicators found (or "none found"), safety advice
        else timeout or 5xx (after 1 retry)
            BE-->>FE: 503 {error: "analysis_unavailable"}
            FE-->>User: "Analysis is temporarily unavailable"
        end
    end
```

## Scenario 2 — Message from the Telegram bot or the Android SMS app

```mermaid
sequenceDiagram
    autonumber
    actor User as End user
    participant AD as Channel adapter<br/>(Telegram bot / Android SMS app)
    participant BE as Backend API (Go)
    participant ML as ML service (Python)
    participant DB as PostgreSQL

    User->>AD: Forwards message to bot / new SMS arrives (with permission)
    AD->>BE: POST /api/v1/messages/ingest {message, source, message_id, received_at} + API key
    BE->>BE: Check API key and payload
    BE->>DB: Find analysis by (source, message_id)
    alt already analysed (repeated delivery)
        DB-->>BE: existing analysis
        BE-->>AD: 200 {stored result, duplicate: true}
    else new message
        BE->>ML: POST /predict {text}
        ML-->>BE: {p_fraud, indicators[], top_terms[], model_version}
        BE->>BE: Risk policy and warning
        BE->>DB: INSERT analyses (source, message_id, ...)
        BE-->>AD: 200 {classification, indicators, warning}
    end
    opt classification = Fraudulent
        AD-->>User: Warning reply in Telegram / phone notification
    end
    Note over AD,BE: The original message is never deleted or blocked.
```

**Decisions.** Risk thresholds are applied in the backend, so web and channel results are identical for the same text. Repeated delivery of the same `message_id` returns the stored result instead of creating a second record. If the ML service does not answer in 3 s, the backend retries once and then returns 503; it never returns a guessed result.
