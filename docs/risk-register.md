# Risk Register

Owner of all project risks: Marat Danial Samaluly (individual project). Probability is the estimated chance that the risk occurs before the final milestone (14 Feb 2027). Impact is measured in extra work hours and, where relevant, money. **Exposure = probability × impact**. Reviewed at the end of every sprint; status changes are recorded in YouTrack.

## 1. Scales

| Probability | Range | | Impact | Extra effort / effect |
|---|---|---|---|---|
| Low | ≤ 20% | | Low | ≤ 4 h, no effect on scope |
| Medium | 21–50% | | Medium | 5–15 h or one Should feature at risk |
| High | > 50% | | High | > 15 h, a Must feature or a milestone at risk |

## 2. Register

| ID | Risk (cause → effect) | Category | P | Impact (h / money) | Exposure | Response | Trigger | Status |
|---|---|---|---:|---|---:|---|---|---|
| R1 | Too few fraud examples after deduplication and spam exclusion (D1 has 638 smishing messages) → unstable metrics, wide confidence intervals | Data | 30% | 12 h | 3.6 h | **Mitigate:** relabel source spam with the guideline (adds prize and refund scams), learning curve, report CIs | CI width of macro F1 > 0.10 | Open: 384 fraud messages after deduplication, CI width of macro F1 0.04; relabelling not done yet |
| R2 | Model below the target (macro F1 < 0.85 or FPR > 5%) | Technical | 0% | 16 h | 0 h | **Mitigate:** tune features and thresholds, compare SVM and Random Forest; **accept:** report RQ1 as not confirmed | Validation F1 < 0.85 | Closed: test macro F1 0.977, FPR 0.5% |
| R3 | Integration problems between the Go API and the Python ML service | Technical | 10% | 8 h | 0.8 h | **Mitigate:** contract fixed in `src/ml/README.md`, API tests on both sides, Docker Compose | Contract test fails | Reduced: the API works with the ML service, tests on both sides |
| R4 | Free hosting limits: free web services stop after 15 min without traffic, 750 free instance hours per month per workspace; free PostgreSQL expires after 30 days | Financial | 90% | $27 per month (3 web services × $7 + PostgreSQL $6); ≈ $54 for two demo months | $49 | **Accept and budget:** free tier during development, paid plans only for the demo and evaluation weeks (S8–S10); cold start measured separately (NFR-01) | Free database older than 25 days | Open |
| R5 | Developer unavailable (illness, exams of other courses) for about a week | Schedule | 20% | 25 h | 5.0 h | **Mitigate:** 15% contingency, Could features deferred, critical path first | Sprint completes < 60% of planned hours | Open |
| R6 | Scope creep (new channels, browser extension, accounts) | Scope | 40% | 15 h | 6.0 h | **Avoid:** MoSCoW, changes only through YouTrack and the supervisor | Unplanned task added to a sprint | Occurred: FR-06 to FR-08 were built before the channel adapters; agreement of the supervisor pending |
| R7 | Personal data in stored messages, accounts or logs (Law of RK "On Personal Data and Their Protection") | Legal / privacy | 10% | 20 h + legal and reputational harm | 2.0 h | **Avoid:** raw text not stored, masked preview, hashed API keys, no message text in logs | Raw text found in DB or logs during review | Open: accounts now store an e-mail address and a name |
| R8 | Android restricts SMS access (RECEIVE_SMS / READ_SMS are restricted permissions; Google Play would require a declared policy exception) | Technical | 40% | 15 h | 6.0 h | **Mitigate:** install from APK (no Google Play, no $25 developer fee), listen only to incoming SMS with explicit consent; test adapter remains as a fallback demo | Permission denied on the test device | Open |
| R9 | False positives reduce user trust | Product | 30% | 8 h | 2.4 h | **Mitigate:** FPR ≤ 5% target, indicators and "none found" message, no blocking or deletion | FPR on validation > 5% | Open: FPR 0.5% on the test split, but the data has few genuine service messages |
| R10 | Duplicate or delayed delivery from adapters creates double records | Technical | 10% | 4 h | 0.4 h | **Avoid:** UNIQUE(source, external_msg_id), idempotency tests | Duplicate rows in tests | Reduced: unique index and idempotency tests exist |
| R11 | Supervisor unavailable → no confirmed feedback for PA2 | Organisational | 60% | Grade risk on the feedback item; 3 h of follow-up | 1.8 h | **Mitigate:** requests in Teams (11 Dec and later), escalation to the course instructor, all attempts recorded | No reply 3 days before a deadline | Occurred |
| R12 | PA2 and MTR are both due on 27 Dec 2026 | Schedule | 70% | 10 h overtime | 7.0 h | **Mitigate:** the ML proof of concept serves both deliverables; documents reuse PA1 material | Sprint S3 burn-down behind by 30% | Occurred |
| R13 | Telegram bot token or adapter API key leaks | Security | 10% | 4 h | 0.4 h | **Avoid:** secrets only in environment variables, `.gitignore`, key rotation | Secret found by repository scan | Open |
| R14 | No Android test device available | Resource | 20% | 6 h | 1.2 h | **Mitigate:** Android emulator with SMS simulation; borrow a device for the final demo | Emulator cannot receive SMS | Open |
| R15 | Smishtank (D3) licence not confirmed | Legal | 50% | 3 h | 1.5 h | **Mitigate:** use D3 only for evaluation, ask the authors; **avoid:** drop D3 and report RQ2 on a held-out source split | No answer by Week 6 | Open |
| R16 | Fraud types and languages missing from the training data (recall on Smishtank is 12.4 points lower; Russian and Kazakh are scored by rules only) → fraud is shown as Safe | Technical | 60% | 15 h | 9.0 h | **Mitigate:** relabel source spam, add Russian data and rules (FR-09), check on a separate message set; **accept:** state the limits in the interface and the report | A user reports fraud marked Safe | Occurred |

## 3. Quantitative summary

- **Total expected extra effort:** sum of exposure ≈ **47 h** (46 h on 22 December). The remaining work leaves a reserve of about 70 h (`docs/project-plan.md`, section 1.1), so it covers the expected loss, but not several large risks at once.
- **Expected direct cost:** ≈ **$49** (R4). Other money risks are avoided: APK distribution instead of Google Play, free Telegram Bot API, free Vercel plan for the static frontend.
- **Top risks by exposure:** R16 (9.0 h), R12 (7.0 h), R6 and R8 (6.0 h each), R5 (5.0 h).
- **Review of 27 December 2026:** R2 closed; R1, R3 and R10 lower; R7 higher because of accounts; R6 occurred; R16 added.

Prices: render.com/pricing and render.com/docs/free, checked 22 December 2026; to be re-checked before purchase.
