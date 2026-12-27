# System Context Diagram

Purpose: shows FraudGuard as one system, the people who use it and the external systems it depends on. Internal parts are shown in the component diagram.

```mermaid
---
config:
  layout: elk
---
flowchart LR
    user["«person»<br/><b>End user</b><br/>has received a suspicious message"]
    admin["«person»<br/><b>Administrator</b><br/>monitors the service and model quality"]
    dev["«person»<br/><b>Integrator</b><br/>calls the public API"]

    platform["<b>FraudGuard platform</b><br/>web application, REST API, ML service,<br/>Telegram bot adapter, Android SMS app<br/><br/>estimates the fraud probability of a text message,<br/>returns risk level, indicators and safety advice"]

    tgapi["«external system»<br/><b>Telegram Bot API</b><br/>delivers messages forwarded to the bot"]
    android["«external system»<br/><b>Android SMS inbox</b><br/>incoming SMS on the user's phone"]
    mail["«external system»<br/><b>Mail server</b><br/>delivers the link for a new password"]
    hosting["«external system»<br/><b>Cloud hosting</b><br/>Vercel, Render, managed PostgreSQL"]

    user -->|"pastes a message, reads result<br/>(browser, HTTPS)"| platform
    user -->|"forwards a message to the bot"| tgapi
    tgapi <-->|"webhook update / reply with warning"| platform
    android -->|"new SMS, read with user permission"| platform
    admin -->|"health checks, analytics (HTTPS)"| platform
    dev -->|"REST API (HTTPS)"| platform
    platform -->|"password recovery (SMTP, TLS)"| mail
    platform -.->|"runs on"| hosting

    classDef system fill:#dbeafe,stroke:#1d4ed8,stroke-width:2px,color:#111827
    classDef person fill:#ffffff,stroke:#374151,color:#111827
    classDef external fill:#f3f4f6,stroke:#6b7280,color:#111827
    class platform system
    class user,admin,dev person
    class tgapi,android,mail,hosting external
```

**Elements.** Three human roles and four external systems. The Telegram bot adapter and the Android SMS app are developed in this project, so they are inside the platform boundary; Telegram's servers and the phone's SMS inbox are not.

**Decisions and alternatives.** Messages reach the platform only when the user sends, forwards or permits them (no carrier-level interception, which is out of scope). An alternative was to accept e-mail forwarding; it was left out because the survey showed SMS and messengers as the main channels.

**Limitations.** The SMS app works on Android only: iOS does not allow third-party apps to read SMS.
