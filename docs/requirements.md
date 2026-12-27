# Requirements Specification

## 1. Introduction

### 1.1 Purpose of the Platform
The **Intelligent Web Platform for Analysis, Detection, and Prevention of Fraudulent Messages Using Machine Learning Methods** is an academic and applied software engineering project designed to address the increasing threat of digital communication fraud. With phishing, smishing (SMS phishing), and social engineering schemes escalating across instant messengers and electronic mail, individuals and organizations face critical security vulnerabilities. 

The primary purpose of the platform is to provide an accessible, explainable, and high-throughput automated classification system. It accepts text through the web interface and through a normalized ingestion API used by an Android SMS app and a Telegram bot. The platform evaluates risk levels (Safe, Suspicious, Fraudulent), calculates confidence metrics, visualizes indicators, and provides an actionable warning for high-risk messages. Both adapters are developed in this project; the core web MVP does not depend on them.

### 1.2 Scope of this Document
This Software Requirements Specification (SRS) defines the complete baseline of functional and non-functional requirements for the platform. It establishes the technical criteria against which the system will be designed, implemented, evaluated, and verified. The scope encompasses:
- End-user web interactions and submission interfaces.
- Machine learning inference and model explainability pipelines.
- RESTful API architectures and security protocols.
- Performance, availability, scalability, privacy, and maintainability standards.
- Verification strategies and issue traceability.

### 1.3 Target Audience and Document Conventions
This document is authored for academic supervisors, software engineers, machine learning specialists, quality assurance personnel, and system evaluators. In accordance with standard systems engineering conventions:
- **Must** denotes mandatory, non-negotiable capabilities essential for the core minimal viable product (MVP).
- **Should** denotes high-priority features that significantly enrich platform utility and should be included unless strictly constrained by project timelines.
- **Could** denotes desirable, complementary enhancements that may be incorporated if developmental resources permit.

---

## 2. Functional Requirements

The functional requirements define the specific operational behaviors, automated services, user interactions, and data transformations provided by the platform.

### 2.1 Functional Requirements Matrix

| ID | Requirement | Description | Priority | Acceptance Criteria |
| :--- | :--- | :--- | :---: | :--- |
| **FR-01** | Message Submission | User can paste or type a text message and submit it for analysis via the user interface. | **Must** | 1. Text input field accepts between 1 and 10,000 characters.<br>2. Submit button triggers client-side validation and backend dispatch.<br>3. Input sanitization prevents injection attacks while preserving linguistic markers. | AT-01 |
| **FR-02** | ML-Based Classification | System classifies submitted message using a trained machine learning model into risk categories. | **Must** | 1. Classifies message into one of three predefined classes: *Safe*, *Suspicious*, or *Fraudulent*.<br>2. Computes and returns a confidence score normalized between 0% and 100%.<br>3. The class is derived from the model's fraud probability: P < 0.30 → *Safe*, 0.30 ≤ P < 0.70 → *Suspicious*, P ≥ 0.70 → *Fraudulent* (thresholds are tuned on the validation set and documented in the verification plan).<br>4. Server-side processing completes within 2 seconds at the 95th percentile (see NFR-01). | AT-02, AT-03 |
| **FR-03** | Result Explanation | System provides an interpretable explanation detailing why a message was assigned a specific classification. | **Must** | 1. Lists every indicator actually detected in the message (0 to N), each with its category (link, urgency, request for money / credentials / data, impersonation, contact anomaly) and the matching text fragment.<br>2. If no indicator is detected, the result states "No suspicious indicators found" and does not invent reasons.<br>3. For Suspicious and Fraudulent results, shows the top contributing model terms (up to 5) with their direction of influence.<br>4. Every displayed indicator can be traced to the input text; verified by tests on a labelled set of example messages, including messages with no indicators. | AT-04, AT-05 |
| **FR-04** | Analysis History | User can view their previous message analyses within the application interface. | **Should** | 1. Retains and displays the last 50 analyses for the active session or authenticated user profile.<br>2. Displays timestamp, risk classification, confidence score, and truncated snippet for each record. | AT-06 |
| **FR-05** | REST API | Public API endpoint for programmatic message submission and automated analysis. | **Should** | 1. Standardized JSON REST endpoint (`/api/v1/analyze`) accepting payload schema.<br>2. Comprehensive OpenAPI / Swagger 3.0 specification available.<br>3. API key authentication supported with valid credential verification. | AT-07 |
| **FR-06** | User Registration & Authentication | Users can create accounts and authenticate securely to preserve longitudinal analysis history. | **Could** | 1. Email-based registration with password hashing (bcrypt / Argon2).<br>2. JSON Web Token (JWT) based session management and authorization.<br>3. Secure password recovery and profile management workflows. | AT-19 |
| **FR-07** | Feedback Mechanism | Users can report incorrect or contested classifications to support active learning. | **Could** | 1. Interface contains an interactive "Report Misclassification" or rating widget.<br>2. Discrepancy reports and optional corrected labels are securely recorded in the database for continuous model re-training. | AT-20 |
| **FR-08** | Dashboard | Overview of aggregated platform analytics and fraud detection telemetry. | **Could** | 1. Administrative or analytical dashboard visualizing total analyses conducted.<br>2. Real-time metric displays: fraud detection percentage rate, average confidence scores, and historical temporal trends. | AT-21 |
| **FR-09** | Multi-language Input | Accept and classify messages in Russian and Kazakh in addition to the English baseline. | **Could** | 1. Tokenization and feature extraction handle Russian (Cyrillic) and Kazakh (Cyrillic and Latin script variants).<br>2. Precision, recall and F1 are reported separately for each supported language. | — |
| **FR-10** | Batch Analysis | Upload and process multiple messages simultaneously via file batching. | **Could** | 1. File uploader supports CSV and plain TXT file formats containing multiple text entries.<br>2. System executes bulk inference and provides downloadable structured reports (CSV/JSON). | — |
| **FR-11** | External Message Ingestion | Receive normalized messages from the Android SMS app and the Telegram bot through a protected API contract. | **Should** | 1. `POST /api/v1/messages/ingest` accepts message identifier, message text, source channel, received time, and optional sender metadata.<br>2. The same ML pipeline is used for web and external-channel messages.<br>3. Repeated delivery of the same source and message identifier does not create a second analysis (idempotency). | AT-08 |
| **FR-12** | Risk Notification | Warn the user when an analyzed message is classified as high risk. | **Should** | 1. Web results display risk level, reasons, and safety advice.<br>2. The Telegram bot replies with the warning and the Android SMS app shows a phone notification.<br>3. The system does not delete or block the original message. | AT-09 |

---

## 3. Non-Functional Requirements

Non-functional requirements describe quality attributes, performance constraints, architectural criteria, and security guardrails governing the platform.

### 3.1 Non-Functional Requirements Matrix

| ID | Requirement | Category | Acceptance Criteria |
| :--- | :--- | :---: | :--- |
| **NFR-01** | Latency & Response Time | Performance | 1. Server-side processing and ML inference round-trip time $\le$ 2.0 seconds at the 95th percentile under standard operating conditions.<br>2. Time-to-first-byte (TTFB) for static UI assets $\le$ 300 ms. | AT-10 |
| **NFR-02** | High Availability | Availability | 1. Platform system uptime achieves $\ge$ 99.0% availability during standard operational periods.<br>2. Automated health check endpoints (`/healthz`, `/readyz`) enable orchestrator restart and failover. | AT-16 |
| **NFR-03** | Concurrency & Scalability | Scalability | 1. The backend service sustains $\ge$ 100 simultaneous concurrent users without request dropping or connection timeouts.<br>2. Stateless architecture supports horizontal scaling across containerized instances. | AT-10 |
| **NFR-04** | API Rate Limiting | Security | 1. Enforces rate limiting of maximum 100 requests per minute per IP address.<br>2. Returns HTTP status code `429 Too Many Requests` with informative `Retry-After` headers upon threshold breach. | AT-12 |
| **NFR-05** | Transport Layer Security | Security | 1. Mandatory HTTPS enforcement across all endpoints utilizing TLS 1.3 (with TLS 1.2 fallback).<br>2. Automated HTTP to HTTPS redirection and strict HTTP Strict Transport Security (HSTS) headers. | AT-13 |
| **NFR-06** | Data Privacy & Minimized Retention | Privacy | 1. Raw message text is processed only for analysis and is not retained as a permanent record by default.<br>2. History stores only necessary metadata, classification, explanation indicators, source, and an optional short redacted preview or hash; private transcripts and unnecessary PII are not stored.<br>3. External adapters require explicit user permission or action. | AT-11 |
| **NFR-07** | Responsive Web Design | Usability | 1. User interface adapts fluidly across mobile viewports (minimum width 320px), tablet devices, and desktop viewports (up to 4K resolution).<br>2. Touch targets adhere to minimum dimension guidelines ($\ge$ 48x48 px). | AT-14 |
| **NFR-08** | Accessibility Compliance | Usability | 1. Client web application complies with Web Content Accessibility Guidelines (WCAG) 2.1 Level AA standards.<br>2. Semantic HTML5 elements, ARIA attributes, full keyboard navigability, and sufficient color contrast ratios ($\ge 4.5:1$). | AT-14 |
| **NFR-09** | Automated CI/CD Pipeline | Maintainability | 1. Continuous Integration (CI) pipeline executes automated linting, type-checking, and unit test suites on every pull request.<br>2. Continuous Deployment (CD) automates builds and zero-downtime rollouts to staging and production cloud environments upon branch merge. | AT-15 |
| **NFR-10** | Code Quality & Test Coverage | Maintainability | 1. Overall codebase unit and integration test coverage maintains $\ge$ 70%.<br>2. Static analysis linters (e.g., `golangci-lint` for Go, `ESLint` / `TypeScript` compiler for frontend, `flake8` / `pytest` for Python) execute without fatal warnings. | AT-15 |

---

## 4. Requirement Priorities (MoSCoW Prioritization)

The platform requirements are structured according to the industry-standard **MoSCoW** (Must have, Should have, Could have, Won't have) prioritization framework. This categorization balances academic evaluation objectives with practical project execution milestones.

| Must | Should | Could | Won't (this release) |
| :--- | :--- | :--- | :--- |
| FR-01 Submit<br>FR-02 Classify<br>FR-03 Explain<br>NFR-01 to NFR-10 | FR-04 History<br>FR-05 REST API<br>FR-11 Ingestion<br>FR-12 Warning | FR-06 Auth<br>FR-07 Feedback<br>FR-08 Dashboard<br>FR-09 Multilingual<br>FR-10 Batch | OCR of images and audio<br>Telecom-level interception<br>Full mobile product<br>Hidden monitoring |

### 4.1 Must Have (Core MVP Foundation)
The system cannot be considered minimally viable or defensible as a diploma deliverable without these capabilities:
- **FR-01 (Message Submission):** The entry point enabling users to provide raw text for threat assessment.
- **FR-02 (ML-Based Classification):** The core intelligence engine delivering ternary classification (*Safe*, *Suspicious*, *Fraudulent*) with confidence scores within bounded latency.
- **FR-03 (Result Explanation):** The critical differentiator offering interpretable transparency by surfacing the linguistic/structural indicators actually present in the message, or stating that none were found.
- **NFR-01 through NFR-10:** Universal non-functional baselines (sub-2s latency, 99% uptime, 100 concurrent users, rate limiting, HTTPS, privacy-preserving minimized retention of message bodies, responsiveness, WCAG 2.1 AA accessibility, automated CI/CD, and $\ge$ 70% test coverage).

### 4.2 Should Have (High-Value Extensions)
Substantial enhancements critical to fulfilling the full academic and practical scope:
- **FR-04 (Analysis History):** Empowers users to inspect recent evaluations, compare risk assessments, and track suspicious communications over time.
- **FR-05 (REST API):** Enables third-party integration, external script queries, and programmatic testing with OpenAPI specification and API key enforcement.
- **FR-11/FR-12 (Channel Extension):** Provides a common ingestion contract and risk-warning workflow for the Telegram bot and the Android SMS app. The web MVP works without them; a test adapter is used only in automated tests.

### 4.3 Could Have (Desirable Enhancements)
Features that expand user experience and system utility if sprint velocity permits:
- **FR-06 (User Registration / Authentication):** Grants long-term personalized account state and cross-device history persistence via JWT.
- **FR-07 (Feedback Mechanism):** Closes the continuous improvement loop by collecting user verification labels to augment dataset quality.
- **FR-08 (Dashboard):** Visualizes system-wide throughput, threat distribution metrics, and model performance trends.
- **FR-09 (Multi-language Input):** Extends the English baseline to Russian and Kazakh messages, which matter for users in Kazakhstan. Planned after the English model is evaluated.
- **FR-10 (Batch Analysis):** Accommodates bulk CSV/TXT processing for institutional helpdesk or research evaluations.

### 4.4 Won't Have (Explicit Out-of-Scope Items for Current Release)
To prevent scope creep and maintain development focus:
- Binary file, image attachment, or audio stream OCR/parsing.
- Full-scale native mobile products (iOS app, Google Play release, complete background security suite). The Android SMS app is a prototype client of the ingestion API, not a full mobile product.
- Telecom-level SS7 or carrier-grade network packet interception.
- Hidden monitoring of private chats or messages without explicit user action and consent.

---

## 5. Traceability

### 5.1 Project Management Traceability Model
To guarantee that academic goals and software engineering requirements are rigorously implemented, tested, and audited, every functional requirement (FR-01 through FR-12) and non-functional requirement (NFR-01 through NFR-10) is mapped to work items in the team's YouTrack project (DIP).

```
┌─────────────────────────────────┐
│     Requirements Document       │
│      (FR-01..12, NFR-01..10)      │
└────────────────┬────────────────┘
                 │ Traced via task IDs (DIP-n)
                 ▼
┌─────────────────────────────────┐
│         YouTrack Tasks          │
│         (DIP project)           │
└────────────────┬────────────────┘
                 │ Implemented via Branches & Commits
                 ▼
┌─────────────────────────────────┐
│     Source Code & Artifacts     │
│   (Backend, ML Model, Frontend) │
└────────────────┬────────────────┘
                 │ Verified via Automated Test Suites
                 ▼
┌─────────────────────────────────┐
│    Verification & Acceptance    │
│  (Unit, Integration, CI Audits) │
└─────────────────────────────────┘
```

### 5.2 Traceability Mapping Matrix

Task IDs refer to the YouTrack project [DIP](https://fg-diploma.youtrack.cloud/projects/DIP). Requirements marked *backlog* get a task when they are planned.

| Requirement ID | YouTrack Task | Target Architectural Component | Verification Method | Acceptance Test |
| :--- | :--- | :--- | :--- | :--- |
| **FR-01** | DIP-20 | React Frontend (`MessageInput` component) | E2E Browser Testing, Form Validation Tests | AT-01 |
| **FR-02** | DIP-14, DIP-15, DIP-16 | Python ML Service (`fastapi`/`sklearn`) | Classification metrics on the test split | AT-02, AT-03 |
| **FR-03** | DIP-16 | Explainability Module (top-k TF-IDF features + rule-based indicators) | Output Inspection, Indicator Tests | AT-04, AT-05 |
| **FR-04** | DIP-18, DIP-21 | Go Backend & PostgreSQL Schema | Repository Integration Tests | AT-06 |
| **FR-05** | DIP-19 | Go HTTP Router (Gin) & OpenAPI Spec | OpenAPI Contract Tests, Postman Collection | AT-07 |
| **FR-06** | to be created | Go Auth Middleware & JWT Services, account pages (ADR-006) | Security Tests, Token Expiry Unit Tests, Postman Collection | AT-19 |
| **FR-07** | to be created | Feedback endpoint & `feedback` table | Endpoint Integration Tests | AT-20 |
| **FR-08** | to be created | Frontend charts & aggregation API | Aggregation Query Tests | AT-21 |
| **FR-09** | backlog | Multilingual tokenizer & ML pipeline | Per-language Precision/Recall | — |
| **FR-10** | backlog | Batch upload endpoint | Format Validation Tests | — |
| **FR-11** | DIP-22, DIP-24, SMS app task (to be created) | Go Ingestion API, Telegram bot adapter, Android SMS app | Adapter Contract and Idempotency Tests | AT-08 |
| **FR-12** | DIP-19, DIP-20 | Risk Policy and warning UI | High-Risk Warning Integration Tests | AT-09 |
| **NFR-01** | DIP-19 | Go Backend & ML Service | Load Testing (`k6`) | AT-10 |
| **NFR-02** | DIP-17, DIP-23 | Health endpoints, hosting (Render / Vercel) | Uptime Monitoring | AT-16 |
| **NFR-03** | DIP-19 | Stateless Go handlers | Stress Testing with 100+ simulated users | AT-10 |
| **NFR-04** | DIP-19 | Rate Limiter Middleware | Rate Limiter Unit Tests | AT-12 |
| **NFR-05** | DIP-23 | Hosting TLS configuration | TLS and header checks | AT-13 |
| **NFR-06** | DIP-18 | `analyses` table without raw text | Database Persistence Audit | AT-11 |
| **NFR-07** | DIP-20, DIP-21 | Responsive layout | Viewport Emulation, Lighthouse | AT-14 |
| **NFR-08** | DIP-20, DIP-21 | Accessible UI components | axe-core Audit, Keyboard Navigation | AT-14 |
| **NFR-09** | DIP-23 | GitHub Actions Workflows | CI run on every Pull Request | AT-15 |
| **NFR-10** | DIP-23 | Test runners & coverage reports | Coverage report ($\ge 70\%$) | AT-15 |

---

## 6. Acceptance Tests

Each test has an ID (AT-xx), the requirement it verifies, a pass condition and its current status. "Automated" means the test exists in the repository and runs with `npm test` (frontend), `pytest` (`src/ml`) or `go test ./...` (backend). The detailed procedures are in `docs/verification-plan.md`.

| ID | Requirement | Pass condition | Implementation | Status (27 Dec 2026) |
| :--- | :--- | :--- | :--- | :--- |
| AT-01 | FR-01 | Empty or whitespace-only input and input over 10,000 characters are rejected with a message; 1 and 10,000 characters are accepted | `validation.test.ts`; `flows.test.tsx` (Analyze message); `test_service.py::test_validation_errors`; `TestAnalyzeValidation` | Automated |
| AT-02 | FR-02 | Every result is exactly one of Safe / Suspicious / Fraudulent, derived from P(fraud) and the thresholds of the model version | `test_model.py::test_classify_uses_thresholds`; `test_evaluate.py::test_thresholds_are_ordered_and_respect_fpr`; `TestThresholdsOfTheModelDecideTheClass` | Automated |
| AT-03 | FR-02, RQ1 | On the held-out test split: macro F1 ≥ 0.85, FPR ≤ 5%, and F1 better than both baselines (paired bootstrap 95% CI above 0) | `python -m fraudguard_ml.train` → `artifacts/metrics.json` (`rq1_hypothesis_met`) | Partly met: macro F1 0.9769, FPR 0.5%, better than the keyword rules; the difference from Naive Bayes is not significant (`src/ml/README.md`) |
| AT-04 | FR-03 | Every indicator shown is a fragment of the submitted text; a benign message shows "no indicators found" | `test_indicators.py`; `test_service.py::test_benign_message_scores_low_and_has_no_indicators`; `flows.test.tsx` (highlighted evidence) | Automated |
| AT-05 | FR-03 | Top terms are returned for each prediction and point towards the fraud class for fraudulent examples | `test_model.py::test_top_terms_point_towards_fraud`, `::test_top_terms_work_for_calibrated_svm` | Automated |
| AT-06 | FR-04 | A guest sees the last 50 analyses of the browser, an account sees all of its analyses page by page; newest first, with timestamp, risk level and preview; nobody sees the analyses of someone else | `history.test.ts`; `flows.test.tsx` (History); `dashboard.test.tsx` (history of an account); `TestHistoryFilters`, `TestHistoryMovesToTheAccountAndIsPrivate` | Automated |
| AT-07 | FR-05 | Every endpoint is described in the OpenAPI file and its answers match the schema | `TestOpenAPIDescribesEveryRoute`; Postman collection (`docs/postman`) | Automated; on 27 Dec 2026 the answers of the Postman run were also validated against the schema: no differences |
| AT-08 | FR-11 | Valid API key → 200 with a result; missing or wrong key → 401; repeated (source, message_id) → stored result with `duplicate: true` | `TestIngestIsProtectedAndIdempotent`, `TestConcurrentDeliveriesCreateOneAnalysis` | Automated |
| AT-09 | FR-12 | A Fraudulent result shows the warning with reasons in the web UI; the Telegram bot reply contains the warning | `flows.test.tsx` (warning, notifications); `dashboard.test.tsx` (message from a source); bot integration test | Web automated; bot planned (T10) |
| AT-10 | NFR-01, NFR-03 | k6 test with 100 virtual users for 5 min: p95 ≤ 2.0 s, error rate < 1% | `tests/load/analyze.js` | Planned (T14); a preliminary run on one computer met the target (`docs/verification-plan.md` §7) |
| AT-11 | NFR-06 | After analyses through web and ingestion, the database and logs contain no full message text (only hash and masked preview) | `history.test.ts` (preview only); `TestAnalyzeReturnsTheContractAndStoresNoRawText` | Automated |
| AT-12 | NFR-04 | The 101st request in one minute from one IP returns 429 with `Retry-After`; the UI shows a clear message | `TestRateLimitReturns429WithRetryAfter`, `TestRateLimiterWindowSlides`; `flows.test.tsx` (429 handling) | Automated |
| AT-13 | NFR-05 | Deployed URLs redirect HTTP → HTTPS and send HSTS; TLS ≥ 1.2 | Manual check with `curl -I` and an SSL test, recorded in `docs/evidence/` | Planned (T12) |
| AT-14 | NFR-07, NFR-08 | No horizontal scroll at 320 px; axe-core reports no serious or critical violations; all actions reachable by keyboard | axe-core run, keyboard walk-through | Edge, 27 Dec 2026: axe-core reports no WCAG 2.1 A and AA violations on any page, no horizontal scroll at 320 px. Full keyboard walk-through, real phones and other browsers pending |
| AT-15 | NFR-09, NFR-10 | Every pull request runs lint and tests in CI; coverage ≥ 70% per service | GitHub Actions workflows; coverage reports | CI passed on pull requests #16 and #17 and on `main`. Statement coverage measured locally on 27 Dec 2026: ML 75%, backend 83%, frontend 96%; CI does not enforce the target yet |
| AT-16 | NFR-02 | `/healthz` returns 200 with the model version; `/readyz` fails when the model or database is unavailable | `test_service.py::test_healthz_reports_model_version`, `::test_missing_model_returns_503`; `TestMLFailureIs503AndNothingIsStored`; uptime monitor | Automated; monitor after T12 |
| AT-17 | RQ2 | Recall on D3 (Smishtank) is at most 10 percentage points lower than recall on the D1/D2 test split | `artifacts/metrics.json` (`rq2_external`) | Not met: 0.8588 against 0.9825, 12.4 points lower (`src/ml/README.md`) |
| AT-18 | RQ3, FR-03 | In a usability test, at least 4 of 5 participants state the correct reason for a Fraudulent result | Usability test script and notes | Planned (T14) |
| AT-19 | FR-06 | Registration, sign-in, recovery, profile and deletion work; passwords are stored only as Argon2id hashes; expired and forged tokens and closed sessions get 401; refresh and recovery tokens work once | `auth_test.go`; `accounts_test.go`; `account.test.tsx` | Automated |
| AT-20 | FR-07 | The corrected class is stored, one report per analysis; only the owner of the analysis can report it | `TestHistoryFeedbackAndDeletionAreLimitedToTheOwner`, `TestFeedbackValidation`; `flows.test.tsx` (Report dialog) | Automated |
| AT-21 | FR-08 | Totals, risk shares, averages and the daily trend match the stored analyses; the numbers of the whole platform are shown only to an administrator | `TestStatisticsAndAdministratorDashboard`, `TestTrendUsesTheTimeZoneOfTheViewer`; `dashboard.test.tsx` | Automated |

## 7. Prioritised Product Backlog

Order: Must before Should, then by dependency on the critical path (`docs/project-plan.md`). Could items stay in the backlog and get a task only if the Must and Should items are finished before the reserve weeks. Exception: FR-06, FR-07 and FR-08 were implemented in December 2026, before the channel adapters.

| Rank | Backlog item | Requirements | Priority | Task | Estimate (h, PERT E) | Sprint |
| :---: | :--- | :--- | :---: | :---: | :---: | :---: |
| 1 | Prepare D1–D3, relabel source spam, deduplicate, split | FR-02 | Must | T1 | 10.3 | S3 |
| 2 | Train and evaluate models, baselines, thresholds (RQ1, RQ2) | FR-02, FR-03 | Must | T2 | 8.3 | S3 |
| 3 | ML service hardening and Docker image | FR-02, FR-03, NFR-02 | Must | T3 | 5.2 | S3 |
| 4 | Go backend skeleton with health checks | NFR-02, NFR-09 | Must | T4 | 10.3 | S3–S4 |
| 5 | Database schema without raw text | NFR-06 | Must | T5 | 6.3 | S4 |
| 6 | Analyze endpoint with risk policy and rate limit | FR-01, FR-02, FR-05, NFR-01, NFR-04 | Must | T6 | 12.7 | S3–S4 |
| 7 | History endpoint | FR-04, NFR-06 | Should | T7 | 5.2 | S4 |
| 8 | Frontend connected to the real API | FR-01, FR-03, FR-04, FR-12, NFR-07, NFR-08 | Must | T8 | 8.0 | S5 |
| 9 | Docker Compose, CI, deployment | NFR-05, NFR-09, NFR-10 | Must | T12 | 10.7 | S5–S6 |
| 10 | Ingestion API with API keys and idempotency | FR-11 | Should | T9 | 10.3 | S6 |
| 11 | Telegram bot adapter | FR-11, FR-12 | Should | T10 | 12.7 | S6 |
| 12 | Android SMS app prototype | FR-11, FR-12 | Should | T11 | 31.7 | S7–S8 |
| 13 | Integration, load and usability tests | NFR-01, NFR-03, RQ3 | Must | T14 | 12.3 | S8–S9 |
| 14 | Feedback endpoint | FR-07 | Could | — | — | done |
| 15 | Accounts (JWT), sources in the web application, dashboard | FR-06, FR-08 | Could | — | — | done |
| 16 | Russian and Kazakh input | FR-09 | Could | — | — | backlog |
| 17 | Batch analysis | FR-10 | Could | — | — | backlog |

User interviews (T13) and reports (T15) run alongside the backlog; they do not deliver a requirement but feed RQ3 and the requirement review.
