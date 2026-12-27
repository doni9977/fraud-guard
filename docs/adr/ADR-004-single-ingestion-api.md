# ADR-004: One normalized ingestion API for all channel adapters

- **Status:** Accepted (December 2026)
- **Drivers:** FR-11 (ingestion), FR-12 (warning), R8 (Android restrictions), R10 (duplicate delivery), independence of the web MVP.

## Context
Two adapters are built: a Telegram bot and an Android SMS app. Each could talk to the backend in its own way.

## Options
1. **Per-channel endpoints** (`/telegram/webhook`, `/sms`). + simple at first. − duplicated validation and idempotency logic; every new channel changes the backend.
2. **One endpoint `POST /api/v1/messages/ingest`** with `{message, source, message_id, received_at}`, an API key per adapter and `UNIQUE(source, external_msg_id)`. + one contract and one set of tests; adapters are thin clients; a test adapter can replace any channel in CI. − adapters must normalise their payloads.
3. **Message broker** (RabbitMQ). + buffering. − extra infrastructure and cost; users expect a synchronous answer.

## Decision
Option 2. The Telegram bot runs as a separate small service with a webhook; the Android app calls the endpoint directly over HTTPS.

## Consequences
- Duplicate delivery returns the stored result (`duplicate: true`) instead of a new record.
- If Android permissions block the SMS app, the same flow is demonstrated with the test adapter (R8).
