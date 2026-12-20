# Data Flow Diagrams

Purpose: show how data moves and changes in the two pipelines of the project: analysing a message at run time, and preparing the model that is used for it.

## Flow 1 — Analysing a message

```mermaid
---
config:
  layout: elk
---
flowchart TD
    web[/"Web form text"/] --> api
    tg[/"Telegram forwarded message"/] --> adapter
    sms[/"Incoming SMS (Android, with permission)"/] --> adapter
    adapter["Channel adapter<br/>builds {message, source, message_id, received_at}"] --> ingest

    api["Analyze handler<br/>validation, rate limit"] --> ml
    ingest["Ingest handler<br/>API key, duplicate check"] -->|new message| ml
    ingest -->|already analysed| stored[("Stored result")]

    subgraph ml["ML service"]
        n["Normalise text<br/>Unicode NFKC, homoglyphs,<br/>URL / phone / e-mail tokens"] --> v["TF-IDF features"]
        v --> c["Classifier -> P(fraud)"]
        n --> r["Rule indicators<br/>link, urgency, money or code request,<br/>impersonation"]
        c --> e["Top model terms"]
    end

    c --> p{"Risk policy<br/>P(fraud) vs thresholds"}
    r --> out
    e --> out
    p -->|"P < 0.30"| safe["Safe"]
    p -->|"0.30 <= P < 0.70"| susp["Suspicious"]
    p -->|"P >= 0.70"| fraud["Fraudulent + warning"]
    safe --> out
    susp --> out
    fraud --> out
    out["Result<br/>classification, confidence, indicators<br/>(or 'none found'), warning, model_version"]
    stored --> out
    out --> save[("analyses<br/>hash + masked preview, no raw text")]
    out --> ui[/"Web result view"/]
    out --> reply[/"Bot reply / phone notification"/]
```

## Flow 2 — Preparing the model (offline)

```mermaid
---
config:
  layout: elk
---
flowchart TD
    d1[/"D1 Mendeley SMS Phishing"/] --> merge
    d2[/"D2 UCI SMS Spam Collection"/] --> merge
    merge["Merge, normalise, record checksums"] --> dedup["Remove exact and near duplicates<br/>(Jaccard >= 0.85, char 5-grams)"]
    dedup --> label["Relabel source 'spam' with guideline<br/>F1-F4 = fraud, N1-N3 = not fraud, U = excluded"]
    label --> agree["Re-label 10% after two weeks<br/>-> Cohen's kappa"]
    label --> split["Grouped stratified split 70/15/15, seed 42"]
    split --> train["Train: baselines + candidate models<br/>5-fold CV on train"]
    train --> val["Validation: choose model,<br/>fix thresholds 0.30 / 0.70"]
    val --> test["Test split: evaluate once"]
    d3[/"D3 Smishtank (external, fraud only)"/] --> ext["External recall check"]
    val --> ext
    test --> art[("Model artifact + model_version<br/>+ metrics")]
    ext --> art
```

**Notes.** Thresholds shown are the starting values from `docs/verification-plan.md`; the final values are fixed on the validation split and stored in `model_versions`. Details of the data sources and the labelling guideline are in `docs/dataset-plan.md`.
