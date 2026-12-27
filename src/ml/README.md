# ML service — proof of concept (PA2)

Proof of concept for the riskiest component of FraudGuard: **can an explainable TF-IDF + linear model detect
fraudulent SMS well enough (RQ1), and does it generalise to an independent source (RQ2)?**
It implements the data preparation from `docs/dataset-plan.md`, the evaluation protocol from
`docs/verification-plan.md` and the inference API used by the Go backend.

| Part | File |
|---|---|
| Text normalisation (Unicode NFKC, homoglyphs, URL / phone / e-mail tokens) | `fraudguard_ml/normalize.py` |
| Rule-based indicators traceable to the text (FR-3) | `fraudguard_ml/indicators.py` |
| Loading D1–D3, label policy, deduplication, 70/15/15 split | `fraudguard_ml/data.py` |
| Baselines (keyword rules, Naive Bayes) and candidates (LogReg, linear SVM, Random Forest) | `fraudguard_ml/model.py` |
| Metrics, threshold tuning on validation, bootstrap confidence intervals | `fraudguard_ml/evaluate.py` |
| Training and evaluation pipeline | `fraudguard_ml/train.py` |
| Inference API: `POST /predict`, `GET /healthz` | `fraudguard_ml/service.py` |
| Manual relabelling of source spam, agreement (kappa) | `fraudguard_ml/relabel.py` |
| Dataset download and checksums | `scripts/download_data.py` |
| Language check and rule-based score for unsupported languages | `fraudguard_ml/language.py` |
| Automated tests | `tests/` |

## Run on a new machine (one command)

```bash
cd src/ml
bash run_training.sh                                         # macOS / Linux
powershell -ExecutionPolicy Bypass -File run_training.ps1    # Windows
```

The script creates `.venv`, installs the requirements, runs the tests, downloads D1–D3 with
`scripts/download_data.py` (files that cannot be downloaded automatically are listed with the official page;
save them into `data/raw/` and run again), then trains and evaluates. Output: `artifacts/metrics.json`
(commit it as evidence), `artifacts/model.joblib` (the current model, committed), `artifacts/history.csv` (one line per training run), `artifacts-train.log`.

## Relabelling source spam (optional, improves the fraud class)

```bash
python -m fraudguard_ml.relabel export --d1 data/raw/Dataset_5971.csv --d2 data/raw/SMSSpamCollection
# fill the "code" column of data/raw/relabel_todo.csv: F1–F4 fraud, N1–N3 not fraud, U uncertain
python -m fraudguard_ml.relabel import data/raw/relabel_todo.csv     # -> data/relabels.csv (hashes only)
python -m fraudguard_ml.relabel agreement first.csv second.csv       # Cohen's kappa of two codings
```

## Run step by step

```bash
cd src/ml
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt

# 1. Tests (no dataset needed: they use short synthetic examples)
pytest

# 2. Download the data (or save the files into data/raw/ by hand, see data/README.md)
python scripts/download_data.py

# 3. Train and evaluate
python -m fraudguard_ml.train --d1 data/raw/Dataset_5971.csv --d2 data/raw/SMSSpamCollection \
    --d3 data/raw/smishtank.csv --out artifacts
# -> artifacts/model.joblib, artifacts/metrics.json

# 4. Serve the model
FRAUDGUARD_MODEL=artifacts/model.joblib uvicorn fraudguard_ml.service:app --port 8000
curl -s localhost:8000/healthz
curl -s localhost:8000/predict -H 'Content-Type: application/json' \
    -d '{"text": "Your account is blocked, verify at http://secure-bank.example"}'
```

## Contract with the backend

`POST /predict {"text": "..."}` returns `p_fraud` (0–1), `indicators` (type, title, evidence, severity — only
those present in the text, empty list if none), `top_terms` (terms that pushed the score towards fraud),
`model_version`, `language_supported` and `processing_time_ms`. The service does not assign the risk level: the Go backend maps
`p_fraud` to Safe / Suspicious / Fraudulent with the thresholds of `model_version` (see `GET /healthz`).
Errors: `422` for empty or >10,000-character text, `503` when no model artifact is loaded.

## Results

Run `linear_svm_tfidf-20261227-140613`, full report in `artifacts/metrics.json`. D1 + D2 after deduplication:
5311 messages, 384 of them fraud; the test split has 57 fraud messages.

| | Test split |
|---|---|
| Macro F1 | 0.9769 (95% CI 0.9543–0.9952) |
| Precision / recall (fraud) | 0.9333 / 0.9825 |
| False positive rate | 0.0054 |
| Confusion matrix | TN 736, FP 4, FN 1, TP 56 |
| Thresholds (validation split) | suspicious 0.19, fraudulent 0.29 |

- **RQ1:** the targets for F1 and FPR are met. The model is better than the keyword rules (F1 difference 0.1698, CI
  0.1118…0.2328), but the advantage over Naive Bayes is **not significant** (0.0209, CI -0.003…0.0474),
  so the hypothesis is not fully confirmed.
- **RQ2:** recall on the external Smishtank set is 0.8588 against 0.9825 on the test split, a drop of
  12.4 points. The hypothesis allowed 10, so it is **not confirmed**.

**What changed after the first run** (`artifacts/metrics-20261227-001420.json`: test F1 0.9857, Smishtank recall 0.6789).
Links are recognised in any domain zone; ties between equally good thresholds are resolved towards 0.30 / 0.70; only models
that can explain a result (FR-3) may be selected. These changes use the training and validation splits only, but they were
made after the first test and Smishtank results were known, so both runs must be reported.

## Status and limitations

- **English only.** For Cyrillic text the probability of the model is meaningless (an ordinary Russian greeting scored 0.94),
  so such text is scored by the indicator rules under the version `rules-1.0` with `language_supported: false`. The weights
  of the rules are expert values and their quality has not been measured.
- Source "spam" messages are **excluded** until they are relabelled with the guideline (`--relabels`), because
  promotional spam is not fraud.
- The training data has very few legitimate service messages (banks, deliveries), so false alarms on them are likely.
- `data/raw/` is not committed: raw data is downloaded again and compared by checksum. The current model and its metrics in
  `artifacts/` are committed.
