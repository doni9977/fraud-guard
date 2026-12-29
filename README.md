# Intelligent Web Platform for Fraud Message Detection

[![Academic Status](https://img.shields.io/badge/Status-Analysis_%26_Design_(Pre--defense_1)-blue.svg)](#current-status--milestones)
[![University Group](https://img.shields.io/badge/Group-SE--2406-emerald.svg)](#project-team--academic-supervision)
[![Go Version](https://img.shields.io/badge/Go-1.27+-00ADD8?logo=go&logoColor=white)](#technologies--tools)
[![Python Version](https://img.shields.io/badge/Python-3.10+-3776AB?logo=python&logoColor=white)](#technologies--tools)
[![React](https://img.shields.io/badge/Frontend-React_%2B_TypeScript-61DAFB?logo=react&logoColor=black)](#technologies--tools)
[![PostgreSQL](https://img.shields.io/badge/Database-PostgreSQL-4169E1?logo=postgresql&logoColor=white)](#technologies--tools)

---

## 1. Executive Summary

**Intelligent Web Platform for Fraud Message Detection** is a diploma project aimed at providing automated, machine learning-driven protection against malicious message campaigns. The web platform accepts messages manually through its interface and also receives messages from two channel adapters developed in the project: an Android SMS app and a Telegram bot. It returns an ML-powered classification verdict, an interpretable confidence score, and an actionable warning.

By decoupling the high-throughput API gateway from the underlying NLP classification engine, the platform delivers near-instant response times while serving end-users, system administrators, and security analysts through an accessible, responsive web interface.

---

## 2. Problem Statement

In recent years, the frequency and sophistication of cyber threats—notably **phishing, smishing (SMS phishing), and social engineering scams**—have escalated dramatically. Fraudulent actors continuously exploit communication channels (instant messengers, SMS gateways, corporate email) using deception techniques that evade basic keyword filters.

Key challenges include:
- **Lack of accessible end-user verification tools**: Everyday internet users receive suspicious messages daily without a simple, immediate way to assess their threat level before clicking malicious links or sharing sensitive data.
- **Cognitive burden and human error**: Social engineering attacks exploit urgency, fear, and curiosity, making manual threat detection difficult even for experienced users.
- **Disjointed enterprise reporting**: Organizations and IT support desks often lack centralized, rapid-triage mechanisms to inspect flagged communication snippets submitted by employees.

This project addresses these issues by developing an accessible, reliable, and intelligent text analysis platform that delivers rapid, objective risk evaluations.

---

## 3. Target Audience

| User Group | Description & Value Proposition |
| :--- | :--- |
| **General Internet Users** | Individuals receiving unsolicited, alarming, or suspicious SMS messages, emails, and messenger texts who need immediate verification without technical overhead. |
| **IT Support & Helpdesk Staff** | First-line technical teams in institutions who require a standardized utility to rapidly evaluate reported messages from end-users. |
| **Organizations & SMEs** | Small-to-medium businesses lacking dedicated cybersecurity teams that seek lightweight, reliable tooling to improve employee awareness and reduce phishing incidence. |

---

## 4. Project Scope

To ensure high model precision and timely engineering execution, strict project boundaries have been established:

### In-Scope
- **Text-based Message Analysis**: Evaluation of textual content entered through the web interface or received through the Telegram bot and the Android SMS app.
- **Three-level Risk Classification**: A binary fraud-probability model whose output is mapped to *Safe*, *Suspicious* or *Fraudulent* (FR-02). Fraud type labels (spam, phishing, impersonation, etc.) are not predicted by the model; they appear only as indicators in the explanation.
- **Explainability & Confidence Scoring**: Providing confidence percentages and indicator signals (e.g., suspicious keywords, deceptive urgency markers, link anomalies).
- **Interactive Web Interface**: A responsive web portal for submitting content and inspecting historical submission insights.
- **RESTful API**: Standardized backend interfaces for submitting analysis requests and fetching classifications.
- **User Accounts**: Optional sign-in that keeps the history on every device and manages connected sources; statistics for administrators.
- **External Channel Adapters**: A normalized ingestion API used by two adapters developed in this project: a Telegram bot and an Android SMS app (prototype, Android only).
- **Risk Notifications**: User-facing warnings for high-risk messages; the system does not delete or block messages.

### Out-of-Scope
- **Non-textual Media Analysis**: Deep learning analysis of images, audio recordings, video files, or raw document attachments (e.g., PDF/DOCX macro analysis).
- **Passive Real-time Network Monitoring**: Deep packet inspection (DPI), direct telco network tapping, or carrier-level background interception.
- **Unauthorized Message Interception**: Hidden monitoring, telecom-level interception, or reading private messages without explicit user consent.

---

## 5. Expected Outcomes & Performance Targets

Upon completion of the diploma project, the platform will deliver:
1. **High Classification Accuracy**: An operational machine learning model achieving a balanced **F1-score $\ge$ 0.85** on benchmark test datasets containing real-world fraud and legitimate messages.
2. **Fast Response**: Server-side analysis within 2 seconds at the 95th percentile for 100 concurrent users (NFR-01, NFR-03).
3. **Transparent Reasoning**: User-facing indicators highlighting the rationale behind flagged texts to raise digital literacy.
4. **End-to-End Deployed Architecture**: Fully cloud-hosted, reproducible services orchestrated via automated continuous integration and continuous deployment (CI/CD).

---

## 6. Technologies & Tools

The system follows a modular microservice-inspired architecture, separating client interaction, core business logic, and machine learning inference:

```
[ User Browser / Client ]    [ SMS App / Telegram Bot ]
           │                         │
           ▼                         ▼
[ React + TypeScript SPA ]    [ Channel Adapters ]
           │                         │
           └──────── HTTPS / REST ────┘
                         ▼
[ Go API Backend (Gin) ] ─────── [ PostgreSQL Database ]
  (Hosted on Render)
           │
           │ Internal HTTP / JSON
           ▼
[ Python ML Service (scikit-learn / NLP) ]
```

| Layer | Technology | Rationale & Responsibilities |
| :--- | :--- | :--- |
| **Frontend** | **React**, **TypeScript** | Type-safe, component-driven UI delivering responsive interaction, real-time validation, and rich visual verdict indicators. Deployed on **Vercel**. |
| **Backend API** | **Go (Gin framework)** | High-concurrency, memory-efficient REST API: rate limiting, accounts (JWT, Argon2id), adapter API keys, risk policy, persistence and calls to the ML service. Deployed on **Render**. |
| **Machine Learning** | **Python (scikit-learn, NLP libraries)** | Specialized service responsible for text normalisation, TF-IDF features, classification (fraud probability) and explanation indicators. Deployed on **Render** (private network). |
| **Database** | **PostgreSQL** | Analysis records without raw message text, model versions with thresholds, user accounts, and channel adapter connections. |
| **CI / CD** | **GitHub Actions** | Automated testing, linting, image building, and continuous deployment workflows. |

---

## 7. Current Status & Milestones

- **Completed**: Pre-defense 1 (analysis and design, tag `pre-defense-1`); PA1 of the Capstone course (tag `pa1`).
- **Current stage**: readiness evaluation (Pre-defense 2, December–January).
- **Done**: requirements, architecture and diagrams, dataset plan, ML model trained on public datasets, ML service, Go backend with PostgreSQL and the ingestion API, user accounts, administrator dashboard, frontend connected to the backend.
- **In progress**: manual relabelling of source spam (`docs/dataset-plan.md`), CI workflow (written, not yet run on GitHub).
- **Next**: Telegram bot adapter and Android SMS app, deployment, mail server for password recovery.

---

## 8. Repository Structure Overview

```text
├── config/
│   └── .env.example          # Template environment variable configuration
├── diagrams/
│   ├── source/               # Editable Mermaid diagram sources
│   └── exports/              # Generated diagram exports
├── docs/                     # Diploma documentation, requirements specs, and academic reports
│   └── postman/              # Postman collection with all endpoints
├── src/
│   ├── frontend/             # React + TypeScript SPA (Vite, Tailwind); can also run on a mock API
│   ├── backend/              # Go REST API (Gin, PostgreSQL, embedded migrations, OpenAPI)
│   └── ml/                   # Python: datasets, training, evaluation and inference service
├── scripts/dev.ps1           # Starts the whole platform on Windows
├── docker-compose.yml        # Database, ML service and backend in Docker
├── .gitignore                # Comprehensive Git ignore rules for Go, Python, Node.js, and OS files
└── README.md                 # Project documentation and repository entry point
```

---

## 9. Project Team & Academic Supervision

### Student Developer (Group SE-2406)
- **Marat Danial Samaluly** — *sole developer (individual project)*
  - **Responsibilities**: all parts of the project — dataset preparation and ML model (Python), Go backend and PostgreSQL, React + TypeScript frontend, CI/CD, deployment, testing and documentation.

> **Team change.** Since 30 October 2026 the project is carried out individually by Marat Danial Samaluly. Abdikasym Nurbakyt Narimanuly took part until then; his earlier contributions are listed in `docs/project-management.md` (Team change record) and remain visible in the Git history.

### Academic Supervisor
- **Konstantin Latuta** — *Project Supervisor & Academic Advisor*

---

## 10. Getting Started & Setup Guide

### Prerequisites
- Go 1.27+, Node.js 20+ and npm, Python 3.10+, PostgreSQL 15+ (or Docker for everything except the frontend)

### 1. Train the model (once)
```powershell
cd src/ml
powershell -ExecutionPolicy Bypass -File run_training.ps1    # Windows; run_training.sh on macOS / Linux
```
The script downloads the datasets, runs the tests and writes `artifacts/model.joblib` and `artifacts/metrics.json`.

### 2. Start the platform
**Windows, one command.** Starts PostgreSQL, the ML service, the backend and the frontend, and opens http://localhost:5173. The first run creates a local database and `config/.env`. Ctrl+C stops everything.
```powershell
powershell -ExecutionPolicy Bypass -File scripts/dev.ps1
```

**Docker.** `POSTGRES_PASSWORD=... APP_DB_PASSWORD=... JWT_SECRET=... docker compose up --build` starts the database, the ML service and the backend; start the frontend as shown below.

**Server with HTTPS.** `docker-compose.prod.yml` adds Caddy, which serves the web application and gets the certificate by itself. Only ports 80 and 443 are open. The settings are described at the top of the file.
```bash
docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d --build
```

**By hand:**
```bash
cd src/ml && uvicorn fraudguard_ml.service:app --port 8000
cd src/backend && DATABASE_URL=postgres://... go run ./cmd/api      # settings: config/.env.example
cd src/frontend && cp .env.example .env && npm ci && npm run dev
```

**Settings** are read from `config/.env` or from environment variables; `config/.env.example` explains them. `JWT_SECRET` signs the access tokens: at least 32 random characters, created by `scripts/dev.ps1`. Password recovery needs a mail server (`SMTP_*`); without one a local backend writes the link to its log.

**Database account.** The backend does not need administrator rights in PostgreSQL. A local database created before this rule is changed once with `scripts/db-limit-rights.ps1`; new ones are set up this way from the start.

**Security log.** The backend writes sign-ins, failed and blocked attempts, password changes and refused access to the dashboard as `msg=security event=...` with the account id and the IP address, without e-mails, passwords or tokens.

**Administrator.** Create an account on the web page, then give it the role in `src/backend`:
```bash
go run ./cmd/api admin grant user@example.com        # "admin revoke" takes it back
```

### 3. Tests
```bash
cd src/ml && pytest
cd src/backend && TEST_DATABASE_URL=postgres://... go test ./...    # without the variable the database tests are skipped
cd src/frontend && npm test && npm run lint && npm run build
```

### API
The contract is `src/backend/internal/api/openapi.yaml`, served at `/api/v1/openapi.yaml`. A Postman collection with all endpoints and tests is in [`docs/postman`](./docs/postman/README.md).

Channel adapters need an API key. A signed-in user creates it on the *Connected Sources* page; a key without an owner is created on the server:
```bash
go run ./cmd/api apikey create telegram "My bot"      # prints the key once; only its hash is stored
go run ./cmd/api apikey revoke <connection id>
```

### Frontend without the backend
`VITE_USE_MOCK=true` in `src/frontend/.env` serves demo answers in the browser. They come from a keyword heuristic, not from the model, and the interface says *Demo mode*.

The frontend follows the Figma screens saved in [`docs/figma`](./docs/figma). Implemented pages: Overview, Analyze Message (with the analyzing state), Analysis Result, Analysis History (search, filters, pagination, CSV export), Connected Sources, API Documentation, Settings & Privacy, sign-in, registration, password recovery, and the administrator dashboard. The interface is available in English, Russian and Kazakh.

What is real and what is not yet:
- **Works now:** analysis by the trained model with indicators and the words behind the result, history stored on the server for a browser or an account, registration, sign-in, password recovery and profile, connected sources with API keys, administrator dashboard, reports of incorrect results, deletion of all stored data, ingestion API with idempotent delivery, rate limiting, notifications for high-risk results, three interface languages.
- **Limited:** the model is trained on English messages only. Messages in Russian and Kazakh are scored by the indicator rules, the interface says so, and the quality of these results has not been measured.
- **Planned:** Telegram bot and Android SMS app (the API and the keys for them exist), Telegram notifications, confirmation of the e-mail address, batch upload.

---

## 11. Links & Documentation

- **Project Documentation**: Available in [`/docs`](./docs)
- **Architecture Diagrams**: Available in [`/diagrams`](./diagrams)
- **Issue & Task Tracking (YouTrack)**: [fg-diploma.youtrack.cloud/projects/DIP](https://fg-diploma.youtrack.cloud/projects/DIP)

### Architecture Diagrams (Pre-Defense 1 Deliverable)

The platform architecture is formally modeled across six diagrams. Editable Mermaid sources are stored in [`diagrams/source`](./diagrams/source) and can be exported to PNG or SVG when presentation files are needed:

| # | Diagram | Description | Source and exports | Requirements |
|---|---|---|---|---|
| 1 | **System Context Diagram** | Platform as one system, people and external systems around it | [Source](./diagrams/source/system-context.md) · [SVG](./diagrams/exports/system-context.svg) · [PNG](./diagrams/exports/system-context.png) | FR-01, FR-05, FR-11, FR-12, NFR-05 |
| 2 | **Use Case Diagram** | Actors and use cases UC-01–UC-11 | [Source](./diagrams/source/use-case.md) · [SVG](./diagrams/exports/use-case.svg) · [PNG](./diagrams/exports/use-case.png) | FR-01–FR-08, FR-11, FR-12 |
| 3 | **Component Diagram** | Frontend, Go, Python, and PostgreSQL components | [Source](./diagrams/source/component-diagram.md) · [SVG](./diagrams/exports/component-diagram.svg) · [PNG](./diagrams/exports/component-diagram.png) | FR-01–FR-08, FR-11, FR-12, NFR-04 |
| 4 | **Data Flow Diagram** | Web and external channel message processing | [Source](./diagrams/source/data-flow.md) · [SVG](./diagrams/exports/data-flow.svg) · [PNG](./diagrams/exports/data-flow.png) | FR-01, FR-02, FR-03, FR-04, FR-11 |
| 5 | **Sequence Diagram** | Request-response flow across services | [Source](./diagrams/source/sequence-diagram.md) · [SVG](./diagrams/exports/sequence-diagram.svg) · [PNG](./diagrams/exports/sequence-diagram.png) | FR-01, FR-02, FR-03, FR-04, NFR-01 |
| 6 | **ER Diagram** | PostgreSQL entities, relationships, and privacy fields | [Source](./diagrams/source/er-diagram.md) · [SVG](./diagrams/exports/er-diagram.svg) · [PNG](./diagrams/exports/er-diagram.png) | FR-02, FR-04, FR-06, FR-07, FR-11, NFR-06 |
