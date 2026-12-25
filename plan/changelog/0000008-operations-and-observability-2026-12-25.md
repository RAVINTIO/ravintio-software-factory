# Changelog (0000008-operations-and-observability, 25 DEC 2026)

**Feature:** Operations and observability
**Version:** 0.8.0
**PR:** [#8](https://github.com/ravintio/ravintio-software-factory/pull/8). The north-star skill sets the link in its post-merge commit.

## What changed

- `src/domain`: `decideWorkerControl` and `mayStartStep` hold the pause, resume, drain, and revoke rule. Revoked is terminal.
- `src/application`: `controlWorker` lets a human change a worker's state with an audit event. Any other role gets `denied` and a security event.
- `src/application`: `runWorkerStep` gates every discovery, triage, and fix step and stores one checkpoint for each. `replayCheckpoint` reruns a stored step for a human.
- `src/application`: a `Telemetry` port with spans, counters, and histograms. Steps, controls, transitions, model calls, browser sessions, and security events emit signals. An allowlist filter drops free-text attributes.
- `src/test-support`: `InMemoryWorkerStore`, `workerStoreContract`, and `RecordingTelemetry`, wired into `fakeDependencies`.
- `src/adapters`: `PostgresWorkerStore` and migration 0007 with three additive tables.
- `src/observability`: a new component. `OpenTelemetryTelemetry` implements the port on `@opentelemetry/api` 1.10.0.
- ADR-0024 to ADR-0026.

## Why

Brief 13 asks every worker to support pause, drain, revoke, and replay from an auditable checkpoint. The north star asks for observability of worker activity, model calls, browser sessions, transitions, costs, and failures. The system emits OpenTelemetry, so an operator's existing platform shows the signals.

## Deviations

- The worker store guards each control by the stored version, not the state. A pause, resume, and pause race cannot pass unseen.
- npm marks `@opentelemetry/sdk-trace-base` deprecated. Tests use `@opentelemetry/sdk-trace` 3.2.0 instead.
- A denied replay event names the checkpoint's worker id, or `unknown` when no checkpoint has the id.
- Roadmap row 9 gains checkpoint retention, URL redaction in stored step commands, and an operator identity for worker controls.

## Validation results

- 1,424 tests pass in a clean clone with PostgreSQL 16 and Chromium. Mutation scores: domain 96.68 (break 90), application 95.09 (break 80).
- `pnpm audit`: 0 known vulnerabilities.
- All 6 checks verified by execution on PostgreSQL and the SDK's in-memory exporters.
- Security review: no open critical or high finding. Overall risk is low.

## Skipped phases

None
