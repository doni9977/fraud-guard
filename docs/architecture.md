# System Architecture

## 1. Overview

The **Intelligent Web Platform for Fraud Message Detection** is engineered using a modern, loosely coupled three-tier architecture comprising a **React Single-Page Application (SPA)** frontend, a high-throughput **Go REST API backend**, and a specialized **Python Machine Learning (ML) service**. Data persistence, audit logging, and feedback storage are managed by a managed **PostgreSQL** relational database.

```
┌────────────────────────────────────────────────────────────────────────┐
│                             PRESENTATION TIER                          │
│        React 18 + TypeScript SPA (Vercel Global Edge Network)          │
└───────────────────────────────────┬────────────────────────────────────┘
                                    │ HTTPS / REST API
┌───────────────────────────────────▼────────────────────────────────────┐
│                         MESSAGE INGESTION TIER                         │
│        Android SMS app · Telegram bot adapter (ingestion API)          │
└───────────────────────────────────┬────────────────────────────────────┘
                                    │ Normalized HTTPS payload
┌───────────────────────────────────▼────────────────────────────────────┐
│                             APPLICATION TIER                           │
│        Go API Backend (Gin Engine, High-Throughput Request Gateway)    │
└───────────────────┬────────────────────────────────┬───────────────────┘
                    │ Internal HTTP / JSON           │ SQL / TLS
┌───────────────────▼────────────────────┐  ┌────────▼───────────────────┐
│              INFERENCE TIER            │  │      PERSISTENCE TIER      │
│  Python ML Service (FastAPI / Sklearn) │  │  PostgreSQL Managed DB     │
└────────────────────────────────────────┘  └────────────────────────────┘
```

### Architectural Principles and Design Goals

1. **Separation of Concerns:** Each tier is strictly bounded by clear functional responsibilities. The frontend focuses entirely on user experience and responsive rendering; the Go backend coordinates business logic, request validation, authentication, and persistence; and the Python ML service encapsulates natural language processing (NLP), model inference, and feature attribution.
2. **Polyglot Service Strategy:** 
   - **Go** is selected for the primary API gateway due to its compiled execution speed, low memory footprint, and native goroutine-based concurrency model, ensuring high throughput and sub-millisecond routing overhead.
   - **Python** is selected for the inference service to leverage the mature, battle-tested scientific computing and NLP ecosystem (`scikit-learn`, `numpy`, `pandas`, `joblib`, and transformer toolkits).
   - **React with TypeScript** guarantees end-to-end type safety, modular component reusability, and deterministic client-side state handling.
3. **Stateless Compute Instances:** Both the Go API and Python ML services operate as stateless HTTP services, delegating persistent state entirely to PostgreSQL. This guarantees trivial horizontal scaling and containerized workload mobility across cloud environments.
4. **Fault Tolerance and Isolation:** Isolation between the ML inference engine and the API gateway ensures that heavy computational spikes or model reload operations do not compromise API responsiveness, user session handling, or historical data retrieval.

---

## 2. System Context Diagram

The system context defines the operational perimeter of the platform, identifying external actors, system boundaries, and primary integration interfaces.

### System Context Description

- **User (Browser):** End users (general internet users, corporate employees, or IT helpdesk staff) access the platform via any modern desktop or mobile browser over an encrypted HTTPS connection.
- **Channel Adapters:** An Android SMS app (reads incoming SMS with the user's permission) and a Telegram bot adapter (receives messages the user forwards) submit messages to the ingestion API with an API key. Both are developed in this project; the web flow works without them.
- **Frontend (React + TypeScript):** Hosted on Vercel's global Content Delivery Network (CDN), serving static assets, managing UI state, validating inputs on the client side, and issuing asynchronous REST API calls.
- **Backend (Go API Server):** Hosted on Render, serving as the central orchestration gateway. It terminates client requests, enforces rate limits, adapter API keys and access tokens, maps the fraud probability to a risk level, communicates with the internal ML service, and records data in PostgreSQL.
- **ML Service (Python Inference Engine):** Hosted on Render as an internal service. It receives pre-validated text payloads, executes NLP preprocessing, feeds features into a trained classification model, computes feature attributions, and returns structured predictions.
- **Trained ML Model Artifact:** Serialized binary artifact (`.pkl` or `.onnx`) containing trained model weights and vectorizer vocabularies, loaded into memory at container boot time.
- **Database (PostgreSQL):** Relational database storing analysis records (without raw message text), model versions with their thresholds, adapter connections, user accounts and reports of incorrect results.
- **Mail Server (SMTP):** Delivers the link for a new password (FR-06). Without one a local backend writes the link to its log.

### Context Diagram

![System context diagram](../diagrams/exports/system-context.png)

Source: [`diagrams/source/system-context.md`](../diagrams/source/system-context.md). The platform is shown as one system; its internal parts are described in the component diagram below.

---

## 3. Use Case Diagram

The platform provides a focused set of functional interactions designed for seamless end-user threat evaluation, explainability inspection, and historical review.

### Primary Actors
- **End User / Client:** Individuals seeking rapid risk evaluation of unsolicited text messages, SMS communications, or suspicious emails.
- **Security Analyst / Administrator:** Privileged operators reviewing aggregate system trends, reviewing false-positive/negative feedback, and monitoring model performance.

### Use Case Diagram

![Use case diagram](../diagrams/exports/use-case.png)

Source: [`diagrams/source/use-case.md`](../diagrams/source/use-case.md).

### Use Case Specifications

| Use Case ID | Name | Actor | Preconditions | Main Success Scenario | Postconditions |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **UC-01** | **Submit Message for Analysis** | End User | Network connection available; UI loaded. | User pastes raw text snippet into `MessageInput`, clicks "Analyze", and awaits verdict. | Request transmitted to backend; analysis pipeline triggered. |
| **UC-02** | **View Result with Explanation** | End User | UC-01 completed successfully. | Interface renders classification verdict (Safe / Suspicious / Fraudulent), risk percentage, and highlighted indicator keywords. | User understands threat level and actionable reasoning behind verdict. |
| **UC-03** | **View Analysis History** | End User, Administrator | Signed-in account or the browser session of a guest. | User navigates to History tab; platform displays paginated list of past queries with timestamps, snippets, and verdicts. | User inspects details or deletes past records. |
| **UC-04** | **Provide Feedback on Classification** | End User, Administrator | Existing analysis record present on screen. | User chooses the correct risk class, optionally providing a comment. | The report is stored in the `feedback` table and appears on the administrator dashboard. |
| **UC-05** | **Access API Documentation** | Integrator | Web browser available. | User opens the API documentation page (`/api-docs` in the web app), generated from the OpenAPI specification. | Caller inspects schema definitions and tests endpoints interactively. |
| **UC-06** | **Ingest Message from a Channel** | Telegram bot adapter, Android SMS app | Adapter has a valid API key; the user forwarded the message or allowed SMS access. | Adapter submits a normalized payload; the backend validates its source and starts the standard analysis pipeline. | The message receives a source-aware analysis record. |
| **UC-07** | **Receive High-Risk Warning** | End User | Analysis completes with a high-risk decision. | The platform displays risk, reasons, and safety advice; an available adapter may return the warning through its channel. | User is warned before opening a link or sharing sensitive data. |
| **UC-08** | **View Analytics Dashboard** | Administrator | Administrator is signed in; the role was given on the server. | Administrator opens the dashboard and sees the number of analyses, share of each risk class, the trend, the model versions and the reports of users. | Administrator sees how the platform is used and how the model behaves. |
| **UC-09** | **Monitor System Health** | Administrator | Services are deployed. | Administrator checks `/healthz` and `/readyz` of the backend and ML service and the uptime monitor. | Failures are noticed and the service is restarted if needed. |
| **UC-10** | **Manage Connected Sources** | End User | User is signed in. | User connects, renames or disconnects a source and sees its status; the API key is shown once. | A record in `channel_connections` is created, updated or revoked. |
| **UC-11** | **Create and Manage an Account** | End User | Network connection available. | User registers or signs in with e-mail and password; the history of this browser moves to the account. The user can change the profile, recover the password and delete the account. | The history is available on every device where the user signs in. |

---

## 4. Component Diagram

The system is decomposed into four discrete functional domains: the Client Presentation Layer, the API Gateway & Orchestration Layer, the Machine Learning Service Layer, and the Relational Persistence Layer.

### 4.1 Frontend (React + TypeScript)
- **`MessageInput` Component:** Interactive input area featuring real-time character counters, text sanitization, validation feedback, and preset demo templates for quick testing.
- **`ResultDisplay` Component:** High-visibility threat dashboard rendering categorical outcome badges (`Safe`, `Suspicious`, `Fraudulent`), the risk of the message in percent with its position on the scale, the confidence of the verdict, and visual highlights of the suspicious phrases.
- **`HistoryList` Component:** Chronological list of past analyses with risk class, source, date and text search. A guest filters the last 50 analyses in the browser; for an account the server filters and pages the whole history.
- **`Account` Pages:** Registration, sign-in, password recovery, profile, connected sources and the administrator dashboard (FR-06, FR-08).
- **`APIClient` Service:** Centralized Fetch-based HTTP client configured with base URL management, timeout handling, JSON serialization, and unified HTTP error dispatching. It keeps the access token in memory and renews it before it expires.

### 4.2 Backend API (Go)
- **`HTTP Router (Gin)`:** High-performance HTTP multiplexer responsible for route registration, parameter binding, CORS configuration, and request logging.
- **`Message Handler`:** Controller layer encapsulating request parsing, schema validation, coordination of calls to the ML Service, and interaction with the database repository.
- **`API Key Check`:** Validates the API key of the Telegram bot adapter and the Android SMS app on the ingestion endpoint. Web analysis needs no account.
- **`Accounts`:** Registration, sign-in, password recovery and profile (FR-06). Passwords are stored as Argon2id hashes. The access token is a JWT for 15 minutes, the refresh token is an `HttpOnly` cookie, and the session is a row in the database, so signing out works at once ([ADR-006](adr/ADR-006-accounts-jwt-and-server-session.md)).
- **`Statistics`:** Totals, risk classes and daily trend for the user's own analyses and, for administrators, for the whole platform with model versions and user reports (FR-08).
- **`ML Client`:** Dedicated internal HTTP client responsible for communicating with the Python ML microservice, featuring automated timeouts, connection pooling, and circuit breaker policies.
- **`Database Repository`:** Data abstraction layer implementing repository patterns for PostgreSQL queries using parameterized SQL or ORM constructs to prevent SQL injection.
- **`Rate Limiter`:** In-memory sliding-window middleware (100 requests in any minute per IP, NFR-4) preventing volumetric request abuse and denial-of-service threats. Registration, sign-in, wrong passwords and recovery messages have lower limits of their own.
- **`Message Ingestion API`:** Protected endpoint accepting normalized payloads from the Android SMS app and the Telegram bot adapter; `(source, message_id)` makes repeated deliveries idempotent.
- **`Risk Policy`:** Maps the fraud probability to Safe / Suspicious / Fraudulent with the thresholds of the current model version and builds the warning, without deleting or blocking the original message.

### 4.3 ML Service (Python)
- **`REST API (FastAPI)`:** Lightweight, asynchronous web framework exposing RESTful endpoints (`POST /predict`, `GET /healthz`). The prediction response contains the fraud probability, the explanation indicators and the model version.
- **`Text Preprocessor`:** Deterministic NLP cleaning module executing unicode normalization, lowercasing, URL/email token replacement (`<URL>`, `<EMAIL>`), punctuation stripping, and whitespace standardization.
- **`Feature Extractor`:** Transformation layer converting cleaned text tokens into mathematical feature matrices using pretrained **TF-IDF vectorizers** (unigrams + bigrams) or dense contextual word representations.
- **`Classifier`:** Binary classifier on TF-IDF features that returns the fraud probability; candidates are Logistic Regression, linear SVM and Random Forest, compared with the keyword-rule and Naive Bayes baselines (see `docs/verification-plan.md`).
- **`Explainer`:** Post-hoc feature attribution engine (utilizing linear coefficient extraction or LIME-inspired token perturbation) computing token-level contribution scores to explain why a message was flagged.

### 4.4 Database (PostgreSQL)
- **`users` Table:** E-mail, name, password hash and role (`user` or `admin`).
- **`user_sessions`, `refresh_tokens`, `password_resets` Tables:** One session per signed-in browser, and one-time tokens stored only as SHA-256 hashes.
- **`model_versions` Table:** Version, algorithm, the two risk thresholds fixed on the validation split, and test metrics; every analysis references the version that produced it.
- **`analyses` Table:** Central audit log recording source metadata, optional redacted previews or hashes, classification verdicts, confidence probabilities, response latency, and associated user IDs. Full private message bodies are not retained by default. `(channel_connection_id, external_msg_id)` is unique, so a repeated delivery from a channel does not create a second record and equal identifiers from two phones do not collide.
- **`feedback` Table:** Human-in-the-loop annotations linked to `analyses`: the corrected class and an optional comment, one current report per analysis.
- **`channel_connections` Table:** One record per adapter instance (the Telegram bot or an installed SMS app): owner, channel type, name, hashed API key, status and last activity.

### Component Diagram

![Component diagram](../diagrams/exports/component-diagram.png)

Source: [`diagrams/source/component-diagram.md`](../diagrams/source/component-diagram.md).

---

## 5. Data Flow

The end-to-end data processing lifecycle is synchronous. The target is server-side processing within 2 seconds at the 95th percentile (NFR-01).

### Step-by-Step Flow Description

1. **Message Submission:** The user inputs an unverified text message into the React `MessageInput` component, or an available SMS/Telegram adapter submits a normalized payload after explicit user action or permission.
2. **Client Validation & Dispatch:** The web `APIClient` or channel adapter validates the payload and transmits an asynchronous HTTP request to the Go backend.
3. **Gateway Verification:** The Go `HTTP Router` applies rate limiting checks. The `Message Handler` validates the incoming JSON body and extracts request metadata (timestamp, client IP).
4. **ML Service Invocation:** The Go `ML Client` serializes the message text and dispatches an internal HTTP `POST /predict` call to the Python ML microservice.
5. **Preprocessing & Feature Extraction:** The Python `Text Preprocessor` cleans and normalizes the text string, removing noise and converting URLs and phone numbers into standardized tokens. The `Feature Extractor` transforms tokens into numerical vectors.
6. **Inference & Explainability:** The `Classifier` computes the fraud probability $P_{\text{fraud}}$, which is mapped to *Safe*, *Suspicious* or *Fraudulent* by the thresholds in FR-02. The `Explainer` determines the top $k$ tokens that exerted the strongest influence on the score and adds rule-based indicators (urgency, suspicious link, request for codes or money).
7. **Inference Response:** The Python ML service returns the fraud probability, the indicators, the top model terms and the model version. It does not assign the risk level.
8. **Risk Decision:** The Go backend maps the probability to a risk level with the thresholds of that model version and builds the warning for Fraudulent results.
9. **Data Persistence:** The Go backend's `DB Repository` executes a SQL `INSERT` into the `analyses` table in PostgreSQL, recording the message hash, verdict, risk level, indicators and metadata. The raw message text is not stored (NFR-06).
10. **Channel Warning:** For messages from the Telegram bot or the SMS app, the adapter shows the warning as a bot reply or a phone notification.
11. **Client Response:** The Go backend packages the analysis result into a standard HTTP 200 JSON response and delivers it to the React frontend.
12. **Visual Result Rendering:** The React `ResultDisplay` component renders the threat badge, risk scale, and highlighted keywords for the user.

### Data Flow and Sequence Diagrams

![Data flow: analysing a message](../diagrams/exports/data-flow.png)

![Data flow: preparing the model](../diagrams/exports/data-flow-model-pipeline.png)

![Sequence: web analysis](../diagrams/exports/sequence-diagram.png)

![Sequence: channel ingestion](../diagrams/exports/sequence-diagram-ingest.png)

Sources: [`diagrams/source/data-flow.md`](../diagrams/source/data-flow.md), [`diagrams/source/sequence-diagram.md`](../diagrams/source/sequence-diagram.md). The web form calls `POST /api/v1/analyze`; external channels call `POST /api/v1/messages/ingest`.

---

## 6. Technology Stack Summary

The chosen technology stack balances performance, developer velocity, type safety, and analytical capabilities across all layers of the platform:

| Tier / Domain | Technology | Version / Library | Architectural Role & Justification |
| :--- | :--- | :--- | :--- |
| **Frontend Framework** | **React** | 18.x | Component-driven UI development, virtual DOM rendering, and mature ecosystem for responsive SPAs. |
| **Frontend Language** | **TypeScript** | 5.x | Static typing for payload contracts, component props, and compile-time defect reduction. |
| **Styling & Icons** | **Tailwind CSS / Lucide** | Latest | Utility-first, responsive CSS design ensuring high visual consistency and dark/light mode support. |
| **Client HTTP** | **Fetch API** | Standard | Promise-based asynchronous HTTP client with unified request/response interceptors. |
| **Backend Language** | **Go (Golang)** | 1.21+ | High-performance compiled language with minimal memory consumption and native lightweight concurrency. |
| **Backend Web Engine** | **Gin Web Framework** | 1.9+ | High-speed HTTP router and middleware engine featuring radix-tree routing and minimal allocations. |
| **Database ORM / Driver**| **pgx / GORM** | Latest | Robust PostgreSQL driver and query builder supporting connection pooling and prepared statements. |
| **Authentication** | **golang-jwt, x/crypto (Argon2id)** | v5 / Latest | Signed access tokens and password hashing; both follow published recommendations (RFC 7518, OWASP) instead of own cryptography. |
| **ML Runtime** | **Python** | 3.10+ | Standard ecosystem for machine learning, scientific computing, and natural language processing. |
| **ML Framework** | **FastAPI / Uvicorn** | Latest | Asynchronous, OpenAPI-compliant Python web framework providing rapid JSON serialization. |
| **ML / NLP Libraries** | **scikit-learn, NumPy** | Latest | Optimized text vectorization (TF-IDF), classification pipelines, and statistical model evaluation. |
| **Model Serialization** | **Joblib / ONNX** | Standard | Compact, high-speed binary model persistence format for low-latency memory loading. |
| **Relational Database** | **PostgreSQL** | 15+ | Enterprise-grade ACID-compliant SQL database for reliable transactional persistence and JSONB querying. |
| **Frontend Hosting** | **Vercel** | Cloud Platform | Global CDN edge network with zero-configuration deployments and automated SSL certificate provisioning. |
| **Backend & ML Hosting**| **Render** | Cloud Platform | Managed cloud application platform offering native Docker container execution, health checks, and log streaming. |
| **CI / CD Automation** | **GitHub Actions** | Workflows | Continuous Integration pipelines for linting, automated testing, container building, and deployment triggering. |

---

## 7. Deployment Architecture

The production environment adopts a decoupled cloud deployment model across specialized platforms, optimizing cost, operational overhead, and latency.

![Deployment diagram](../diagrams/exports/deployment.png)

Source: [`diagrams/source/deployment.md`](../diagrams/source/deployment.md).

### Key Deployment Characteristics

1. **Frontend Hosting (Vercel):** The React SPA is built as an optimized static bundle and distributed across Vercel's global Edge Network. This guarantees rapid initial load times worldwide, automated preview deployments for pull requests, and automated SSL/TLS management.
2. **Backend Gateway (Render):** The Go API backend is packaged as a lightweight, multi-stage Docker image and deployed on Render. Render manages automated health checks, rolling zero-downtime updates, and TLS termination.
3. **ML Inference Service (Render Private Service):** The Python ML service is packaged as a Python-slim container and deployed within Render's private service perimeter. It is accessible solely by the Go backend via private service mesh hostnames (e.g., `http://ml-service:8000`), protecting inference endpoints from public internet exposure.
4. **Managed Database (PostgreSQL):** A managed PostgreSQL instance with encryption at rest; backup options depend on the hosting plan. All database connections from the Go backend use SSL (`sslmode=require`).
5. **One Site for the Web Application and the API:** The browser sends the sign-in cookie only when both are on one site, so `*.vercel.app` together with `*.onrender.com` is not enough. Either they get two subdomains of one domain, or Vercel passes `/api/v1/*` to the backend (rewrite); all other addresses return `index.html`. The addresses of a proxy in front of the backend go into `TRUSTED_PROXIES`, otherwise all users share one request limit.
6. **Configuration Management:** Environment-specific secrets (database connection strings, `JWT_SECRET`, the mail server password, adapter API keys, the Telegram bot token) are injected at runtime via encrypted environment variables, strictly adhering to Twelve-Factor App methodology.

---

> [!NOTE]
> Editable diagram sources are in [`diagrams/source`](../diagrams/source), PNG and SVG exports in [`diagrams/exports`](../diagrams/exports). Each source file also explains the purpose of the diagram, the design decisions, alternatives and limitations. The ER diagram is in [`diagrams/source/er-diagram.md`](../diagrams/source/er-diagram.md). Exports are regenerated with `python diagrams/export_diagrams.py`.
