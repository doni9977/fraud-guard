# Project Charter

**Project:** Intelligent Web Platform for Analysis, Detection, and Prevention of Fraudulent Messages Using Machine Learning Methods
**Course:** Capstone Project (CP 2026), 6B06102 Software Engineering
**Student:** Marat Danial Samaluly (SE-2406) — individual project since 30 October 2026
**Supervisor:** Konstantin Latuta
**Repository:** https://github.com/doni9977/fraud-guard

> Draft prepared from `project-proposal.md`, `requirements.md` and `verification-plan.md`. To be confirmed by the team and the supervisor.

## 1. Problem
Users receive phishing, smishing and social-engineering messages through SMS, messengers and e-mail and often cannot tell whether a message is fraudulent. Existing protection is either URL-only, closed, paid, or built into a single app, and rarely explains its verdict. See `evidence-of-relevance.md` and `existing-systems-comparison.md`.

## 2. Stakeholders
| Stakeholder | Interest |
|---|---|
| General internet users | Quick, understandable check of a suspicious message |
| IT support / helpdesk staff | Standard tool to triage messages reported by employees |
| Small and medium businesses | Lightweight protection without a security team |
| Supervisor (K. Latuta) | Engineering quality, realistic scope, verified results; agrees scope changes |
| Course instructor / committee | Assessment of PA1–PA5 and the final defence |

## 3. Objectives (measurable)
1. The binary fraud model reaches macro F1 >= 0.85 on the held-out test split; its probability is mapped to Safe / Suspicious / Fraudulent.
2. Outperform the keyword-rule and Naive Bayes + TF-IDF baselines in F1 on the same split.
3. Explain every result with the indicators actually detected in the message (or state that none were found), traceable to the input text (FR-03).
4. Return the analysis result in <= 2 s at p95 for 100 concurrent users on the deployed staging environment.
5. Provide a documented REST API (`/api/v1/analyze`, `/api/v1/messages/ingest`, `/api/v1/analyses`) and connect two channel adapters: a Telegram bot and an Android SMS app.
6. Deploy backend, ML service and frontend with a CI pipeline running linting and tests on every pull request.

### 3.1 Research questions
- **RQ1:** Does an explainable TF-IDF + linear classifier reach macro F1 ≥ 0.85 (FPR ≤ 5%) and outperform the keyword-rule and Naive Bayes baselines?
- **RQ2:** How much does recall drop on an independent smishing set (Smishtank)?
- **RQ3:** Do the indicators let at least 4 of 5 test users state why a message was flagged?

Details: `verification-plan.md`, section 1.1.

## 4. Scope
**In scope:** text message analysis via the web interface; three risk levels with confidence and explanation; analysis history; REST API; ingestion API with a Telegram bot adapter and an Android SMS app; risk warnings (no deletion or blocking).
**Out of scope:** images, audio, video, attachments; telecom-level interception or hidden monitoring; iOS app and Google Play release; browser extension; automatic blocking.

### 4.1 Scope after the team change (to be agreed with the supervisor)
The project was planned for two developers. To keep it feasible for one developer:
- **Kept:** Must FR-01, FR-02, FR-03; Should FR-04 (history), FR-05 (public API), FR-11 (ingestion), FR-12 (risk warning); all success criteria in section 6.
- **Channels:** both adapters are kept: a Telegram bot adapter and an Android SMS app (prototype, installed from an APK). The web flow is the guaranteed MVP and does not depend on them.
- **Deferred (only if time remains):** Could FR-09 (Russian/Kazakh), FR-10 (batch upload); DistilBERT comparison.
- **Changed on 27 December 2026:** Could FR-06 (accounts), FR-07 (feedback) and FR-08 (dashboard) were deferred at first and are now implemented. To be agreed with the supervisor.

## 5. Agreed MVP
Web flow: paste message -> ML classification (Safe / Suspicious / Fraudulent) -> confidence + detected indicators (or "none found") + safety advice -> saved in history. Must-have requirements FR-01, FR-02, FR-03 (see `requirements.md`).

## 6. Success criteria
Dataset and task definition: `dataset-plan.md`. See `verification-plan.md`. Summary: macro F1 >= 0.85, FPR <= 5%, p95 latency <= 2 s, >= 100 concurrent users, test coverage >= 70%, 5-participant usability test with all MVP tasks completed.

## 7. Prior-work snapshot
19 publications reviewed (`literature-review.md`); 5 existing systems compared on 10 criteria (`existing-systems-comparison.md`); 9 technology decisions recorded (`technology-comparison.md`).

## 8. Individual responsibilities
| Member | Responsibilities |
|---|---|
| Marat Danial Samaluly | All work packages: dataset and ML model, Go backend, PostgreSQL, REST API, React/TypeScript frontend, CI/CD, deployment, testing, security, documentation |

Abdikasym Nurbakyt Narimanuly was a team member until 30 October 2026; his earlier contributions are listed in `project-management.md` (section 1.1) and stay credited to him. Tasks are tracked in YouTrack (project DIP), assigned to Marat Danial and linked to branches and pull requests.
