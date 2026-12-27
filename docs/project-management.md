# Project Management

## 1. Team and Responsibilities
| Team Member | Role | Key Responsibilities |
|---|---|---|
| Marat Danial Samaluly | Sole developer | Dataset and ML model, Go API, PostgreSQL, React/TS frontend, CI/CD, deployment, testing, security, documentation |
| Konstantin Latuta | Supervisor | Reviews, architectural guidance, quality assurance |

### 1.1 Team change record
| Date | Change | Consequence |
|---|---|---|
| 30 October 2026 | Abdikasym Nurbakyt Narimanuly left the project team; the project continues as an individual project of Marat Danial Samaluly | All open YouTrack tasks reassigned to Marat Danial; scope reviewed (see `docs/charter.md`, section 4.1); supervisor informed in Microsoft Teams on 11 December 2026 |

Contributions of Abdikasym Nurbakyt before the change (as recorded in Git and YouTrack): participation in literature review and existing-systems research, the relevance survey (merge of PR #11), review of pull requests, and `docs/supervisor-feedback.md` (DIP-12). These parts are credited to him; all later work is done by Marat Danial.

## 2. Project Management Tools
- **Version Control**: GitHub ([fraud-guard](https://github.com/doni9977/fraud-guard))
- **Task Tracking**: YouTrack project DIP — https://fg-diploma.youtrack.cloud/projects/DIP
- **Communication**: Microsoft Teams with the supervisor (requests and answers are recorded in `supervisor-feedback.md`)
- **Documentation**: Markdown files in /docs directory
- **Design**: Figma (for UI/UX mockups)

## 3. Development Workflow
- Every work item is a YouTrack task (DIP-n) with an assignee, priority, due date and acceptance criteria.
- Work is done in a task branch named after the task, e.g. `DIP-7-diagrams`, never directly in `main`.
- Commit messages start with the task ID, e.g. `DIP-7: Add architecture diagrams`.
- Changes reach `main` only through a pull request that references the task and describes how the work was checked. Since the project became individual, the author reviews each pull request against its acceptance criteria before merging; the supervisor reviews progress at checkpoints.
- The pull request link is added to the YouTrack task; the task is closed only when its acceptance criteria are met.
- Each pre-defense submission is marked with a Git tag: `pre-defense-1`, `pre-defense-2`, `final-pre-defense`.

## 4. Project Milestones

The current milestones (M1–M8) and the sprint plan for Weeks 3–10 are in [`project-plan.md`](project-plan.md). The pre-defense milestones below this line are kept as the history of the team phase.

## 5. Sprint Plan (Pre-defense 1)
| Week | Danial | Nurbakyt (until team change) |
|---|---|---|
| Oct 6-12 | Project setup, proposal draft | Literature review research |
| Oct 13-19 | Technology comparison, requirements | Literature review, existing systems |
| Oct 20-24 | Architecture, diagrams, verification plan | Prototype, UX mockups, verification plan |

## 6. Risk Management

The current risk register with probability, impact in hours and money, exposure, owner and response is [`risk-register.md`](risk-register.md). The earlier qualitative list (R1–R10, October 2026) was replaced by it in PA2.

## 7. Dependencies
```mermaid
flowchart LR
    A["Dataset Preparation"] --> B["Model Training"]
    B --> C["ML Service API"]
    D["API Design"] --> E["Backend Implementation"]
    C --> F["Integration"]
    E --> F
    G["UI/UX Design"] --> H["Frontend Implementation"]
    H --> F
    F --> I["Deployment"]
    I --> J["Testing"]
    K["Channel Ingestion Contract"] --> L["Telegram bot and Android SMS app"]
    L --> F
```

## 8. Communication Plan
- **Supervisor**: progress review, architectural decisions and scope changes in Microsoft Teams; no answer since the request of 11 December 2026
- **Code reviews**: the author checks each pull request against its acceptance criteria, and CI must pass before merging
- **Documentation reviews**: Shared Google Drive / GitHub for collaborative editing
