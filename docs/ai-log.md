# AI Use Log

This log documents how generative AI tools were used across the capstone project in accordance with the AI Use Statement policy. Usage intensity varied by stage: in entries 1–7 AI supported literature/dataset checks, formatting, diagram syntax, and editorial review; in entries 8–11 AI assisted with initial scaffolding, architectural/API checklists, draft documentation, and boilerplate/test templates under author-defined design, testing, and acceptance. The author retains full responsibility for all submitted artefacts and can explain the system design and implementation.

## 1. Summary of entries

| # | Date | Tool | Purpose (Author-Directed Assistance) | Affected artefacts | Author's contribution and verification |
|---|---|---|---|---|---|
| 1 | 2026-12-19 | Claude (Anthropic) | Assistive keyword expansion during author-led literature search, verification of bibliographic metadata (DOIs, publication years, page numbers), and IEEE citation formatting | `docs/literature-review.md`, `docs/existing-systems-comparison.md`, `capstone/pa1/PA1_Report.docx` (References) | Defined inclusion criteria, independently selected primary sources, cross-checked DOIs against publisher pages, and authored the comparative synthesis |
| 2 | 2026-12-19 | Claude (Anthropic) | Cross-referencing publicly available SMS/smishing dataset metadata (sample sizes, class ratios, licensing terms) for repositories identified by the author | `docs/dataset-plan.md`, `research-local/datasets-research.md` | Inspected source repositories (Mendeley SMS Phishing, UCI SMS Spam Collection, Smishtank), defined the binary framing, and wrote annotation rules |
| 3 | 2026-12-19 | Claude (Anthropic) | Syntax assistance for a Python anonymisation and aggregation script based on the author's data-cleaning rules | `docs/evidence/survey-responses-anonymised.csv`, `docs/evidence/README.md`, `docs/evidence-of-relevance.md` | Administered the survey, set anonymisation rules, reconciled aggregated figures against raw exports, and wrote the findings |
| 4 | 2026-12-19 | Claude (Anthropic) | Conversion of author-drafted architectural sketches into Mermaid syntax and batch export scripts | `diagrams/source/*.md`, `diagrams/exports/*`, `diagrams/export_diagrams.py`, `docs/architecture.md` | Designed the architecture, service boundaries, and data flows; visually verified rendered diagrams |
| 5 | 2026-12-19 | Claude (Anthropic) | Automated consistency pass across Markdown docs to flag drift in endpoints, thresholds, and metric names | `README.md`, `docs/*.md` | Authored the documentation, triaged flagged discrepancies, and manually applied edits |
| 6 | 2026-12 | GitHub Copilot in VS Code | Inline code completion for boilerplate and TypeScript types during frontend implementation | `src/frontend/` | Designed component hierarchy and state, reviewed/refactored suggestions, and verified behaviour with Vitest tests |
| 7 | 2026-12-19 – 2026-12-20 | Claude (Anthropic) | Structural and editorial refinement of author-drafted research questions, interview guide, and AI Use Statement | `docs/verification-plan.md`, `docs/project-proposal.md`, `docs/charter.md`, `docs/evidence/interviews/interview-guide.md`, PA1 sections 1.4, 2, and 7 | Formulated assumptions A1–A5, hypotheses, decision rules, and respondent selection; led validation planning |
| 8 | 2026-12-21 – 2026-12-22 | Claude (Anthropic) | Drafting PA2 artefacts from author-set scope: ML baseline/POC scaffolding and tests (`src/ml/`), schedule/PERT drafts, risk register, SRS updates, ADRs, and report draft (with web-checked pricing/regulatory references) | `src/ml/`, `docs/project-plan.md`, `docs/risk-register.md`, `docs/requirements.md`, `docs/standards-check.md`, `docs/adr/`, `docs/supervisor-feedback.md`, `capstone/pa2/` | Set stack, fraud definition, dataset choices, MoSCoW priorities, and mobile scope; reviewed drafts, aligned estimates with capacity, and verified cited references |
| 9 | 2026-12-26 – 2026-12-27 | Claude Code (Anthropic) | Architecture and implementation consultation following author-led development: checklist for auth flows (JWT, Argon2id, recovery), REST endpoint structure (auth, ingestion, stats, admin), edge-case review for short inputs, and boilerplate/test templates | `src/ml/`, `src/backend/`, `src/frontend/`, `.github/workflows/`, `docker-compose.yml`, `scripts/`, `docs/postman/`, `docs/adr/ADR-006*`, `diagrams/`, related docs | Defined functional and security requirements, consulted on required auth flows and endpoint contracts, implemented and integrated the ML/Go/React services locally, verified all endpoints via Postman and manual QA, identified the short-greeting false positive that motivated the language check, and reviewed/merged PR #16 |
| 10 | 2026-12-27 | Claude Code (Anthropic) | Consolidation edits for the PA2 package, sprint/risk updates, PR #16 summary, and log formatting | `capstone/pa2/`, `docs/project-plan.md`, `docs/risk-register.md`, `docs/ai-log.md`, `docs/` | Audited final numbers, risk ratings, and consistency across PA2 deliverables prior to submission |
| 11 | 2026-12-27 | Claude Code (Anthropic) | Drafting structure, earned-value calculations, and burndown chart generation for the MTR progress package based on author-provided sprint status and metrics| `capstone/mtr/`, `docs/project-plan.md` §1.2, `docs/requirements.md` (AT-15), `docs/ai-log.md` | Provided actual effort estimates, executed all automated test suites with coverage checks, verified the demo scenario and YouTrack board state, edited the MTR report, and delivered the midterm demonstration |

## 2. Representative prompts

### Literature & Dataset Metadata Verification (entries 1–2)
- *"Based on these search keywords on machine learning and NLP approaches to SMS phishing (smishing) detection (2020–2026), suggest additional peer-reviewed venues and format the verified references in IEEE style."*
- *"Cross-check the author lists, publication years, and page ranges for these candidate DOIs against standard bibliographic records."*
- *"Summarise the documented class distributions, language coverage, and open-source licensing terms for these benchmark SMS spam and smishing datasets."*

### Data Processing & Architectural Notation (entries 3–4)
- *"Provide a Python script template to remove personally identifiable columns and timestamps from a CSV export and compute descriptive frequency counts per column."*
- *"Translate this author-defined component specification and data-flow outline into valid Mermaid deployment and sequence diagram syntax."*

### Editorial Consistency & Implementation Support (entries 5–6)
- *"Audit these markdown files for terminology inconsistencies across API route names, classification thresholds, and evaluation metric labels."*
- Inline editor completions in VS Code for repetitive TypeScript interfaces, typed API client wrappers, and standard form validation rules.

### Research Protocol & Documentation Alignment (entry 7)
- *"Following my draft notes on assumptions A1–A5 and research hypotheses, suggest clearer academic phrasing and logical grouping for a semi-structured interview guide."*
- *"Review this draft AI Use Statement for clarity, conciseness, and alignment with academic reporting conventions."*

### PA2 Drafting & Scope Alignment (entry 8)
- *"Review the PA2 assignment requirements and draft the initial structure for the report, risk register, and ADRs while keeping my PA1 scope and constraints intact."*

### Implementation, Auth/API Consultation & Packaging (entries 9–11)
- *"Inspect the repository, wire up dataset retrieval and training/evaluation for D1–D3, and connect the ML service, Go backend, and frontend locally."*
- *"Explain how the risk score is computed and why a short greeting received a high score; propose a guard/check for out-of-distribution or short inputs."*
- *"What security components and flows are needed to add user authentication (token handling, password hashing, account recovery), and which REST endpoints are required across auth, ingestion, statistics, and admin management?"*