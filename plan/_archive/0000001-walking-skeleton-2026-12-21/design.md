# Design - 0000001-walking-skeleton

## Feature
- Problem: later roadmap rows have no deterministic workflow core and no build that rejects weak tests.
- Adoption mode: greenfield (signal: no archive, no `docs/about.md`, no overrides, `src/` holds only `README.md`)
- Feature ID: 0000001-walking-skeleton
- Version: 0.1.0 (greenfield baseline)
- Discovery: see `plan/current/discovery.md`

## Product Layer
- User stories:
  - US-001: As a maintainer, I run one check command, so that every change gets type checks, tests, and mutation gates
  - US-002: As a workflow owner, I rely on a pure state machine with one role per transition, so that no worker skips a stage
  - US-003: As a reviewer, I run a demo that records each transition through fakes, so that I see who acted and why
- Acceptance criteria confirmed: 6 (see `plan/current/feature-brief.md`)
- Constraints: domain imports no browser, model, network, or persistence module. Current stable dependencies with a committed lockfile.
- Integrations: none

## Architecture Layer
- Latency target: deferred to row 2, recorded in scope. No I/O exists in this row.
- Availability target: deferred to row 8, recorded in scope. No service runs in this row.
- Scalability target: deferred to row 2, recorded in scope.
- Security: no network surface and no authentication. Authorisation is a code table that maps each transition to one role. A role denial reaches the `SecurityEventSink` port. Data class: internal, no personal data.
- Data privacy: no regulated data
- Observability: events carry a correlation id. OpenTelemetry arrives in row 8.
- Cost boundary: not constrained

## Engineering Layer
- Stack: TypeScript 7 strict on Node.js 26 LTS, pnpm 12 workspaces, Vitest 5, StrykerJS 10 with the Vitest runner, GitHub Actions. No frontend, database, ORM, IaC, cloud, or compute. Build target: local.
- Components:
  - `domain`: finding states, transition table, role authority, and immutable transition events. Pure functions only.
  - `application`: use cases and ports that apply domain decisions to a store, with optimistic concurrency and idempotency.
  - `test-support`: deterministic fakes for every application port.
- Data ownership: `application` owns finding state and transition events through the `FindingStore` port. The in-memory store in `test-support` implements it for tests and the demo.
- Deployment: none. Node runs TypeScript sources through type stripping, and `pnpm demo` runs the walk.
- API versioning: not applicable
- Dependency order: domain, then test-support and application.

### State machine (brief section 6)

| From | To | Role |
|------|----|------|
| (none) | Candidate | discovery |
| Candidate | Triaging | triage |
| Triaging | Duplicate, Rejected, Ready | triage |
| Ready | InProgress | fixer |
| InProgress | PrOpen, Blocked | fixer |
| PrOpen | HumanDecision | human |
| HumanDecision | Resolved, Blocked | human |

Duplicate, Rejected, Resolved, and Blocked are terminal in this row. Ready and PrOpen need at least one evidence reference.

## Component Paths
- src/domain/
- src/application/
- src/test-support/
- .github/workflows/
- package.json
- pnpm-workspace.yaml
- pnpm-lock.yaml
- tsconfig.json
- vitest.config.ts
- product.yml
- README.md
- docs/
- plan/

## Scope
- In: workspace and CI, state machine and authority table, transition events, transition use case with concurrency and idempotency, security event sink, demo.
- Out: PostgreSQL, leases, queues, object storage, browser, model calls, HTTP, merge, deploy, and release.
- Deferred:
  - Durable storage and leases, row 2. Nothing here depends on them.
  - Deferred triage outcome and unblocking, row 5. Blocked stays terminal until then.
  - ESLint, row 9. typescript-eslint does not yet declare TypeScript 7 support.

## Assumptions
- Node 26 type stripping runs workspace sources through symlinks - impact if wrong: add a `tsc` build step to each component.
- StrykerJS 10 runs on Vitest 5 - impact if wrong: pin the newest Vitest that the runner supports and record it.

## Risks
- Mutation runs slow CI past 10 minutes. Likelihood low, impact medium. Mitigation: incremental mode later, small packages now.
- TypeScript 7 tooling gaps. Likelihood medium, impact low. Mitigation: type check with `tsc --noEmit` only.

## Dependencies
- Upstream: none
- Downstream: every later roadmap row
- Approved dependencies: typescript, vitest, @vitest/coverage-v8, @stryker-mutator/core, @stryker-mutator/vitest-runner, @types/node. All dev only. Overrides: qs ^6.17.2 and minimatch ^11.0.20 (ADR-0005).

## Active Skills
None

## Skill Map
| Requirement | Best-fit Skill | Rationale |
|-------------|----------------|-----------|
| REQ-001 - workspace-and-ci | ravintio-implement | Config and CI land with a smoke test |
| REQ-002 - finding-state-machine | ravintio-implement | Pure domain logic suits the TDD loop |
| REQ-003 - transition-use-case-and-demo | ravintio-implement | Ports and fakes suit the TDD loop |

## Repo Instructions
None

## Confirmation

Agent confirmed against plan/north-star.md: yes // Date and Time confirmed: 21 Dec 2026 @ 08:19 AM UTC
