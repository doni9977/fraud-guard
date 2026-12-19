# ER Diagram (Entity-Relationship)

> Shows the database structure: tables, fields, data types, and relationships between tables.

```mermaid
erDiagram
    USERS {
        uuid id PK "Primary key"
        varchar email UK "Unique email"
        varchar password_hash "bcrypt / Argon2"
        varchar role "user | admin | analyst"
        timestamp created_at "Account creation time"
        timestamp updated_at "Last profile update"
    }

    ANALYSES {
        uuid id PK "Primary key"
        uuid user_id FK "References users.id"
        varchar source "web | sms | telegram"
        string external_msg_id UK
        varchar classification "safe | suspicious | fraudulent"
        decimal confidence "0.00 — 1.00"
        jsonb indicators "Array of risk indicators"
        varchar message_hash "SHA-256 hash (privacy)"
        varchar message_preview "Optional redacted preview"
        integer processing_time_ms "Inference latency"
        timestamp created_at "Analysis timestamp"
    }

    FEEDBACK {
        uuid id PK "Primary key"
        uuid analysis_id FK "References analyses.id"
        uuid user_id FK "References users.id"
        varchar correct_label "User-provided correct label"
        text comment "Optional explanation"
        timestamp created_at "Feedback submission time"
    }

    CHANNEL_CONNECTIONS {
        uuid id PK "Primary key"
        uuid user_id FK "References users.id"
        varchar channel_type "sms | telegram"
        varchar status "active | inactive | pending"
        varchar external_id "Telegram chat_id / phone"
        jsonb metadata "Additional channel config"
        timestamp created_at "Connection time"
        timestamp updated_at "Last status change"
    }

    %% Relationships
    USERS ||--o{ ANALYSES : "submits"
    USERS ||--o{ FEEDBACK : "provides"
    USERS ||--o{ CHANNEL_CONNECTIONS : "connects"
    ANALYSES ||--o{ FEEDBACK : "receives"
```

## Table Descriptions

### `users`
Stores user credentials and roles. Passwords are stored only as hashes (bcrypt or Argon2).

### `analyses`
Central audit log of all analyses. Full message text is **not stored** — only `message_hash` (SHA-256) and an optional `message_preview` (first N characters). This satisfies requirement **NFR-6** (Data Privacy).

### `feedback`
User annotations: agreement/disagreement with the classification, corrected label, and comment. Used for model improvement (active learning).

### `channel_connections`
Links users to external channels (SMS, Telegram). Stores the channel identifier and connection status.

## Relationships (Cardinality)

| Relationship | Type | Description |
|---|---|---|
| `users` → `analyses` | 1 : N | One user can have many analyses |
| `users` → `feedback` | 1 : N | One user can provide many feedback entries |
| `analyses` → `feedback` | 1 : N | One analysis can receive multiple feedback entries |
| `users` → `channel_connections` | 1 : N | One user can connect multiple channels |

## Requirements Traceability

| Table | Requirement |
|---|---|
| users | FR-6: User Registration & Authentication |
| analyses | FR-2, FR-4: Classification + History |
| feedback | FR-7: Feedback Mechanism |
| channel_connections | FR-11: External Message Ingestion |
| message_hash (not full text) | NFR-6: Data Privacy |

`external_msg_id` is filled for SMS and Telegram messages and is unique, so a repeated delivery of the same `message_id` does not create a second analysis. Full message text is not stored, only `message_hash` and an optional short `redacted_preview`.
