# AI Use Log

This log records how AI tools were used in the project, as required by the Capstone AI Use Statement rule and the university guidelines on generative AI. Every entry states the tool, the purpose, the affected artefacts, and how the author verified the result. The author is responsible for all content and can explain every part of it.

## 1. Summary of entries

| # | Date | Tool | Purpose | Affected artefacts | Author's verification and own contribution |
|---|---|---|---|---|---|
| 1 | 2026-12-19 | Claude (Anthropic) | Literature search assistance and verification of bibliographic metadata (DOIs, publication years, author names, page numbers) and IEEE citation formatting | `docs/literature-review.md`, `docs/existing-systems-comparison.md`, `capstone/pa1/PA1_Report.docx` (References) | Independently selected all primary sources, verified every DOI and link against publisher pages, and wrote the comparative analysis |
| 2 | 2026-12-19 | Claude (Anthropic) | Discovery of publicly available SMS/smishing datasets and verification of their sample sizes, label distributions, and licensing terms | `docs/dataset-plan.md`, `research-local/datasets-research.md` | Inspected the original repositories (Mendeley SMS Phishing, UCI SMS Spam Collection, Smishtank), defined the binary classification task, and authored the labelling guidelines |
| 3 | 2026-12-19 | Claude (Anthropic) | Data cleaning script assistance for anonymising Google Forms survey exports and cross-checking descriptive statistics and response counts | `docs/evidence/survey-responses-anonymised.csv`, `docs/evidence/README.md`, `docs/evidence-of-relevance.md` | Collected the survey responses, manually verified all aggregated percentages against the raw export, and wrote the interpretation of findings |
| 4 | 2026-12-19 | Claude (Anthropic) | Conversion of author-drafted architecture sketches into Mermaid diagram syntax and Python export scripts for SVG/PNG rendering | `diagrams/source/*.md`, `diagrams/exports/*` (incl. `component-diagram...`), `diagrams/export_diagrams.py`, `docs/architecture.md` | Designed the system architecture, defined all components and data flows, and visually verified every rendered diagram |
| 5 | 2026-12-19 | Claude (Anthropic) | Automated consistency check across markdown documentation to flag mismatched endpoint names, threshold values, and metric terminology | `README.md`, `docs/*.md` | Reviewed each flagged discrepancy manually and edited the documentation where necessary |
| 6 | 2026-12 (frontend development) | GitHub Copilot in VS Code | Code completion and boilerplate generation while implementing the React + TypeScript frontend | `src/frontend/` | Architected the frontend structure, reviewed and refactored all generated snippets, wrote and ran Vitest integration tests, and can explain every component |

## 2. Key prompts

### Literature & Dataset Search (entries 1–2)
- *"Help me find peer-reviewed studies from 2020–2026 on SMS phishing (smishing) detection using machine learning and NLP, and format their metadata in IEEE citation style."*
- *"Verify the exact author lists, publication years, and page numbers for these DOIs so there are no bibliographic errors."*
- *"List publicly available datasets for SMS spam and smishing classification along with their class distributions, language coverage, and open-source licenses."*

### Survey Data Processing & Diagram Syntax (entries 3–4)
- *"Write a Python script to strip personal identifiers and timestamps from a Google Forms CSV export and compute summary frequencies for each question."*
- *"Convert this component list and data-flow description into valid Mermaid deployment and sequence diagram syntax."*

### Consistency Check & Frontend Development (entries 5–6)
- *"Compare the API endpoint paths, probability thresholds, and evaluation metrics mentioned across these documentation files and list any inconsistencies."*
- Inline code completions in VS Code (e.g., TypeScript prop interfaces, API client hooks, and form validation handlers).