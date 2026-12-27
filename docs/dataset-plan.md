# Dataset and Classification Task Definition

Status: **D1–D3 downloaded, first models trained** (counts, checksums and results: `src/ml/artifacts/metrics.json`); manual relabelling of source spam and the agreement study are pending. Dataset files are not committed. This document fixes the methodological decisions requested by the committee (feedback item 2, prob-period-1).

## 1. Prediction task

The model is a **binary classifier** that outputs the probability *P* that a message is **fraud**. The three risk levels shown to the user (Safe / Suspicious / Fraudulent) are derived from *P* with two thresholds tuned on the validation split (see `verification-plan.md`, 2.2). The model does **not** predict fraud types; types such as phishing or impersonation appear only as explanation indicators.

### 1.1 What counts as fraud (positive class)

| Label | Definition | Examples |
|---|---|---|
| **fraud (1)** | A message that uses deception to make the recipient give money, login credentials, personal or payment data, or to follow a link / call a number for that purpose | Phishing and smishing links, fake bank or delivery notices, impersonation of a relative or official, fake prizes, advance-fee requests, fake job offers asking for payment |
| **not fraud (0)** | Legitimate personal or service messages (ham) **and** promotional spam that advertises a real product or service without deception | Messages between people, OTP and delivery notices from real services, store discounts, newsletter promotions |

**Spam vs fraud.** Unwanted is not the same as fraudulent. Promotional spam is label 0. A message labelled "spam" in a source dataset is relabelled as fraud only if it meets the fraud definition (for example, "You have won £1000, call now to claim" is fraud; "50% off pizza this weekend" is not).

### 1.2 Labelling guideline (codes)

| Code | Meaning | Label |
|---|---|---|
| F1 | Link or number leading to credential / payment data entry | 1 |
| F2 | Impersonation of a bank, service, official or relative | 1 |
| F3 | Prize, lottery, refund or investment promise requiring action or payment | 1 |
| F4 | Urgent threat (account blocked, fine, parcel held) demanding action | 1 |
| N1 | Personal / conversational message | 0 |
| N2 | Genuine service or transactional message | 0 |
| N3 | Promotional spam without deception | 0 |
| U | Uncertain or unusable (unreadable OCR, no context) | excluded, counted in the report |

## 2. Data sources (English)

| ID | Source | Content | Size (as published) | Licence | Use |
|---|---|---|---|---|---|
| D1 | SMS Phishing Dataset for Machine Learning and Pattern Recognition (Mishra & Soni, Mendeley Data, v1, 2022), doi:10.17632/f45bkkt8pr.1 | ham / spam / smishing + URL, EMAIL, PHONE flags | 5,971: 4,844 ham, 489 spam, 638 smishing | CC BY 4.0 | Main source. smishing → 1, ham → 0; all 489 spam messages are re-reviewed with the guideline |
| D2 | SMS Spam Collection (Almeida & Gómez Hidalgo, UCI, 2011), doi:10.24432/C5CC84 | ham / spam | 5,574: 4,827 ham, 747 spam | CC BY 4.0 | Additional ham; spam is re-reviewed with the guideline (many are prize scams = fraud) |
| D3 | Smishing Dataset I from Smishtank.com (Timko & Rahman, ACM CODASPY 2024, pp. 289–294), doi:10.1145/3626232.3653282 | community-reported smishing only, with sender and URL details | 1,090 | Dataset licence to be confirmed with the authors before use | External positive-only test set to measure recall on messages from a different source |

Counts in this table are those published by the sources; they will be checked against the downloaded files.

Russian and Kazakh data (FR-09, Could) are deferred; candidate sources and their problems are listed in `research-local/datasets-research.md`. Machine-translated data will not be used for validation or testing.

## 3. Preparation procedure

1. Download D1–D3, record file checksums and download dates.
2. Normalise text (Unicode NFKC, whitespace, homoglyph mapping); keep the original text for the explanation.
3. **Remove duplicates** within and across sources: exact duplicates after normalisation, and near-duplicates (Jaccard ≥ 0.85 on character 5-grams for texts of at least 30 characters). D1 and D2 are expected to overlap.
4. Apply the labelling guideline to all source "spam" messages and to a random sample of 300 ham / smishing messages to check the source labels.
5. **Agreement.** The project has one author, so a second annotator is not available. Agreement is measured as **intra-annotator agreement**: a random 10% of labelled messages are labelled again after at least two weeks without seeing the first label, and Cohen's κ is reported. The supervisor is asked to label a sample of 50 messages; if he does, inter-annotator κ is reported as well. This limitation is stated in the thesis.
6. Split D1 + D2 into train / validation / test (70/15/15), stratified by label, seed 42, with near-duplicate groups kept in one split. D3 is used only as an external test set.
7. A small three-level check set (target ≈ 150 messages, including promotional spam and borderline cases) is labelled Safe / Suspicious / Fraudulent by hand to check that the Suspicious band is meaningful.

## 4. Known limitations

- D1 was built from screenshots converted to text, so some texts contain OCR errors.
- All sources are English and mostly UK, US or Indian messages; results do not transfer to Kazakhstan messages without native test data.
- Labels are checked by one person; intra-annotator agreement does not replace a second annotator.
- Class balance after relabelling is not known yet and will be reported.
