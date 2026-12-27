# UX Prototype

## 1. Overview
This document describes the user interface design and key user interaction scenarios for the Intelligent Web Platform for Fraud Message Detection.

## 2. Design Principles
- **Simplicity**: Minimal steps to analyze a message
- **Clarity**: Clear, unambiguous presentation of results
- **Accessibility**: WCAG 2.1 AA compliance, responsive design
- **Trust**: Transparent explanation of ML classification

## 3. Key User Scenarios

The web workflow is the guaranteed core scenario. The Telegram bot and the Android SMS app are built on top of it: the same result is produced whether a message arrives from the web form, the SMS app or the Telegram bot.

### Scenario 1: Analyze a Message
1. User opens the platform homepage
2. User pastes a suspicious message into the text input field
3. User clicks the "Analyze" button
4. System displays a loading indicator
5. System shows the result: classification (Safe / Suspicious / Fraudulent), the risk in percent on a scale, the confidence score, and key indicators

### Scenario 2: View Analysis History
1. User navigates to the "History" page
2. System displays a list of previous analyses with date, snippet, and classification
3. User clicks on an entry to view full details

### Scenario 3: Report Incorrect Classification
1. After viewing a result, user clicks "Report Incorrect"
2. User selects the correct classification
3. System stores the feedback for future model improvement

### Scenario 4: Automatic Analysis from a Connected Channel
1. User forwards a message to the Telegram bot or allows the Android SMS app to read incoming SMS
2. The adapter submits the message and source metadata to the platform ingestion API
3. The platform analyzes the message using the same ML pipeline as web submissions
4. The platform displays the result in the web dashboard
5. For a high-risk result, the user receives a warning with reasons and safety advice

Automated tests use a test adapter with the same ingestion contract, so the flow can be checked without a phone or a Telegram account.

### Scenario 5: Create an Account and Connect a Source
1. User opens "Create an account" and enters an e-mail address and a password; Scenarios 1–3 work without this step
2. The history of this browser moves to the account and is available on every device where the user signs in
3. On the "Connected Sources" page the user adds the Telegram bot or the SMS app and copies the API key, which is shown once
4. Messages from the source appear in the history of the account

## 4. Wireframes

### 4.1 Homepage / Message Input
```
┌────────────────────────────────────────────────┐
│  🛡️ Fraud Message Detector              [■] │
├────────────────────────────────────────────────┤
│                                                │
│  Check if a message is fraudulent              │
│                                                │
│  ┌────────────────────────────────────────┐  │
│  │ Paste your suspicious message here...  │  │
│  │                                        │  │
│  │                                        │  │
│  │                                        │  │
│  └────────────────────────────────────────┘  │
│                                                │
│         [ 🔍 Analyze Message ]                  │
│                                                │
└────────────────────────────────────────────────┘
```

### 4.2 Analysis Result
```
┌────────────────────────────────────────────────┐
│  Analysis Result                               │
├────────────────────────────────────────────────┤
│                                                │
│  ⚠️  SUSPICIOUS  (Confidence: 87%)               │
│  ────────────────────────────────              │
│                                                │
│  Key Indicators:                               │
│  • Urgency language detected ("act now")        │
│  • Request for personal information             │
│  • Suspicious URL pattern                       │
│  • Grammar inconsistencies                      │
│                                                │
│  [ Analyze Another ]  [ Report Incorrect ]     │
│                                                │
└────────────────────────────────────────────────┘
```

### 4.3 History Page
```
┌────────────────────────────────────────────────┐
│  Analysis History                              │
├────────────────────────────────────────────────┤
│  Date        Message Preview     Result        │
│  ──────────  ──────────────  ───────────  │
│  Oct 19      "You won a pri..."  🔴 Fraud     │
│  Oct 18      "Your package..."   🟡 Suspicious│
│  Oct 18      "Meeting at 3..."   🟢 Safe      │
│  Oct 17      "Click here to..."  🔴 Fraud     │
│                                                │
└────────────────────────────────────────────────┘
```

## 5. Figma Prototype
> **Link**: https://text-wispy-10186308.figma.site/
>
> **Screenshots:** the key screens are saved in [`docs/figma`](figma/README.md) so they can be reviewed without Figma access.

Interactive prototype made in Figma. The main screen covers the key scenarios:
- **Overview:** number of analysed messages, high-risk messages, average confidence and connected sources
- **Quick analysis (UC-01):** message field with a 10,000 character limit, language selection (auto-detect, English, Russian, Kazakh) and the *Analyze message* button
- **Recent analyses (UC-02, UC-03):** latest results with source, short preview, risk label and confidence, and a link to the full history
- **Safety reminder:** short advice shown to the user

The numbers on the screens are demo values for the layout, not real statistics or model results.

### 5.1 Connected Sources
```
┌────────────────────────────────────────────────┐
│ Connected Sources                              │
├────────────────────────────────────────────────┤
│ SMS companion application          Planned     │
│ Telegram bot                       Planned     │
│ Automatic high-risk warnings       Enabled     │
└────────────────────────────────────────────────┘
```

### 5.2 High-Risk Warning
```
┌────────────────────────────────────────────────┐
│ ⚠️ HIGH-RISK MESSAGE DETECTED                 │
│ Source: Telegram bot / SMS                    │
│ Risk: 94% · Financial fraud                   │
│                                               │
│ • Urgent request for payment                  │
│ • Suspicious link detected                    │
│ • Sender impersonation indicators             │
│                                               │
│ Do not open links or share verification codes.│
│                         [View Analysis]       │
└────────────────────────────────────────────────┘
```

## 6. API Interface (for programmatic access)

The full contract is `src/backend/internal/api/openapi.yaml`. The response values below are illustrative, not model output.

The web form sends a random `X-Session-ID` (UUID) that links analyses to the history of the browser. After sign-in it also sends `Authorization: Bearer <access token>`, and the analyses belong to the account. `GET /api/v1/analyses` returns this history, `DELETE /api/v1/analyses` removes it.

| Group | Endpoints (after `/api/v1`) |
|---|---|
| Messages | `POST /analyze`, `POST /messages/ingest`, `POST /feedback` |
| History | `GET`, `DELETE /analyses`; `GET`, `DELETE /analyses/{id}`; `GET /stats` |
| Accounts | `POST /auth/register`, `/auth/login`, `/auth/refresh`, `/auth/logout`, `/auth/password/forgot`, `/auth/password/reset` |
| Profile | `GET`, `PATCH /users/me`; `POST /users/me/password`, `/users/me/delete` |
| Connected sources | `GET`, `POST /connections`; `PATCH`, `DELETE /connections/{id}` |
| Administrator | `GET /admin/stats`, `GET /admin/feedback` |

Every error has the form `{"error": "invalid_email", "message": "Enter a valid e-mail address."}`. A Postman collection with all endpoints is in [`docs/postman`](postman/README.md).

### Analyze a message from the web form
```json
POST /api/v1/analyze
Content-Type: application/json

{
  "message": "Congratulations! You've won a $1000 gift card. Click here to claim: http://suspicious-link.example",
  "language": "en",
  "source": "web"
}
```

```json
{
  "id": "a1b2c3d4",
  "classification": "fraudulent",
  "confidence": 0.94,
  "risk_level": "high",
  "indicators": [
    {"type": "reward_or_prize", "title": "Prize or reward", "evidence": "$1000 gift card", "severity": "high"},
    {"type": "suspicious_url", "title": "Suspicious link", "evidence": "http://suspicious-link.example", "severity": "high"},
    {"type": "urgency", "title": "Urgency language", "evidence": "Click here to claim", "severity": "medium"}
  ],
  "warning": {
    "show": true,
    "title": "High-risk message detected",
    "text": "Do not open links or share personal information."
  },
  "top_terms": [{"term": "gift", "weight": 0.41}],
  "source": "web",
  "language_supported": true,
  "model_version": "baseline-0.1",
  "processing_time_ms": 120
}
```

`confidence` is the position on the risk scale, where the thresholds of the model version correspond to 0.30 and 0.70; for `safe` it is one minus the position. `language_supported` is `false` when the model was not trained on the language and only the indicator rules were used.

### Message from an external channel
```json
POST /api/v1/messages/ingest
Content-Type: application/json
X-API-Key: <adapter key>

{
  "message_id": "tg-000123",
  "source": "telegram",
  "message": "Your account will be blocked today. Send the code from SMS.",
  "language": "en",
  "received_at": "2026-10-22T12:00:00Z"
}
```

The response has the same fields as `/api/v1/analyze`. Sending the same `source` and `message_id` again returns the existing analysis with `"duplicate": true` instead of creating a new one. `source` is `telegram` or `sms`.

### Report an incorrect result (FR-07)
```json
POST /api/v1/feedback
Content-Type: application/json

{
  "analysis_id": "a1b2c3d4",
  "correct_label": "safe",
  "comment": "This is my bank's real notification."
}
```

```json
{ "status": "recorded" }
```

`correct_label` is one of `safe`, `suspicious`, `fraudulent`. The comment is optional, up to 500 characters.

### Sign in (FR-06)
```json
POST /api/v1/auth/login
Content-Type: application/json

{ "email": "user@example.com", "password": "<password>" }
```

```json
{
  "access_token": "eyJhbGciOiJIUzI1NiIs...",
  "token_type": "Bearer",
  "expires_in": 900,
  "user": {
    "id": "6f1c2b7e-0d4a-4f0e-9a58-2f8d1c3b5a70",
    "email": "user@example.com",
    "name": "Aigerim",
    "role": "user",
    "created_at": "2026-12-27T09:00:00Z"
  }
}
```

The answer also sets the `fg_refresh` cookie, which scripts in the page cannot read. `POST /api/v1/auth/refresh` exchanges it for a new access token. The design is explained in [ADR-006](adr/ADR-006-accounts-jwt-and-server-session.md).
