# Verification and Evaluation Plan

## 1. Introduction
This document outlines the testing strategy, evaluation metrics, and acceptance criteria for the Intelligent Web Platform for Fraud Message Detection.

### 1.1 Research questions

| ID | Research question | Hypothesis | Metric and decision rule |
|---|---|---|---|
| RQ1 | Can an explainable model (TF-IDF features + linear classifier) detect fraudulent SMS reliably enough for end users? | The selected model reaches macro F1 ≥ 0.85 with a false positive rate ≤ 5% and outperforms both baselines (keyword rules, Naive Bayes + TF-IDF). | Macro F1, precision, recall and FPR on the held-out test split, with 95% bootstrap confidence intervals; the model "outperforms" a baseline only if the F1 difference is positive and its interval does not include 0. |
| RQ2 | How well does the model generalise to fraud messages from an independent source? | Recall on the external Smishtank set (D3) is lower than on the test split, but not by more than 10 percentage points. | Recall on D3 compared with recall on the test split; error analysis of missed messages. |
| RQ3 | Do the explanation indicators help users understand why a message was flagged? | At least 4 of 5 usability-test participants correctly state the main reason for a Fraudulent result using only the indicators shown. | Share of participants giving the correct reason in task 2 of the usability test (section 4.1). |

The baselines, metrics and procedure are defined in sections 2.3–2.6; the data sources and labelling are defined in `docs/dataset-plan.md`. RQ1 and RQ2 are answered on English data; Russian and Kazakh (FR-09) are outside these questions.

## 2. ML Model Evaluation

### 2.1 Dataset
- Training/validation/test split: 70/15/15, stratified by class, fixed random seed (42) so results can be reproduced
- Cross-validation: 5-fold stratified on the training part
- Dataset sources: public datasets (UCI SMS Spam Collection, a public smishing dataset), supplemented with manually collected and anonymised samples. Sources, licences and the labelling procedure are described in `docs/dataset-plan.md`; class balance and checksums are in `src/ml/artifacts/metrics.json`. The data files themselves are not committed.
- The test split is used only once, for the final comparison of models

### 2.2 Labels and the three risk classes
Public datasets are mostly binary (spam/fraud vs. legitimate). The model is therefore trained as a binary classifier that outputs the fraud probability *P*. The three classes from FR-02 are derived from *P*:
- *P* < 0.30 → Safe
- 0.30 ≤ *P* < 0.70 → Suspicious
- *P* ≥ 0.70 → Fraudulent

The thresholds are tuned on the validation split and then fixed before the test evaluation. Binary metrics (fraud vs. legitimate) are reported on the test split; in addition, a small manually labelled set with all three classes is used to check that the Suspicious band is meaningful.

### 2.3 Metrics
| Metric | Description | Target |
|---|---|---|
| Accuracy | Overall correct predictions | ≥ 85% |
| Precision | True positives / (True positives + False positives) | ≥ 85% |
| Recall | True positives / (True positives + False negatives) | ≥ 80% |
| F1-Score | Harmonic mean of Precision and Recall (macro average) | ≥ 0.85 |
| AUC-ROC | Area under ROC curve | ≥ 0.90 |
| False Positive Rate | Legitimate messages classified as fraud | ≤ 5% |

### 2.4 Baseline Model
Two baselines are used for comparison:
1. **Keyword rules** — a simple filter that flags a message when it contains typical fraud words or a link. It represents the rule-based approach of existing spam filters.
2. **Naive Bayes with TF-IDF features** — the simplest ML baseline.

The selected model must outperform both baselines in F1-score on the same test split.

### 2.5 Models to Evaluate
| Model | Type | Rationale |
|---|---|---|
| Naive Bayes + TF-IDF | Baseline | Simple, fast, interpretable |
| SVM + TF-IDF | Classical ML | Strong for text classification |
| Random Forest + TF-IDF | Classical ML | Handles non-linear patterns |
| Logistic Regression + TF-IDF | Classical ML | Probabilistic output |
| BERT (fine-tuned) | Deep Learning | State-of-the-art NLP (if resources allow) |

### 2.6 Evaluation Procedure
1. Train each model on the training set
2. Compare models with 5-fold cross-validation on the training split and on the validation split (F1-score and inference time)
3. Select the model and fix the risk thresholds using the validation split only
4. Evaluate the selected model once on the held-out test split (the test split is not used for any selection)
5. Compare confusion matrices and analyze errors (false positives and false negatives) on the test split
6. Report the baseline models on the same test split for comparison

## 3. API Performance Testing

| Metric | Tool | Target |
|---|---|---|
| Response time (p50) | k6 / wrk | ≤ 500ms |
| Response time (p95) | k6 / wrk | ≤ 2000ms |
| Throughput | k6 | ≥ 50 req/sec |
| Error rate | k6 | ≤ 1% under normal load |
| Concurrent users | k6 | ≥ 100 |

Load tests run against the deployed staging environment (Render free tier for backend and ML service), with the ML service already warmed up so cold start is not counted. Cold start time is measured and reported separately.

### 3.1 Test Scenarios
- Normal load: 10 concurrent users, 5 minutes
- Peak load: 100 concurrent users, 2 minutes
- Stress test: Gradually increase to 500 users

## 4. Frontend/UX Testing

### 4.1 Usability Testing
- 5 test participants
- Task-based evaluation:
  1. Submit a message for analysis
  2. Interpret the result: the participant explains in their own words why the message was flagged (answers RQ3)
  3. View analysis history
- Metrics: Task completion rate (target: 100%), Time on task, System Usability Scale (SUS) score (target: ≥ 70), share of participants who state the correct reason in task 2 (target: ≥ 4 of 5)

### 4.2 Cross-browser Testing
- Chrome, Firefox, Safari, Edge (latest versions)
- Mobile responsive: iOS Safari, Android Chrome

## 5. Integration Testing
- End-to-end test: Submit message through UI → API → ML Service → Display result
- Channel ingestion test: Telegram bot and Android SMS app (test adapter in CI) → ingestion API → ML Service → risk policy → warning → web history
- Contract test: validate source, timestamp, message identifier, and text fields in normalized channel payloads
- Idempotency test: repeated delivery of one external message does not create duplicate analyses or notifications
- API contract testing
- Database integrity checks

## 6. Security Testing
- OWASP Top 10 checklist
- SQL injection testing
- XSS testing
- Rate limiting verification
- Authentication/authorization testing

## 7. Acceptance Criteria Summary
| Component | Criterion | Status |
|---|---|---|
| ML Model | Macro F1-score ≥ 0.85 on the test split; better than both baselines | Partly met: F1 0.9769; better than the keyword rules, difference from Naive Bayes not significant (`src/ml/README.md`) |
| API | p95 latency ≤ 2s, ≥100 concurrent users | Preliminary, one computer, 27 Dec 2026: 100 users for 20 s, 152 requests/s, 0 errors, p95 171 ms. Staging test pending |
| Frontend | SUS score ≥ 70, 100% task completion | Pending |
| Integration | All E2E scenarios pass | Partly: API, database and frontend tests pass in CI (27 Dec 2026); the ML service is replaced by a stub there, and a run against the real services was done locally with the Postman collection |
| Accounts | Passwords stored only as hashes; expired, forged and closed sessions refused; nobody sees the data of someone else (AT-19) | Met in automated tests, 27 Dec 2026 |
| Channel adapters | Telegram bot and Android SMS app each pass the ingestion test, including duplicate delivery and ML timeout; the test adapter flow passes in CI | Ingestion tests pass; adapters pending (T10, T11) |
| Notifications | High-risk messages produce a clear warning; original messages are never deleted or blocked | Met in the web application; bot and SMS app pending |
| Security | 0 critical/high vulnerabilities | Pending |
