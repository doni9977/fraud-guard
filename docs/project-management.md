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
- **Communication**: Telegram group + weekly in-person/online meetings with supervisor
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
| # | Milestone | Deadline | Deliverables |
|---|---|---|---|
| 1 | Pre-defense 1 | October 24, 2026 | Analysis, design, documentation, architecture, prototype |
| 2 | Pre-defense 2 | To be agreed | Basic ML model, working API, and frontend prototype |
| 3 | Final pre-defense | To be agreed | Complete platform, optimized model, full testing, and documentation |

## 5. Sprint Plan (Pre-defense 1)
| Week | Danial | Nurbakyt (until team change) |
|---|---|---|
| Oct 6-12 | Project setup, proposal draft | Literature review research |
| Oct 13-19 | Technology comparison, requirements | Literature review, existing systems |
| Oct 20-24 | Architecture, diagrams, verification plan | Prototype, UX mockups, verification plan |

## 6. Risk Management

| # | Risk | Probability | Impact | Mitigation Strategy |
|---|---|---|---|---|
| R1 | Insufficient or biased training dataset | Medium | High | Use multiple public datasets (SMS Spam Collection, Kaggle phishing datasets), apply data augmentation techniques |
| R2 | Low ML model accuracy | Medium | High | Start with well-proven classical models, iteratively improve, consider ensemble methods |
| R3 | Integration issues between Go backend and Python ML service | Medium | Medium | Define clear API contracts early, use Docker for consistent environments |
| R4 | Cloud deployment limitations (free tier) | Low | Medium | Design for minimal resource usage, use efficient model formats (ONNX) |
| R5 | Team member unavailability | Occurred (30 Oct 2026) | High | Project continues individually; scope reduced to the agreed MVP; detailed documentation kept |
| R6 | Scope creep | Medium | Medium | Strict adherence to MoSCoW priorities, regular scope reviews with supervisor |
| R7 | Data privacy concerns with user-submitted messages | Low | High | Implement data retention policy, no permanent storage of message content |
| R8 | SMS or Telegram platform restrictions | Medium | High | Keep the web MVP independent, define a stable ingestion contract, and keep a test adapter in CI so the flow can be demonstrated if a platform blocks a channel |
| R9 | False positive warning affects user trust | Medium | High | Show confidence and reasons, provide feedback, and warn without deleting or blocking messages |
| R10 | Duplicate or delayed external delivery | Medium | Medium | Use message identifiers, idempotency keys, timeouts, and explicit delivery status |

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
- **Weekly supervisor meetings**: Progress review, architectural decisions, blocker resolution
- **Daily team sync**: Brief status update via Telegram
- **Code reviews**: All pull requests reviewed before merging
- **Documentation reviews**: Shared Google Drive / GitHub for collaborative editing
