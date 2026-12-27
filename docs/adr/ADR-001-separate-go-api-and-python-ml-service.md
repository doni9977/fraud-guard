# ADR-001: Separate Go API and Python ML service

- **Status:** Accepted (December 2026)
- **Drivers:** NFR-01 (p95 ≤ 2 s), NFR-03 (100 concurrent users), NFR-04 (rate limiting), FR-05 (public API), FR-11 (ingestion); maintainability by one developer.

## Context
The platform needs an HTTP API that handles validation, rate limits, API keys, persistence and channel ingestion, and an ML component that uses the Python ecosystem (scikit-learn).

## Options
1. **One Python FastAPI service** for API and model. + one language, fewer deployments. − API concerns and model reloads share one process; Python concurrency is weaker for many simultaneous requests.
2. **Go API + Python ML service (REST/JSON).** + clear contract, the model can be retrained and redeployed without touching the API; Go handles concurrency and rate limiting cheaply. − two services, a network hop, two languages.
3. **Node.js API + Python ML service.** Similar to option 2, but the developer's Go experience is higher and Go has a smaller memory footprint on free hosting.

## Decision
Option 2. The contract is fixed in `src/ml/README.md` (`POST /predict`, `GET /healthz`).

## Consequences
- One extra internal call per analysis; the ML client uses a 3 s timeout and one retry (sequence diagram).
- Two Docker images and two deployments; covered by Docker Compose and CI (T12).
- Contract tests are needed on both sides (risk R3).
