# ADR-003: The ML service returns a probability; the backend applies the risk thresholds

- **Status:** Accepted (December 2026)
- **Drivers:** FR-02 (Safe / Suspicious / Fraudulent), FR-12 (warning), consistency between web and channel results, reproducibility.

## Context
Public datasets are binary, but users see three risk levels. The thresholds are tuned on the validation split and may change with each model version.

## Options
1. **ML service returns a label.** + simple backend. − business rules hidden in the ML service; changing a threshold requires a new ML release.
2. **ML service returns P(fraud) and the model version; the Go backend maps it with thresholds stored per model version.** + one place for business rules, same result for all channels, stored results are reproducible. − the backend must know the thresholds of each version.
3. **Three-class model trained on ham / spam / smishing.** − spam is not fraud by definition, and three-class labels are not available for all sources.

## Decision
Option 2. Thresholds are stored in the `model_versions` table and exposed by `GET /healthz` of the ML service.

## Consequences
- `analyses.model_version` references `model_versions`; old results can be explained with the thresholds that produced them.
- A model release must register its thresholds before traffic is switched.
