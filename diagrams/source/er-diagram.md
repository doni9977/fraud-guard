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
        varchar external_msg_id "null for web; UNIQUE with connection"
        uuid channel_connection_id FK "null for web"
        uuid session_id "browser session for web history"
        uuid user_id FK "(Could)"
        varchar model_version FK
        decimal p_fraud "0.0000 - 1.0000"
        varchar classification "safe | suspicious | fraudulent"
        jsonb indicators "type, title, masked evidence, severity"
        jsonb top_terms "term, weight"
        varchar language "chosen by the user"
        boolean language_supported "false: scored by rules only"
        varchar message_hash "SHA-256, no raw text"
        varchar redacted_preview "first 80 chars, links and numbers masked"
        int processing_time_ms
        timestamptz received_at "channels only"
        timestamptz created_at
    }

    MODEL_VERSIONS {
        varchar version PK
        varchar algorithm "e.g. tfidf-logreg"
        decimal threshold_suspicious "fixed on validation split"
        decimal threshold_fraudulent "fixed on validation split"
        jsonb test_metrics "precision, recall, F1, FPR"
        timestamptz registered_at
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
        uuid id PK
        uuid analysis_id FK "UNIQUE, a new report replaces the old one"
        uuid user_id FK "(Could)"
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

**Constraints.** `UNIQUE (channel_connection_id, external_msg_id)` makes channel delivery idempotent; it is scoped to the connection because two phones may use the same SMS identifier. Every analysis references the model version that produced it, so stored results can be reproduced with the same thresholds.

**Privacy (NFR-06).** The raw message text is not stored: only its SHA-256 hash and a short preview in which links, phone numbers and digits are masked. API keys are stored as hashes.

**Deferred.** `users` and the `user_id` columns belong to FR-6 (Could) and are not created yet; web history is linked to the browser session. The exported pictures in `diagrams/exports` show the design version of this diagram.
