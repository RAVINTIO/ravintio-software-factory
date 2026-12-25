# Design - 0000015-denial-limits-and-ci-pins

## Feature
- Problem: a hostile page can fill `security_events` with one event for each request, and nothing removes old events. CI also builds gitleaks with a floating Go version, and no scheduled mutation run exists. Security reviewers and maintainers carry the risk.
- Adoption mode: standard-iterative (signal: `plan/_archive/0000010-operator-identity-and-cost-limits-2026-12-25/` exists)
- Feature ID: 0000015-denial-limits-and-ci-pins
- Version: 0.11.0 (minor bump from 0.10.0)
- Discovery: see `plan/current/discovery.md`

## Product Layer
- User stories:
  - US-036: As a security reviewer, I rely on a limit of stored events for each subject, so a flood cannot fill the store
  - US-037: As an operator, I prune security events older than a set age, so that the store stops growing
  - US-038: As a maintainer, I rely on CI to check the gitleaks archive and run mutation weekly, so the gates stay sound
- Acceptance criteria confirmed: 3 (see `plan/current/feature-brief.md`)
- Constraints: every event that the limit drops adds to a count. A prune keeps every event younger than 90 days.
- Integrations: none new

## Architecture Layer
- Latency target: the limit adds one indexed count query before each stored event
- Availability target: a suppressed event never fails the use case that raised it
- Scalability target: one subject stores at most 100 events in an hour, so a flood grows the table by a fixed amount for each subject
- Security:
  - Auth strategy: `pruneSecurityEvents` accepts only the `human` role and an id that the operator directory lists, as ADR-0028 and ADR-0030 set.
  - The subject of an event is `actor:{actorId}`, or `entry:{entryId}` for a `blocked-request` event. A hostile page raises blocked requests under its journey entry, so the limit bounds it.
  - Events over the limit land nowhere and count on `ravintio.security.suppressed_events` with the event kind. Concurrent writes can each pass the count, so a subject can pass 100 by the number in flight.
  - CI downloads the gitleaks `v8.30.1` archive for `linux_x64` and checks it with `sha256sum -c` before use. CI no longer runs `go install`.
  - Data class: internal.
- Data privacy: the subject holds an actor id or a catalogue entry id, with no personal data
- Observability: new counters `ravintio.security.suppressed_events` and `ravintio.security.events_pruned`, and a span `security.prune`
- Cost boundary: the weekly workflow runs one job for at most 30 minutes

## Engineering Layer
- Stack: TypeScript 7 strict on Node.js 26 LTS, pnpm 12, Vitest 5, StrykerJS 10, `pg` 8, and GitHub Actions. Build target: local.
- Components:
  - `application`: adds `SECURITY_EVENT_LIMIT`, `securityEventSubject(event)`, and the limit in `recordSecurityEvent`. `security-retention.ts` holds `pruneSecurityEvents`.
  - `application`: the `SecurityEventSink` port gains `countSince(subject, since)` and `pruneBefore(before)`. `record` takes the subject as its second argument.
  - `application`: a new event kind `denied-security-prune`.
  - `test-support`: the in-memory store gains both methods, and the contract suite gains cases.
  - `adapters`: `PostgresSecurityEventStore` gains both methods and writes the subject. Migration 0010 adds the column, an index, and a wider kind check.
  - `quality-gates`: tests read `ci.yml` and `mutation.yml`.
- Data ownership: `application` owns security events (ADR-0029). Adapters store them.
- Deployment: none
- API versioning: none
- Dependency order: application, test-support, adapters, quality-gates.

### Event limit

- `SECURITY_EVENT_LIMIT` is `{ maxPerSubject: 100, windowMinutes: 60 }`.
- `recordSecurityEvent` counts the subject's events at or after clock now minus 60 minutes. At 100 or more, it stores nothing and counts the event as suppressed.
- Below 100, it stores the event with its subject and counts `ravintio.security.events` as before.

### Retention

- `pruneSecurityEvents(deps, { olderThanDays, actorId, role, reason, correlationId })`.
- A blank `actorId` or `correlationId`, or an age that is not a whole number from 90 to 3650, gives `invalid-command`.
- A role other than `human` gets `denied` with reason `role`. An unlisted id gets `denied` with reason `unregistered-operator`. Each denial stores a `denied-security-prune` event through `recordSecurityEvent`.
- Success removes events whose `occurredAt` is before clock now minus the age. It gives `{ kind: "pruned", removed, before }`.

### Schema

- Migration 0010 adds the nullable column `subject text` and an index on `(subject, occurred_at)`. Rows from before the migration hold no subject and fall outside every count.
- The same migration replaces the kind check with one that also allows `denied-security-prune`. The wider check keeps every stored row valid.

### CI

- `ci.yml` downloads the archive, checks it against the pinned SHA-256, and puts the binary on `GITHUB_PATH` before `pnpm install`.
- `.github/workflows/mutation.yml` runs on a weekly schedule and on `workflow_dispatch`. It has `contents: read` only, pins each action by SHA, and runs `pnpm mutate`.

### Ports

- `SecurityEventSink`: `record(event, subject)`, `countSince(subject, since)`, and `pruneBefore(before)`.

## Component Paths
- src/application/
- src/test-support/
- src/adapters/
- src/quality-gates/
- src/domain/
- .github/workflows/ci.yml
- .github/workflows/mutation.yml
- package.json
- pnpm-lock.yaml
- product.yml
- README.md
- docs/
- plan/

## Scope
- In:
  - The event limit, its counter, and `securityEventSubject`.
  - `pruneSecurityEvents`, the `denied-security-prune` kind, and the two port methods in memory and on PostgreSQL.
  - Migration 0010.
  - The pinned gitleaks download and the weekly mutation workflow.
- Out: a lockout of an actor after repeated denials, and automatic retention.
- Deferred:
  - ESLint and resilience tests, row 12.
  - The prune runbook and the alert on suppressed events, row 15.

## Assumptions
- gitleaks `v8.30.1` stays the current stable release - impact if wrong: CI runs an older scanner until a later row bumps the pin.

## Risks
- A flood hides a real attack in the suppressed count. Likelihood medium, impact medium. Mitigation: the first 100 events stay stored, and the counter shows the size of the flood.
- An operator prunes the trail of a recent incident. Likelihood low, impact high. Mitigation: the 90-day floor, and the prune needs a listed operator.
- The kind check replacement fails on a stored row. Likelihood low, impact medium. Mitigation: the new check allows every old kind, and the migration test runs on PostgreSQL.

## Dependencies
- Upstream: rows 1 to 10
- Downstream: row 15 writes the prune runbook and the alert rules
- Approved dependencies: none new

## Active Skills
None

## Skill Map
| Requirement | Best-fit Skill | Rationale |
|-------------|----------------|-----------|
| REQ-037 - security-event-limit | ravintio-implement | A store method, a contract suite, and a use case change suit the TDD loop |
| REQ-038 - security-event-retention | ravintio-implement | A use case and a store method suit the TDD loop |
| REQ-039 - ci-pins-and-campaign | ravintio-implement | Workflow tests suit the TDD loop |

## Repo Instructions
None

Agent confirmed against plan/north-star.md: yes // Date and Time confirmed: 25 Dec 2026 @ 12:22 PM UTC
