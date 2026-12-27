# Project Plan (Weeks 3–10)

Individual project of Marat Danial Samaluly (since 30 October 2026). Course: Capstone Project, 10 weeks. Week numbers follow the Moodle course page; dates assume Week 3 = 21–27 December 2026 and must be adjusted if the course calendar changes. Baseline: 22 December 2026. **Last update: 27 December 2026** (status in section 1.1, revised sprints in section 3).

## 1. Effort estimate (three-point / PERT)

E = (O + 4M + P) / 6, SD = (P − O) / 6, in hours. Tasks map to YouTrack (project DIP).

| ID | Task | YouTrack | O | M | P | E | SD | Depends on |
|---|---|---|---:|---:|---:|---:|---:|---|
| T1 | Dataset: download D1–D3, checksums, deduplication, relabel source spam, agreement check | DIP-14 | 6 | 10 | 16 | 10.3 | 1.7 | – |
| T2 | ML training and evaluation on real data; RQ1/RQ2 report | DIP-15 | 4 | 8 | 14 | 8.3 | 1.7 | T1 |
| T3 | ML service hardening and Docker image | DIP-16 | 3 | 5 | 8 | 5.2 | 0.8 | T2 |
| T4 | Go backend skeleton: config, health, logging, CORS | DIP-17 | 6 | 10 | 16 | 10.3 | 1.7 | – |
| T5 | PostgreSQL schema and migrations | DIP-18 | 4 | 6 | 10 | 6.3 | 1.0 | T4 |
| T6 | `POST /api/v1/analyze`: ML client, risk policy, rate limit | DIP-19 | 8 | 12 | 20 | 12.7 | 2.0 | T3, T5 |
| T7 | `GET /api/v1/analyses` (history, FR-04) | DIP-21 | 3 | 5 | 8 | 5.2 | 0.8 | T5 |
| T8 | Frontend connected to the real API | DIP-20, DIP-21 | 4 | 8 | 12 | 8.0 | 1.3 | T6, T7 |
| T9 | Ingestion API: API keys, idempotency, test adapter | DIP-22 | 6 | 10 | 16 | 10.3 | 1.7 | T6 |
| T10 | Telegram bot adapter | DIP-24 | 8 | 12 | 20 | 12.7 | 2.0 | T9 |
| T11 | Android SMS app prototype | new task | 20 | 30 | 50 | 31.7 | 5.0 | T9 |
| T12 | Docker Compose, CI, deployment (Render, Vercel) | DIP-23 | 6 | 10 | 18 | 10.7 | 2.0 | T3, T6 |
| T13 | User interviews (3–5) and analysis | DIP-8 | 6 | 8 | 12 | 8.3 | 1.0 | – |
| T14 | Integration, load (k6) and usability tests (RQ3) | DIP-10 | 8 | 12 | 18 | 12.3 | 1.7 | T8, T10, T12 |
| T15 | Reports (PA, MTR), thesis chapters, final documentation | DIP-13 | 20 | 30 | 40 | 30.0 | 3.3 | all |
| | **Total** | | | | | **182.3** | **8.2** | |

- **Contingency:** +15% for unknown work → **≈ 210 h**.
- **Capacity:** one developer, about 25 h per week for 8 weeks (Weeks 3–10) → **≈ 200 h**. The expected effort fits; the contingency does not fully fit, so the Could requirements (FR-06 to FR-10) and the DistilBERT comparison were left out of the baseline plan. FR-06 to FR-08 were nevertheless built in sprint S3 (section 1.1).
- **Already done before this plan:** requirements, architecture and diagrams, dataset plan, frontend with a mock API, ML proof of concept (`src/ml`, 26 tests). These hours are not included above.

### 1.1 Status on 27 December 2026

The estimates above are the baseline and are not changed afterwards. Status is taken from the repository (pull request #16); working hours were not recorded, so no actual hours are given here.

| Task | Status | What is left | Remaining E (h) |
|---|---|---|---:|
| T1 | Partly done | Relabelling of source spam and the agreement check; D1–D3 are downloaded, deduplicated and split | 5 |
| T2 | Done | Model trained; RQ1 partly confirmed, RQ2 not confirmed (`src/ml/README.md`) | – |
| T3–T8 | Done | ML service, Go API, PostgreSQL, history, frontend on the real API | – |
| T9 | Done | Ingestion API with API keys and idempotency; tests act as the adapter | – |
| T10 | Not started | Telegram bot adapter | 12.7 |
| T11 | Not started | Android SMS app prototype | 31.7 |
| T12 | Partly done | Docker Compose and CI are done; deployment to Render and Vercel | 4 |
| T13 | Not started | Interview guide is ready; no interview notes yet | 8.3 |
| T14 | Not started | Load test on staging, integration and usability tests | 12.3 |
| T15 | In progress | Reports, thesis, documentation | 30 |
| | **Remaining** | | **≈ 104** |

- **Scope change:** accounts (FR-06), feedback (FR-07) and the dashboard (FR-08) were outside the baseline and are finished. The change still has to be agreed with the supervisor (risk R6).
- **Capacity:** 7 weeks × 25 h ≈ 175 h against ≈ 104 h, so about 70 h are a reserve for risks and for Russian and Kazakh messages (FR-09).

### 1.2 Earned value at the end of S3

Planned value 26.3 h, earned value 78.3 h (T2–T9, T1 without relabelling, T12 without deployment), schedule variance +52.0 h. FR-06 to FR-08 are not counted. Most of the code was generated with an AI tool, so this velocity is not used as a forecast. Method, burndown chart and cost variance: `capstone/mtr/MTR_Report.docx`, data: `capstone/mtr/burndown.csv`.

## 2. Milestones

| Milestone | Week | Date | Content | Evidence | Status (27 Dec 2026) |
|---|---|---|---|---|---|
| M1 PA1 | 2 | 20 Dec 2026 | Problem definition, related work | tag `pa1` | Done |
| M2 PA2 + MTR | 3 | 27 Dec 2026 | Plan, SRS, design, ML proof of concept; prototype demonstration (≥ 25% of the project) | tag `pa2`, tag `mtr`, demo | PA2 tagged; MTR report ready |
| M3 Core backend | 4 | 3 Jan 2027 | `POST /api/v1/analyze` end to end with PostgreSQL | API tests pass | Reached early (27 Dec) |
| M4 Web MVP | 5 | 10 Jan 2027 | Frontend on the real API, history, CI | MVP demo (FR-01 to FR-05) | Works locally, CI passed (PR #16); not deployed yet |
| M5 Channels | 7 | 24 Jan 2027 | Ingestion API, Telegram bot, staging deployment | integration tests | Ingestion API done; bot and staging open |
| M6 SMS app | 8 | 31 Jan 2027 | Android SMS app prototype on a real device | demo video, tests | Open |
| M7 Evaluation | 9 | 7 Feb 2027 | Load test, usability test (RQ3), model report (RQ1, RQ2) | `verification-plan.md` results | RQ1 and RQ2 answered; RQ3 and staging load test open |
| M8 Final | 10 | 14 Feb 2027 | Final report, demo, tag | final tag | Open |

## 3. Sprint plan (1-week sprints)

Revised on 27 December 2026, because S3 also delivered the work planned for S4, S5 and part of S6. The baseline plan of 22 December is kept in the Git history of this file.

| Sprint | Dates | Goal | Tasks | Planned h |
|---|---|---|---|---:|
| S3 | 21–27 Dec | PA2 package; data, model, backend, web MVP on the real API, CI — **finished** | T1 (part), T2–T9, T12 (Compose, CI), FR-06 to FR-08 | 30 (baseline) |
| S4 | 28 Dec – 3 Jan | Relabel source spam and retrain; deploy to staging (holidays 1–2 Jan: reduced capacity) | T1, T12, T15 | 12 |
| S5 | 4–10 Jan | Telegram bot adapter | T10, T15 | 16 |
| S6 | 11–17 Jan | Interviews; Android SMS app, part 1 | T13, T11 | 18 |
| S7 | 18–24 Jan | Android SMS app, part 2 | T11 | 22 |
| S8 | 25–31 Jan | Integration tests, load test on staging | T14, T15 | 12 |
| S9 | 1–7 Feb | Usability test (RQ3), fixes, final model report | T14, T15 | 9 |
| S10 | 8–14 Feb | Final documentation and demo | T15 | 15 |

Each sprint starts with selecting YouTrack tasks by priority (Must → Should) and ends with a merged pull request per task and a short review against its acceptance criteria.

## 4. Responsibilities

| Role | Person | Responsibility |
|---|---|---|
| Developer (all parts) | Marat Danial Samaluly | Planning, data and ML, backend, frontend, adapters, testing, deployment, documentation |
| Supervisor | Konstantin Latuta | Reviews of key deliverables, scope approval |
| Course instructor | Elvira Aitmukhanbetova | Assessment of PA1–PA5 and MTR |

## 5. Critical path

Baseline: T1 → T2 → T3 → T6 → T9 → T11 → T14 → T15 (≈ 120 h). The first five tasks are done except for relabelling, so the **remaining critical path is T11 → T14 → T15 (≈ 74 h)**. A delay in the Android app (T11) moves the final milestone. If a sprint finishes under 60% of its planned hours, T11 is cut to the test-adapter demo first, so that the web MVP and the evaluation are protected. The risks are R1 and R8 in `docs/risk-register.md`.
