# Standards Check

Purpose: show where international and national requirements apply to this project and how they were used. The standards are applied selectively; their text is not copied.

## 1. ISO/IEC/IEEE 29148:2018 — Requirements engineering

Applied to `docs/requirements.md` (SRS). The standard lists characteristics of an individual requirement and of a set of requirements. The table shows how each characteristic is checked here, with examples.

| Characteristic | How it is applied | Example | Status |
|---|---|---|---|
| Necessary | Every Must/Should requirement traces to the problem, the survey or a committee comment | FR-03 (explanation) ← survey: 45% find identification difficult | Applied |
| Unambiguous | Fixed terms: "fraud", "risk level", "indicator" defined in `docs/dataset-plan.md` and the SRS | FR-02: three levels derived from P(fraud) with thresholds | Applied |
| Singular | One capability per requirement; ingestion (FR-11) and warning (FR-12) are separate | — | Applied |
| Verifiable | Each requirement has acceptance criteria and an acceptance test ID (AT-xx) | FR-03 → AT-04: every indicator is a fragment of the input | Applied |
| Feasible | Checked against the effort estimate and risks | Could requirements excluded from the plan (`docs/project-plan.md`) | Applied |
| Correct / conforming | Reviewed after the committee feedback (e.g., FR-03 "at least 3 indicators" replaced) | — | Applied |
| Set: consistent | Cross-document check of IDs, endpoints, thresholds (December 2026) | One endpoint name in all documents | Applied |
| Set: complete | Functional, quality (NFR) and constraint requirements; out-of-scope list | — | Partly: usability targets confirmed only after interviews |
| Prioritised | MoSCoW priority and a ranked product backlog | `docs/requirements.md`, section 7 | Applied |

Not applied: the full SRS document outline of the standard (the project keeps a lighter structure: purpose, scope, FR, NFR, priorities, traceability, acceptance tests).

## 2. ISO/IEC/IEEE 42010:2022 — Architecture description

Applied to `docs/architecture.md`, `diagrams/` and `docs/adr/`.

| Concept | In this project |
|---|---|
| Stakeholders | End users, IT support staff, small businesses, administrator, integrator, supervisor, committee (`docs/charter.md`) |
| Concerns | Detection quality, explainability, latency, privacy of message text, channel integration, cost of hosting, maintainability by one developer |
| Viewpoints → views | Context viewpoint → system context diagram; functional → use case diagram; structural → component diagram; deployment → deployment diagram; behavioural → sequence and data flow diagrams; information → ER diagram |
| Concern → view mapping | Privacy → ER diagram (no raw text, hashes) and data flow; latency → sequence (timeouts) and deployment; integration → component and sequence (ingestion) |
| Correspondences | Requirement IDs, endpoint names and component names are the same in SRS, diagrams and code (`src/ml`) |
| Rationale | Architecture decision records in `docs/adr/` with alternatives and trade-offs |

Not applied: a formal viewpoint library and architecture framework; the description uses the diagram types required by the course.

## 3. National requirements (Republic of Kazakhstan)

| Act | Why it applies | How it is addressed | Status |
|---|---|---|---|
| Law of the Republic of Kazakhstan No. 94-V of 21 May 2013 "On Personal Data and Their Protection" | Messages may contain names, phone numbers or card fragments; the Telegram bot and the SMS app process messages of users; accounts store an e-mail address and a name | Explicit user action or consent before processing (FR-11, Android permission screen); raw text not stored, masked preview and hash only (NFR-06); purpose limitation (analysis only); API keys and passwords hashed; an account is optional and its owner can delete it with all data; personal data excluded from the repository and survey export | Applied in the design; to be confirmed with the supervisor |
| Requirements for automated processing and protection of electronic resources with personal data (Articles 19-1, 20–23 of the same law) | The platform stores analysis records in a database | TLS for all connections (NFR-05), access to the database only from the backend, no personal data in logs | Applied in the design |

The list of national requirements must be agreed with the supervisor (PA2 requirement). The request was sent; the answer will be recorded in `docs/supervisor-feedback.md`. Possible additions to discuss: national information security standards (ST RK ISO/IEC 27001) if the platform is used by an organisation.

## 4. Sources

- ISO/IEC/IEEE 29148:2018, *Systems and software engineering — Life cycle processes — Requirements engineering*.
- ISO/IEC/IEEE 42010:2022, *Software, systems and enterprise — Architecture description*.
- Law of the Republic of Kazakhstan of 21 May 2013 No. 94-V "On Personal Data and Their Protection", https://adilet.zan.kz/rus/docs/Z1300000094
