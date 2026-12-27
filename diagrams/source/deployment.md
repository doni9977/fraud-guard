# Deployment Diagram

Purpose: shows where each part runs, the network boundaries and how releases reach production.

```mermaid
---
config:
  layout: elk
---
flowchart LR
    subgraph userdev["User devices"]
        browser["Web browser"]
        tgapp["Telegram app"]
        phone["Android phone<br/>FraudGuard SMS app (APK)"]
    end

    subgraph telegram["Telegram cloud"]
        tgapi["Telegram Bot API"]
    end

    subgraph vercel["Vercel"]
        cdn["Static hosting + CDN<br/>React SPA build"]
    end

    subgraph render["Render (cloud)"]
        subgraph public["Public services (HTTPS 443)"]
            api["Go API<br/>Docker container"]
            bot["Telegram bot adapter<br/>Docker container, webhook URL"]
        end
        subgraph private["Private network"]
            mlsvc["Python ML service<br/>Docker container, port 8000<br/>model artifact baked into image"]
        end
        pg[("Managed PostgreSQL<br/>TLS, daily backup per plan")]
    end

    smtp["Mail server<br/>password recovery"]

    subgraph ci["GitHub"]
        repo["Repository<br/>main branch, tags"]
        actions["GitHub Actions<br/>lint, tests, image build"]
    end

    browser -->|HTTPS| cdn
    browser -->|"HTTPS REST"| api
    tgapp --> tgapi
    tgapi -->|"HTTPS webhook"| bot
    bot -->|"HTTPS REST + API key"| api
    phone -->|"HTTPS REST + API key"| api
    api -->|"HTTP, private hostname"| mlsvc
    api -->|"SQL over TLS, 5432"| pg
    api -->|"SMTP over TLS"| smtp

    repo --> actions
    actions -.->|"deploy on merge to main"| render
    actions -.->|"deploy on merge to main"| vercel
```

**Decisions.** The ML service has no public address; only the Go API can call it. Secrets (database URL, `JWT_SECRET`, mail password, adapter API keys, Telegram bot token) are environment variables in Render and never stored in the repository. The model file is built into the ML image, so every deployed image has exactly one `model_version`. The web application and the API are on one site, because the browser sends the sign-in cookie only then (ADR-006): two subdomains of one domain, or a Vercel rewrite of `/api/v1/*` to the Go API.

**Alternatives.** A single VPS with Docker Compose was considered; managed hosting was chosen for automatic TLS and no server maintenance (see `docs/technology-comparison.md`). Docker Compose is still used for local development.

**Limitations.** Free plans may stop idle services, so the first request after a pause can be slow (cold start). Cold start is measured separately from the latency target (NFR-01). The Android app is installed from an APK, not from Google Play.
