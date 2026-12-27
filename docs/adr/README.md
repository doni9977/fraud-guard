# Architecture Decision Records

Format: context → decision drivers (requirements, quality attributes) → options → decision → consequences (trade-offs). Status values: Proposed, Accepted, Superseded.

| ADR | Decision | Status |
|---|---|---|
| [ADR-001](ADR-001-separate-go-api-and-python-ml-service.md) | Separate Go API and Python ML service | Accepted |
| [ADR-002](ADR-002-tfidf-linear-model.md) | TF-IDF + linear classifier as the production model | Accepted |
| [ADR-003](ADR-003-risk-policy-in-backend.md) | ML service returns a probability; the backend applies the risk thresholds | Accepted |
| [ADR-004](ADR-004-single-ingestion-api.md) | One normalized ingestion API with API keys and idempotency for all channel adapters | Accepted |
| [ADR-005](ADR-005-no-raw-message-storage.md) | Store a hash and a masked preview instead of the raw message | Accepted |
| [ADR-006](ADR-006-accounts-jwt-and-server-session.md) | Accounts with a short access token (JWT) and a server-side session | Accepted |
