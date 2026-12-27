# Project Plan (Weeks 3–10)

Individual project of Marat Danial Samaluly (since 30 October 2026). Course: Capstone Project, 10 weeks. Week numbers follow the Moodle course page; dates assume Week 3 = 21–27 December 2026 and must be adjusted if the course calendar changes.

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
- **Capacity:** one developer, about 25 h per week for 8 weeks (Weeks 3–10) → **≈ 200 h**. The expected effort fits; the contingency does not fully fit, so the Could requirements (FR-06 to FR-10) and the DistilBERT comparison stay out of the plan and are done only if time remains.
- **Already done before this plan:** requirements, architecture and diagrams, dataset plan, frontend with a mock API, ML proof of concept (`src/ml`, 26 tests). These hours are not included above.

## 2. Milestones

| Milestone | Week | Date | Content | Evidence |
|---|---|---|---|---|
| M1 PA1 | 2 | 20 Dec 2026 | Problem definition, related work | tag `pa1` |
| M2 PA2 + MTR | 3 | 27 Dec 2026 | Plan, SRS, design, ML proof of concept; prototype demonstration (≥ 25% of the project) | tag `pa2`, demo |
| M3 Core backend | 4 | 3 Jan 2027 | `POST /api/v1/analyze` end to end with PostgreSQL | API tests pass |
| M4 Web MVP | 5 | 10 Jan 2027 | Frontend on the real API, history, CI | MVP demo (FR-01 to FR-05) |
| M5 Channels | 7 | 24 Jan 2027 | Ingestion API, Telegram bot, staging deployment | integration tests |
| M6 SMS app | 8 | 31 Jan 2027 | Android SMS app prototype on a real device | demo video, tests |
| M7 Evaluation | 9 | 7 Feb 2027 | Load test, usability test (RQ3), model report (RQ1, RQ2) | `verification-plan.md` results |
| M8 Final | 10 | 14 Feb 2027 | Final report, demo, tag | final tag |

## 3. Sprint plan (1-week sprints)

| Sprint | Dates | Goal | Tasks | Planned h |
|---|---|---|---|---:|
| S3 | 21–27 Dec | PA2 package; MTR demo: data + model + minimal analyze path | T1, T2, T3, T4 (part), T6 (minimal) | 30 |
| S4 | 28 Dec – 3 Jan | Core backend complete (holidays 1–2 Jan: reduced capacity) | T4, T5, T6, T7 | 25 |
| S5 | 4–10 Jan | Web MVP on the real API; CI | T8, T12 (CI, Compose) | 20 |
| S6 | 11–17 Jan | Ingestion API, Telegram bot, staging deployment | T9, T10, T12 (deploy) | 30 |
| S7 | 18–24 Jan | Android SMS app, part 1; interviews | T11, T13 | 30 |
| S8 | 25–31 Jan | Android SMS app, part 2; integration tests | T11, T14 (integration) | 28 |
| S9 | 1–7 Feb | Load and usability tests; fixes; model report | T14, T2 (report) | 20 |
| S10 | 8–14 Feb | Final documentation and demo | T15 | 25 |

Each sprint starts with selecting YouTrack tasks by priority (Must → Should) and ends with a merged pull request per task and a short review against its acceptance criteria.

## 4. Responsibilities

| Role | Person | Responsibility |
|---|---|---|
| Developer (all parts) | Marat Danial Samaluly | Planning, data and ML, backend, frontend, adapters, testing, deployment, documentation |
| Supervisor | Konstantin Latuta | Reviews of key deliverables, scope approval |
| Course instructor | Elvira Aitmukhanbetova | Assessment of PA1–PA5 and MTR |

## 5. Critical path

T1 → T2 → T3 → T6 → T9 → T11 → T14 → T15 (≈ 120 h). Delays in data preparation (T1) or in the Android app (T11) move the final milestone; both have explicit risks (R1, R8) in `docs/risk-register.md`.
