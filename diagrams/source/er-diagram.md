# ER Diagram

Purpose: shows the PostgreSQL tables, keys and relationships. The tables are created by `src/backend/internal/store/migrations`.

```mermaid
erDiagram
    MODEL_VERSIONS ||--o{ ANALYSES : "produced"
    CHANNEL_CONNECTIONS |o--o{ ANALYSES : "delivered"
    ANALYSES ||--o| FEEDBACK : "receives"
    USERS |o--o{ ANALYSES : "owns"
    USERS |o--o{ CHANNEL_CONNECTIONS : "owns"
    USERS |o--o{ FEEDBACK : "writes"
    USERS ||--o{ USER_SESSIONS : "is signed in with"
    USERS ||--o{ PASSWORD_RESETS : "asks for"
    USER_SESSIONS ||--|{ REFRESH_TOKENS : "is renewed with"

    ANALYSES {
        uuid id PK
        varchar source "web | telegram | sms"
        varchar external_msg_id "null for web; UNIQUE with connection"
        uuid channel_connection_id FK "null for web"
        uuid session_id "browser session of a guest"
        uuid user_id FK "null for guests"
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
        uuid user_id FK "null when created on the server"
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
        uuid user_id FK "null for guests"
        varchar correct_label
        text comment
        timestamptz created_at
    }

    USERS {
        uuid id PK
        varchar email UK "lower case"
        varchar password_hash "Argon2id with its own salt"
        varchar name
        varchar role "user | admin"
        timestamptz created_at
    }

    USER_SESSIONS {
        uuid id PK "one row per signed-in browser"
        uuid user_id FK
        timestamptz created_at
        timestamptz expires_at
    }

    REFRESH_TOKENS {
        char token_hash PK "SHA-256, works once"
        uuid session_id FK
        timestamptz used_at "null until it is used"
    }

    PASSWORD_RESETS {
        char token_hash PK "SHA-256, works once"
        uuid user_id FK
        timestamptz expires_at
    }
```

**Constraints.** `UNIQUE (channel_connection_id, external_msg_id)` makes channel delivery idempotent; it is scoped to the connection because two phones may use the same SMS identifier. Every analysis references the model version that produced it, so stored results can be reproduced with the same thresholds. An analysis from the web form belongs to a browser session or, after sign-in, to an account. Deleting an analysis deletes its report; deleting a session deletes its refresh tokens.

**Privacy (NFR-06).** The raw message text is not stored: only its SHA-256 hash and a short preview in which links, phone numbers and digits are masked. Passwords, API keys, refresh tokens and reset tokens are stored as hashes. Deleting an account deletes everything that belongs to it.

**Decisions.** Accounts are optional, so `user_id` can be null (FR-06). A session is a row in the database and not only a signed token: deleting the row signs the browser out at once (ADR-006).
