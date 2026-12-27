# ADR-002: TF-IDF + linear classifier as the production model

- **Status:** Accepted (December 2026)
- **Drivers:** FR-02 (classification), FR-03 (explanation traceable to the text), NFR-01 (latency), hosting memory (free plans with 512 MB), RQ1.

## Context
Published deep models report very high accuracy on benchmark data, but they are heavy, hard to explain and need GPUs for training. The project must explain each result to ordinary users and run on small instances.

## Options
1. **TF-IDF (word 1–2-grams + character 3–5-grams) + Logistic Regression or linear SVM.** + milliseconds per message on CPU, small artifact, coefficients give the top terms for the explanation. − no deep context; weaker on paraphrases.
2. **Fine-tuned DistilBERT.** + better context. − hundreds of MB, 50–150 ms per message on CPU (estimate), explanation needs SHAP/LIME, risk of out-of-memory on free instances.
3. **Word2Vec + BiLSTM.** − opaque, needs a deep learning runtime, no clear gain for short SMS.

## Decision
Option 1, selected on the validation split among Logistic Regression, linear SVM and Random Forest; baselines are keyword rules and Naive Bayes (`docs/verification-plan.md`). DistilBERT stays an optional comparison and replaces the linear model only with a clear F1 gain on the same test split within NFR-01.

## Consequences
- The proof of concept (`src/ml`) measures inference time per message on CPU and records it in `artifacts/metrics.json`.
- If RQ1 is not met, the result is reported honestly and the risk response R2 applies.
