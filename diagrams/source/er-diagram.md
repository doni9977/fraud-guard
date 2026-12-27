# ER Diagram

Purpose: shows the PostgreSQL tables, keys and relationships. Tables marked *(Could)* are deferred.

```mermaid
erDiagram
    MODEL_VERSIONS ||--o{ ANALYSES : "produced"
    CHANNEL_CONNECTIONS |o--o{ ANALYSES : "delivered"
    ANALYSES ||--o{ FEEDBACK : "receives"
    USERS |o--o{ ANALYSES : "owns"
    USERS ||--o{ FEEDBACK : "writes"

    ANALYSES {
        uuid id PK
        varchar source "web | telegram | sms"
        varchar external_msg_id "null for web; UNIQUE with source"
        uuid channel_connection_id FK "null for web"
        varchar session_id "browser session for web history"
        uuid user_id FK "null in MVP"
        varchar model_version FK
        decimal p_fraud "0.0000 - 1.0000"
        varchar classification "safe | suspicious | fraudulent"
        jsonb indicators "type, title, evidence, severity"
        varchar message_hash "SHA-256, no raw text"
        varchar redacted_preview "first 80 chars, links and numbers masked"
        int processing_time_ms
        timestamptz created_at
    }

    MODEL_VERSIONS {
        varchar version PK
        varchar algorithm "e.g. tfidf-logreg"
        decimal threshold_suspicious "fixed on validation split"
        decimal threshold_fraudulent "fixed on validation split"
        jsonb test_metrics "precision, recall, F1, FPR"
        timestamptz trained_at
    }

    CHANNEL_CONNECTIONS {
        uuid id PK
        varchar channel_type "telegram | sms"
        varchar name "bot or device name"
        varchar api_key_hash
        varchar status "active | revoked"
        timestamptz created_at
        timestamptz last_seen_at
    }

    FEEDBACK {
        uuid id PK "(Could)"
        uuid analysis_id FK
        uuid user_id FK
        varchar correct_label
        text comment
        timestamptz created_at
    }

    USERS {
        uuid id PK "(Could)"
        varchar email UK
        varchar password_hash
        varchar role "user | admin"
        timestamptz created_at
    }
```

**Constraints.** `UNIQUE (source, external_msg_id)` makes channel delivery idempotent. Every analysis references the model version that produced it, so stored results can be reproduced with the same thresholds.

**Privacy (NFR-06).** The raw message text is not stored: only its SHA-256 hash and a short preview in which links, phone numbers and digits are masked. API keys are stored as hashes.

**Deferred.** `users` and `feedback` belong to FR-06 and FR-07 (Could). Until then `user_id` stays empty and web history is linked to the browser session.
