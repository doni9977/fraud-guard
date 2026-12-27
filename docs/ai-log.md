# AI Use Log

This log documents the controlled, supplementary use of generative AI tools throughout the capstone project, in accordance with the Capstone AI Use Statement policy and university guidelines on academic integrity. In all instances, primary conceptualisation, architectural decisions, research design, and analytical conclusions originated from the author. AI tools were utilised strictly as assistive instruments for brainstorming, structural refinement, syntax conversion, and metadata verification following author-led design. The author assumes full responsibility for all submitted artefacts and can independently defend and explain every component of the work.

## 1. Summary of entries

| # | Date | Tool | Purpose (Author-Directed Assistance) | Affected artefacts | Author's original contribution and verification |
|---|---|---|---|---|---|
| 1 | 2026-12-19 | Claude (Anthropic) | Assistive keyword expansion during author-led literature search, verification of bibliographic metadata (DOIs, publication years, page numbers), and IEEE citation formatting | `docs/literature-review.md`, `docs/existing-systems-comparison.md`, `capstone/pa1/PA1_Report.docx` (References) | Defined inclusion criteria, independently selected all primary sources, verified every DOI and bibliographic detail against publisher records, and authored the comparative synthesis |
| 2 | 2026-12-19 | Claude (Anthropic) | Cross-referencing publicly available SMS/smishing dataset metadata (sample sizes, class ratios, licensing terms) based on candidate repositories identified by the author | `docs/dataset-plan.md`, `research-local/datasets-research.md` | Audited the source repositories (Mendeley SMS Phishing, UCI SMS Spam Collection, Smishtank), formulated the binary classification framing, and authored the annotation guidelines |
| 3 | 2026-12-19 | Claude (Anthropic) | Syntax assistance for a Python anonymisation and aggregation script applied to raw survey exports according to the author's data-cleaning specification | `docs/evidence/survey-responses-anonymised.csv`, `docs/evidence/README.md`, `docs/evidence-of-relevance.md` | Designed and administered the survey, defined the anonymisation rules, manually reconciled all aggregated statistics against raw exports, and wrote the analytical interpretation |
| 4 | 2026-12-19 | Claude (Anthropic) | Translation of author-drafted architectural sketches and component specifications into formal Mermaid diagram syntax and batch export scripts | `diagrams/source/*.md`, `diagrams/exports/*` (incl. `component-diagram...`), `diagrams/export_diagrams.py`, `docs/architecture.md` | Conceived the system architecture, defined service boundaries and data flows prior to notation conversion, and visually inspected all rendered diagrams |
| 5 | 2026-12-19 | Claude (Anthropic) | Automated editorial cross-check across markdown documentation to detect naming drift in API endpoints, probability thresholds, and metric labels | `README.md`, `docs/*.md` | Authored the technical documentation, evaluated each flagged editorial discrepancy, and manually applied necessary corrections |
| 6 | 2026-12 | GitHub Copilot in VS Code | Context-aware inline code completion for routine boilerplate and type definitions during author-led frontend implementation | `src/frontend/` | Designed the component hierarchy and state management, reviewed and refactored all suggested snippets, implemented Vitest integration tests, and verified runtime behaviour |
| 7 | 2026-12-19 – 2026-12-20 | Claude (Anthropic) | Post-brainstorming structural refinement of author-formulated research questions, interview protocol wording, and editorial alignment of the AI Use Statement | `docs/verification-plan.md`, `docs/project-proposal.md`, `docs/charter.md`, `docs/evidence/interviews/interview-guide.md`, report sections 1.4, 2, and 7 | Formulated the core assumptions (A1–A5), hypotheses, decision rules, and interview objectives independently; selected respondents and conducted all validation activities |
| 8 | 2026-12-21 – 2026-12-22 | Claude (Anthropic) | PA2 drafts at the author's request: ML proof-of-concept code and its 26 automated tests (`src/ml/`); project plan with PERT estimates; risk register; acceptance tests and prioritised backlog in the SRS; renaming of requirement IDs to FR-01/NFR-01; standards check; ADR-001 … ADR-005; PA2 report draft. Hosting prices in risk R4 and the personal data law were looked up on the web and cited | `src/ml/`, `docs/project-plan.md`, `docs/risk-register.md`, `docs/requirements.md` (§4–7), `docs/standards-check.md`, `docs/adr/`, `docs/supervisor-feedback.md` §7, `capstone/pa2/` | The author set the scope and decisions recorded in the charter and PA1 (stack, fraud definition, datasets, MoSCoW priorities, the Android app). The author must run the tests and the training on the real datasets, check the estimates against his own availability, and be able to explain every file before submission |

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

### PA2 drafting (entry 8)
- Request from the author (translated from Russian): *"Prepare PA2 now without the supervisor's feedback; I will show it to him later."*
- Earlier PA2 request (translated): *"What does PA2 ask me to do?"* — with the assignment file attached.
