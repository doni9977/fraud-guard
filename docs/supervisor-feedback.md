# Supervisor Feedback

**Project:** Intelligent Web Platform for Analysis, Detection, and Prevention of Fraudulent Messages Using Machine Learning Methods
**Team:** Marat Danial, Abdikasym Nurbakyt (SE-2406)
**Supervisor:** Konstantin Latuta
**Repository version:** `prob-period-1`

Prepared by the team at the instructor's request. To be confirmed by the supervisor (Konstantin Latuta).

> **Status (19 December 2026): not confirmed.** The committee noted that this record was prepared by the students. The team change and open questions were sent to the supervisor in Microsoft Teams on 11 December 2026, and a review has been requested; he is currently unavailable and will review the materials and give his confirmation and feedback when available. His own comments will then be added to this file with the date, and the original record above will be kept unchanged for traceability.

## 1. Reviewed Materials

The following project materials were reviewed:

- project proposal and scope;
- requirements specification;
- literature review;
- comparison of existing systems;
- technology comparison;
- system architecture description and diagrams;
- UX prototype;
- verification plan;
- project-management documentation;
- survey-based evidence of relevance.

## 2. General Feedback

The project topic is relevant because users regularly receive suspicious
messages through SMS, messengers, and e-mail, while many users have
difficulties identifying phishing and social-engineering attempts. The
proposed web-based platform has a clear practical purpose and provides a
reasonable basis for a diploma project.

The project scope and architecture are generally well structured. The
separation between the React frontend, Go backend, Python ML service, and
PostgreSQL database is appropriate for the planned system. The use of a
normalized ingestion API for future SMS and Telegram integrations is also a
suitable design decision.

The architecture diagrams and survey-based evidence of relevance improve the
clarity of the proposal. The web-first approach is appropriate because it
keeps the core message-analysis workflow independent of external platform
permissions.

## 3. Recommendations

The following recommendations should be addressed during the next stage:

1. Keep the web-based message analysis workflow as the guaranteed MVP and do
   not make the project dependent on external platform permissions.
2. Clearly distinguish implemented features, planned features, and
   prototype-only features in the documentation.
3. Prepare a labelled dataset and evaluate a baseline machine-learning model
   using appropriate metrics, including precision, recall, F1-score, and a
   confusion matrix.
4. Do not present unmeasured accuracy, latency, usage, or deployment values as
   actual project results.
5. Preserve privacy by minimising stored message content and documenting the
   message-retention policy.
6. Add tests for invalid input, duplicate external messages, high-risk
   notifications, and failures of dependent services.
7. Keep future features such as mobile applications, browser extensions,
   offline analysis, and automatic blocking outside the core MVP unless
   sufficient development time remains.
8. Continue using GitHub branches, pull requests, reviews, and YouTrack task
   references to demonstrate the development process.

## 4. Required Follow-up Actions

The team should complete the following actions after this review:

- finalise the dataset and document its sources and labelling process;
- implement and evaluate a reproducible ML baseline;
- implement the core backend analysis endpoint;
- connect the frontend to the analysis workflow;
- document the database schema and privacy controls;
- add unit, API, integration, and error-handling tests;
- define the normalized ingestion contract for SMS and Telegram;
- demonstrate external-channel processing with a real adapter or a clearly
  documented test adapter;
- update the verification plan with measured results;
- keep the project status and GitHub history aligned with the actual
  implementation state.

## 5. Review Carried Out by the Team

Every change reached `main` through a pull request reviewed by the other team member. The main findings and the resulting revisions:

| # | Finding | Decision | Change | Reviewed by |
|---|---|---|---|---|
| 1 | Architecture diagrams had overlapping labels; the context diagram showed internal components; the use case diagram did not follow UML notation | Redraw diagrams: platform as one system in the context diagram, UML associations and «include»/«extend» in the use case diagram, editable Mermaid sources | [PR #1](https://github.com/doni9977/fraud-guard/pull/1) | Marat Danial |
| 2 | Several literature references had wrong venue, pages, DOI or authors; too few sources from the last five years | Check every reference against its DOI or publisher page, fix 7 references, add 4 papers from 2023–2025 | [PR #3](https://github.com/doni9977/fraud-guard/pull/3) | Marat Danial |
| 3 | Existing systems comparison used URL checkers for a text-message problem, contained two unverifiable references and showed the planned system as fully implemented | Compare with text-based scam tools, add a source for each claim, mark the proposed system as target | [PR #4](https://github.com/doni9977/fraud-guard/pull/4) | Marat Danial |
| 4 | Public datasets are binary, but the requirements use three risk classes | Derive Safe / Suspicious / Fraudulent from the fraud probability with thresholds tuned on the validation split | [PR #6](https://github.com/doni9977/fraud-guard/pull/6), [PR #7](https://github.com/doni9977/fraud-guard/pull/7) | Marat Danial |
| 5 | Technology comparison presented DistilBERT as part of the selected solution and estimates as measurements | TF-IDF + classical ML as the selected approach, DistilBERT optional; figures marked as estimates | [PR #5](https://github.com/doni9977/fraud-guard/pull/5) | Marat Danial |
| 6 | Endpoint names and use case IDs differed between documents | Use `/api/v1/analyze` and `/api/v1/messages/ingest` everywhere; align the use case table with the diagram | [PR #9](https://github.com/doni9977/fraud-guard/pull/9), [PR #10](https://github.com/doni9977/fraud-guard/pull/10) | Marat Danial |
| 7 | Prototype link was missing | Add the Figma prototype link and describe the key screens; demo values marked as not real data | [PR #10](https://github.com/doni9977/fraud-guard/pull/10) | Marat Danial |
| 8 | Evidence of relevance: share of respondents who find identification difficult is 45%, not half | Recorded as a review comment; to be corrected in the next update | [PR #11](https://github.com/doni9977/fraud-guard/pull/11) | Abdikasym Nurbakyt |

## 6. Status and Limitations

The current work provides a suitable foundation for continuing to the ML
baseline, backend API, and integrated web prototype. At this stage, the
production ML model, complete backend implementation, database integration,
and full external-channel integrations should not be presented as completed
unless they have been implemented and verified.

The survey evidence is based on a small group of 20 respondents and is
descriptive rather than statistically representative. It supports the
relevance of the problem and the proposed feature priorities, but it does not
prove model accuracy or system performance.

## 7. PA2 Review Record (Project Plan, Requirements and Design)

> **Status (22 December 2026): pending.** The supervisor has not answered since the request of 11 December 2026 in Microsoft Teams. PA2 was prepared without his comments; the package will be shown to him when he is available, and his comments will be added below with the date and the response to each. Nothing in this section is written in his name.

### 7.1 Requests sent

| Date | Channel | What was asked |
|---|---|---|
| 11 Dec 2026 | Microsoft Teams | Team change, confirmation of the PA1 feedback record, open questions on scope |
| _to be filled by the student_ | Microsoft Teams / e-mail | Review of the PA2 package; which national requirements must be considered (see `docs/standards-check.md`, section 3) |

### 7.2 Items the supervisor is asked to review

1. Requirement IDs, priorities and acceptance tests (`docs/requirements.md`, sections 2–7).
2. Architecture views and ADR-001 … ADR-006 (`docs/architecture.md`, `docs/adr/`).
3. National requirements: is the Law of the Republic of Kazakhstan No. 94-V on personal data sufficient, or should other acts be added?
4. Project plan, effort estimate and the scope cut if the plan slips; accounts, feedback and the dashboard (FR-06 to FR-08) were built earlier than planned (`docs/project-plan.md`).
5. Risk register, especially R4 (hosting cost) and R8 (Android SMS permissions) (`docs/risk-register.md`).

### 7.3 Supervisor comments and how they were addressed

| # | Date | Comment (supervisor's words, short) | Response / change | Commit or PR |
|---|---|---|---|---|
| — | — | No comments received yet | — | — |

### 7.4 How the earlier recommendations (section 3) are addressed in PA2

| Rec. | Addressed by |
|---|---|
| 1. Web workflow as guaranteed MVP | Backlog order in `docs/requirements.md` §7 (web before channels); ADR-004; risk R8 fallback |
| 2. Distinguish implemented / planned / prototype | Status column of the acceptance tests (§6 of the SRS) |
| 3. Labelled dataset and baseline evaluation | `src/ml/`: label policy, deduplication, two baselines, metrics with confusion matrix, measured on D1–D3 (`artifacts/metrics.json`) |
| 4. No unmeasured values as results | All figures in the plan and ADRs marked as estimates; metrics come only from `artifacts/metrics.json` |
| 5. Privacy and retention | ADR-005, NFR-06, AT-11, `docs/standards-check.md` §3 |
| 6. Tests for invalid input, duplicates, notifications, dependency failures | AT-01, AT-08, AT-09, AT-16; `test_service.py` (422, 503) |
| 7. Future features outside the MVP | Could items kept in the backlog without tasks (§7 of the SRS) |
| 8. Branches, PRs, YouTrack | Each backlog item mapped to a DIP task; PA2 changes go through a pull request |
