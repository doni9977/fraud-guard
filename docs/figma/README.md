# Figma Screens

Screenshots of the Figma prototype ([published version](https://text-wispy-10186308.figma.site/)). The frontend in `src/frontend` is built from these screens. Numbers and names on the screenshots are demo values for the layout, not real statistics or model results.

| File | Screen | Requirements |
|---|---|---|
| [01-overview.png](01-overview.png) | Overview: statistics, quick analysis, safety reminder | FR-01, FR-08 |
| [02-overview-recent-analyses.png](02-overview-recent-analyses.png) | Overview: recent analyses table | FR-04 |
| [03-analyze-message.png](03-analyze-message.png) | Analyze a message: text, examples, language, source, consent | FR-01, FR-09, NFR-06 |
| [04-analysis-history.png](04-analysis-history.png) | Analysis history: search, filters, pagination, export | FR-04 |
| [05-connected-sources.png](05-connected-sources.png) | Connected sources: SMS app, Telegram bot, automatic warnings | FR-11, FR-12 |
| [06-api-documentation.png](06-api-documentation.png) | API documentation: endpoints, headers, request and response | FR-05, FR-11 |
| [07-settings-profile-notifications.png](07-settings-profile-notifications.png) | Settings: profile and notifications | FR-06, FR-12 |
| [08-settings-privacy-language.png](08-settings-privacy-language.png) | Settings: privacy, data deletion, interface language | NFR-06 |
| [09-analyzing.png](09-analyzing.png) | Analyzing state with progress steps | FR-02 |
| [10-analysis-result.png](10-analysis-result.png) | Analysis result: class, confidence, risk scale, warning, indicators | FR-02, FR-03, FR-12 |
| [11-analysis-result-details.png](11-analysis-result-details.png) | Analysis result: summary, next actions, highlighted message | FR-03, FR-07 |

## Differences in the implementation

- The Telegram bot is shown as **Planned**, not *Connected*: the adapter (DIP-24) does not exist yet.
- The *Demo states* button on the history screen was not implemented; it only switched mock data in Figma.
- Overview statistics are calculated from analyses stored in the browser instead of fixed demo numbers.
- "Encrypted processing" was changed to "Encrypted in transit", which describes HTTPS and does not claim more.
