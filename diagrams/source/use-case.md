# Use Case Diagram

Purpose: shows what each actor can do with the platform. IDs match the use case table in `docs/architecture.md`.

```mermaid
---
config:
  layout: elk
---
flowchart LR
    user["«actor»<br/><b>End user</b>"]
    tg["«actor»<br/><b>Telegram bot adapter</b>"]
    sms["«actor»<br/><b>Android SMS app</b>"]

    subgraph system["FraudGuard platform"]
        uc1(["UC-01 Submit message for analysis"])
        uc2(["UC-02 View result with explanation"])
        uc3(["UC-03 View analysis history"])
        uc6(["UC-06 Ingest message from a channel"])
        analyze(["Analyse message with ML model"])
        uc7(["UC-07 Receive high-risk warning"])
        uc5(["UC-05 Access API documentation"])
        uc9(["UC-09 Monitor system health"])
        uc4(["UC-04 Give feedback on a result"])
        uc8(["UC-08 View analytics dashboard"])
        uc10(["UC-10 Manage connected sources"])
        uc11(["UC-11 Create and manage an account"])
    end

    admin["«actor»<br/><b>Administrator</b>"]
    dev["«actor»<br/><b>Integrator</b>"]

    user --- uc1
    user --- uc2
    user --- uc3
    user --- uc4
    user --- uc10
    user --- uc11
    tg --- uc6
    sms --- uc6

    uc1 -. "«include»" .-> analyze
    uc6 -. "«include»" .-> analyze
    uc7 -. "«extend»<br/>[risk = Fraudulent]" .-> uc1
    uc7 -. "«extend»<br/>[risk = Fraudulent]" .-> uc6

    uc5 --- dev
    uc9 --- admin
    uc8 --- admin

    classDef actor fill:#ffffff,stroke:#374151,color:#111827
    classDef uc fill:#eff6ff,stroke:#1d4ed8,color:#111827
    classDef internal fill:#f9fafb,stroke:#6b7280,color:#111827
    class user,tg,sms,admin,dev actor
    class uc1,uc2,uc3,uc4,uc5,uc6,uc7,uc8,uc9,uc10,uc11 uc
    class analyze internal
```

**Notation.** Solid lines are UML associations between an actor and a use case. «include» points from the base use case to the always-executed one; «extend» points from the optional use case to the base use case, with the extension condition in brackets.

**Decisions.** Web analysis (UC-01) and channel ingestion (UC-06) share one analysis use case, so both channels get the same model, thresholds and explanation. The warning (UC-07) extends both only when the result is Fraudulent; Suspicious results show advice in the result itself. An account (UC-11) is optional: it is needed only to manage sources (UC-10) and to see the history on another device. The dashboard (UC-08) needs an account with the administrator role.
