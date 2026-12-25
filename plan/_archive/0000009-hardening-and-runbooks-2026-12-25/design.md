# Design - 0000009-hardening-and-runbooks

## Feature
- Problem: secrets reach GitHub before any local check, checkpoints can store a credential and grow without limit, and denied actions live only in memory.
- Adoption mode: standard-iterative (signal: `plan/_archive/0000008-operations-and-observability-2026-12-25/` exists)
- Feature ID: 0000009-hardening-and-runbooks
- Version: 0.9.0 (minor bump from 0.8.0)
- Discovery: see `plan/current/discovery.md`
- Runbooks moved to roadmap row 13. The feature id keeps its name.

## Product Layer
- User stories:
  - US-029: As a maintainer, I run a secret scan in every local check and CI run, so that no credential reaches a commit on GitHub
  - US-030: As an operator, I rely on the gate to refuse a step whose command holds a credential, so that no checkpoint stores one
  - US-031: As an operator, I prune old finished and failed checkpoints, so that the table stays bounded and replay links stay whole
  - US-032: As a security reviewer, I read denied actions from PostgreSQL, so that the audit trail survives a restart
- Acceptance criteria confirmed: 4 (see `plan/current/feature-brief.md`)
- Constraints: only the human role prunes checkpoints. Pruning never deletes a control event or a `started` checkpoint.
- Integrations: the gitleaks binary in local checks and CI

## Architecture Layer
- Latency target: the credential check adds one pass over the step command before the gate stores a checkpoint
- Availability target: a failed secret scan fails `pnpm check` and the CI job
- Scalability target: pruning runs as one statement in one transaction
- Security:
  - gitleaks runs with its default rules and no path allowlist. A test fixture uses `test-` values that no rule matches.
  - `hasCredential` matches what `redactText` treats as a credential: JWTs, bearer values, provider keys, URL user info, and secret query names. Emails do not count.
  - The gate refuses a step whose command holds a credential. It never redacts the command, so a replay runs the same step.
  - `recordSecurityEvent` redacts the URL of a `blocked-request` event before any sink stores it.
  - Data class: internal.
- Data privacy: no checkpoint and no security event stores a credential
- Observability: `pruneCheckpoints` adds a span and a counter of removed checkpoints. A denied prune counts as a security event
- Cost boundary: none of this adds a model call

## Engineering Layer
- Stack: TypeScript 7 strict on Node.js 26 LTS, pnpm 12, Vitest 5, StrykerJS 10, `pg` 8, and gitleaks v8.30.1. Build target: local.
- Components:
  - `domain`: adds `hasCredential(text)` beside `redactText`.
  - `application`: adds the credential check to `runWorkerStep`, `pruneCheckpoints`, the `SecurityEventStore` port, a `denied-checkpoint-prune` security event, and URL redaction in `recordSecurityEvent`.
  - `test-support`: adds `pruneCheckpoints` to `InMemoryWorkerStore`, `recent` to `RecordingSecuritySink`, and `securityEventStoreContract`.
  - `adapters`: adds `pruneCheckpoints` to `PostgresWorkerStore`, `PostgresSecurityEventStore`, and `migrations/0008-security-events.sql`.
  - `quality-gates` (new): a test that runs gitleaks with `.gitleaks.toml` against scratch repositories.
- Data ownership: `application` owns checkpoints and security events (ADR-0004). Adapters store them.
- Deployment: none
- API versioning: none
- Dependency order: domain, application, test-support, adapters, quality-gates.

### Secret scan

- `.gitleaks.toml` at the repository root extends the default rules and adds no allowlist.
- The root `secrets` script runs `gitleaks git --no-banner --redact --config .gitleaks.toml`. `pnpm check` runs it first.
- CI checks out the full history, installs gitleaks v8.30.1 with `go install`, and sets `REQUIRE_GITLEAKS=1`.
- The quality-gates test writes a random high-entropy `api_key` value into a scratch repository and expects exit 1. A clean repository and one with `test-key` both exit 0. No secret-like literal sits in the test source.
- Without gitleaks on `PATH`, the test skips unless `REQUIRE_GITLEAKS=1`.

### Step credential check

- `runWorkerStep` keeps the remote URL check from feature 8 first.
- It then runs `hasCredential` on the JSON of the step command. A match gives `invalid-command` with the detail `the step command holds a credential`, before any checkpoint.
- A catalogue route such as `/checkout?token=x` counts, because discovery turns it into a URL.

### Retention

- `pruneCheckpoints(deps, { olderThanDays, actorId, role, correlationId })` accepts a whole number of days from 1 to 3650.
- A non-human role gets `denied` and a `denied-checkpoint-prune` security event.
- The cutoff is the clock time minus the days. The store removes `finished` and `failed` checkpoints whose finish time is before the cutoff.
- The store keeps any checkpoint that a kept checkpoint names in `replay_of`, through the whole chain.
- The outcome is `{ kind: "pruned", removed, before }`.

### Security events

- Migration 0008 adds `security_events`: a `seq` identity, the kind with a check constraint, the time, the correlation id, and the whole event as `jsonb`.
- `SecurityEventStore` extends `SecurityEventSink` with `recent(limit)`, newest first by `seq`.

### Ports

- `WorkerStore` gains `pruneCheckpoints(before)`, which returns the removed count.
- `SecurityEventStore`: `record(event)` and `recent(limit)`.

## Component Paths
- src/domain/
- src/application/
- src/test-support/
- src/adapters/
- src/quality-gates/
- ./.gitleaks.toml
- .github/workflows/ci.yml
- package.json
- pnpm-lock.yaml
- product.yml
- README.md
- docs/
- plan/

## Scope
- In:
  - The secret scan in `pnpm check` and CI, with its test.
  - `hasCredential` and the gate check.
  - `pruneCheckpoints` and the store methods.
  - The `SecurityEventStore` port, its fake, its contract suite, and `PostgresSecurityEventStore` with migration 0008.
- Out: deletion of control events, retention of observations and evidence, and a prune scheduler.
- Deferred:
  - Operator identity, cost limits, resilience tests, and a mutation campaign, row 10.
  - The fix check sandbox, row 11.
  - The worker runtime and an operator CLI, row 12.
  - Runbooks, row 13.

## Assumptions
- The default gitleaks rules match the credential kinds this project handles - impact if wrong: a provider key with no default rule passes the scan.

## Risks
- The credential check refuses a valid catalogue route with a query name such as `promo_code`. Likelihood medium, impact low. Mitigation: the check matches the redaction rules, which would strip that value from evidence anyway.
- Pruning breaks a replay link. Likelihood low, impact medium. Mitigation: the store keeps every checkpoint that a kept checkpoint names.
- A developer without gitleaks cannot run `pnpm check`. Likelihood high, impact low. Mitigation: the README names the install command.

## Dependencies
- Upstream: rows 1 to 8
- Downstream: row 12 runs `pruneCheckpoints` and reads security events from the operator CLI. Row 13 documents both
- Approved dependencies: gitleaks v8.30.1 as a tool in local checks and CI. No new npm package.

## Active Skills
None

## Skill Map
| Requirement | Best-fit Skill | Rationale |
|-------------|----------------|-----------|
| REQ-030 - step-credential-check | ravintio-implement | A pure check and a gate change suit the TDD loop |
| REQ-031 - checkpoint-retention | ravintio-implement | A use case, a fake, and a contract suite suit the TDD loop |
| REQ-032 - security-event-store | ravintio-implement | A port, a fake, and a contract suite suit the TDD loop |
| REQ-033 - secret-scan | ravintio-implement | A test against the real binary suits the TDD loop |

## Repo Instructions
None

## Confirmation

Agent confirmed against plan/north-star.md: yes // Date and Time confirmed: 25 Dec 2026 @ 11:17 AM UTC
