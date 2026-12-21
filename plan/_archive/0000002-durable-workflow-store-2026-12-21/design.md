# Design - 0000002-durable-workflow-store

## Feature
- Problem: workflow state lives in memory, so a crash loses it and two workers can claim one finding.
- Adoption mode: standard-iterative (signal: `plan/_archive/0000001-walking-skeleton-2026-12-21/` exists)
- Feature ID: 0000002-durable-workflow-store
- Version: 0.2.0 (minor bump from 0.1.0)
- Discovery: see `plan/current/discovery.md`

## Product Layer
- User stories:
  - US-004: As a workflow owner, I rely on a pure lease rule, so that only one worker holds a finding at a time
  - US-005: As a worker, I acquire, renew, and release a lease, so that my claim on a finding is explicit and expires
  - US-006: As an operator, I keep findings, events, and leases in PostgreSQL, so that a crash loses no committed work
- Acceptance criteria confirmed: 6 (see `plan/current/feature-brief.md`)
- Constraints: domain stays pure. SQL uses parameters only. The database URL comes from `DATABASE_URL`.
- Integrations: PostgreSQL

## Architecture Layer
- Latency target: one transition commit under 50 ms p95 on the CI database
- Availability target: deferred to row 8, recorded in scope
- Scalability target: 10 concurrent commits of one version leave exactly one winner
- Security: no network listener. The adapter reads `DATABASE_URL` from the environment. Parameterised queries only. Data class: internal, no personal data.
- Data privacy: no regulated data
- Observability: events keep their correlation id. OpenTelemetry arrives in row 8.
- Cost boundary: not constrained

## Engineering Layer
- Stack: TypeScript 7 strict on Node.js 26 LTS, pnpm 12, Vitest 5, StrykerJS 10, `pg` 8.23.1, PostgreSQL 19 in CI. Build target: local.
- Components:
  - `domain`: adds `decideLease`, a pure lease rule.
  - `application`: adds the `LeaseStore` port and the `acquireLease` and `releaseLease` use cases.
  - `test-support`: adds `InMemoryLeaseStore` and port contract suites.
  - `adapters` (new): `PostgresFindingStore`, `PostgresLeaseStore`, and `migrate`.
- Data ownership: `application` owns findings, transition events, idempotency records, and work leases (ADR-0004). `adapters` stores them through the ports and owns no data of its own.
- Deployment: none. Workers create a `pg.Pool` and pass it to the adapters.
- API versioning: not applicable
- Dependency order: domain, application, test-support, adapters.

### Lease rule

| Existing lease | Request | Outcome |
|----------------|---------|---------|
| none | valid | `granted` until now plus ttl |
| live, same holder | valid | `granted` with a later expiry and the same token |
| live, other holder | valid | `held` with holder and expiry |
| expired | valid | `granted` to the new holder |
| any | blank holder or ttl outside 1 to 3600 seconds | `rejected` |

## Component Paths
- src/domain/
- src/application/
- src/test-support/
- src/adapters/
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
- In: lease rule, lease use cases and port, in-memory lease store, contract suites, PostgreSQL adapters, migrations, and a CI database service.
- Out: queues, object storage, HTTP, and lease checks inside `transitionFinding`.
- Deferred:
  - Fixer lease enforcement, row 7. Until then a fixer may transition without a lease.
  - Pause, drain, and replay, row 8.

## Assumptions
- SQL that runs on PostgreSQL 16 also runs on 19 - impact if wrong: CI fails, and the SQL needs a version-specific change.

## Risks
- A missing database lets the integration suite skip silently. Likelihood medium, impact high. Mitigation: `REQUIRE_DATABASE=1` in CI fails the run.
- Lock waits slow concurrent commits. Likelihood low, impact medium. Mitigation: one row lock per finding, short transactions.

## Dependencies
- Upstream: 0000001-walking-skeleton
- Downstream: rows 3 to 9
- Approved dependencies: pg 8.23.1 (runtime, adapters), @types/pg 8.23.1 (dev). Earlier approvals stay.

## Active Skills
None

## Skill Map
| Requirement | Best-fit Skill | Rationale |
|-------------|----------------|-----------|
| REQ-005 - lease-policy | ravintio-implement | Pure domain rule suits the TDD loop |
| REQ-006 - lease-use-cases | ravintio-implement | Ports and fakes suit the TDD loop |
| REQ-007 - postgres-adapters | ravintio-implement | Contract tests drive the adapter |

## Repo Instructions
None

## Confirmation

Agent confirmed against plan/north-star.md: yes // Date and Time confirmed: 21 Dec 2026 @ 08:54 AM UTC
