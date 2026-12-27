# Component Diagram

Purpose: shows the deployable parts of the platform, their main internal components and the protocols between them.

```mermaid
---
config:
  layout: elk
---
flowchart TB
    subgraph clients["Clients"]
        direction LR
        subgraph web["Web application | React + TypeScript"]
            input[Message input]
            result[Result view]
            history[History view]
            account["Account pages<br/>sign-in, profile, sources,<br/>administrator dashboard"]
            apidocs[API docs page]
            apiclient["API client<br/>access token in memory"]
            input --> apiclient
            result --> apiclient
            history --> apiclient
            account --> apiclient
        end
        tgbot["Telegram bot adapter<br/>webhook handler, reply formatter"]
        smsapp["Android SMS app<br/>SMS listener, user consent, notifications"]
    end

    subgraph backend["Backend API | Go + Gin"]
        router[HTTP router]
        ratelimit[Rate limiter]
        apikey[API key check<br/>for channel adapters]
        access["Access check<br/>JWT, open session, role"]
        analyzeh["Analyze handler<br/>POST /api/v1/analyze"]
        ingesth["Ingest handler<br/>POST /api/v1/messages/ingest<br/>idempotency by source + message_id"]
        historyh["History handler<br/>/api/v1/analyses, /feedback, /stats"]
        authh["Sign-in handler<br/>/api/v1/auth<br/>Argon2id, JWT, refresh cookie"]
        accounth["Account handler<br/>/api/v1/users/me, /connections, /admin"]
        mlclient["ML client<br/>timeout 3 s, 1 retry"]
        policy["Risk policy<br/>thresholds 0.30 / 0.70 -> Safe / Suspicious / Fraudulent<br/>warning and safety advice"]
        repo[Repository]
        router --> ratelimit
        ratelimit --> analyzeh
        ratelimit --> historyh
        ratelimit --> authh
        ratelimit --> access --> accounth
        ratelimit --> apikey --> ingesth
        analyzeh --> mlclient
        ingesth --> mlclient
        analyzeh --> policy
        ingesth --> policy
        analyzeh --> repo
        ingesth --> repo
        historyh --> repo
        authh --> repo
        accounth --> repo
    end

    subgraph ml["ML service | Python + FastAPI"]
        predict["POST /predict"]
        normalize["Text normaliser<br/>Unicode, homoglyphs, URL / phone tokens"]
        tfidf[TF-IDF vectoriser]
        model["Classifier<br/>returns P(fraud)"]
        explain["Explainer<br/>rule indicators + top model terms"]
        artifact[("Model artifact<br/>model_version")]
        predict --> normalize --> tfidf --> model --> explain
        artifact -.-> tfidf
        artifact -.-> model
    end

    subgraph db["PostgreSQL"]
        analyses[(analyses)]
        models[(model_versions)]
        channels[(channel_connections)]
        feedback[(feedback)]
        users[("users, user_sessions,<br/>refresh_tokens, password_resets")]
    end

    smtp["Mail server<br/>password recovery"]

    apiclient -->|"REST / JSON, HTTPS"| router
    tgbot -->|"REST / JSON, HTTPS + API key"| router
    smsapp -->|"REST / JSON, HTTPS + API key"| router
    mlclient -->|"HTTP / JSON, private network"| predict
    repo -->|SQL / TLS| analyses
    repo --> models
    repo --> channels
    repo --> feedback
    repo --> users
    authh -->|SMTP / TLS| smtp
```

**Responsibilities.** The ML service only returns the fraud probability, the indicators and the model version. The Go backend owns the business rules: it maps the probability to a risk level with thresholds fixed on the validation split, builds the warning, stores the result and enforces rate limits, API keys and access rights. This keeps the thresholds in one place for all channels.

**Alternatives.** A single Python service (FastAPI for both API and model) was considered; it was rejected because the Go service handles concurrency and the API contract separately from model reloads (see `docs/technology-comparison.md`). gRPC between Go and Python was rejected for Phase 1 in favour of REST/JSON, which is easier to test. The options for accounts are compared in ADR-006.

**Access.** Analysis, history and reports work without an account: they then belong to the browser session (`X-Session-ID`). After sign-in they belong to the account. The profile, connected sources and the administrator dashboard always need the access token.
