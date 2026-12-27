# ADR-005: Store a hash and a masked preview instead of the raw message

- **Status:** Accepted (December 2026)
- **Drivers:** NFR-06 (privacy), FR-04 (history), Law of the Republic of Kazakhstan No. 94-V "On Personal Data and Their Protection" (`docs/standards-check.md`), risk R7.

## Context
Messages can contain names, phone numbers, links and codes. History must still show users what was checked.

## Options
1. **Store the full text.** + easy history and retraining. − personal data at rest; legal and security exposure.
2. **Store nothing.** + no exposure. − no history (FR-04) and no duplicate detection.
3. **Store SHA-256 hash + first 80 characters with links, phone numbers and digits masked.** + history and duplicate detection work; little personal data. − the original text cannot be shown again or reused for training without new consent.

## Decision
Option 3. Logs never contain message text.

## Consequences
- Retraining uses only public datasets and texts that users explicitly donate (future work).
- A persistence test checks that no raw text is written to the database (AT-11).
