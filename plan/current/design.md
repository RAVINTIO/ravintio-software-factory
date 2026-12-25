# Design - 0000008-operations-and-observability

## Feature
- Problem: an operator cannot stop, drain, or recover a worker, and the system emits no traces or metrics.
- Adoption mode: standard-iterative (signal: `plan/_archive/0000007-fixer-pull-request-2026-12-25/` exists)
- Feature ID: 0000008-operations-and-observability
- Version: 0.8.0 (minor bump from 0.7.0)
- Discovery: see `plan/current/discovery.md`

## Product Layer
- User stories:
  - US-025: As an operator, I rely on a pure control rule, so that pause, drain, revoke, and resume behave the same everywhere
  - US-026: As an operator, I control a worker and replay a stored step, so that I can recover work with a full audit trail
  - US-027: As an operator, I see spans and metrics for steps, transitions, model calls, and browser sessions, so that I can watch the system
  - US-028: As a platform owner, I receive the signals through OpenTelemetry, so that my existing platform shows them
- Acceptance criteria confirmed: 6 (see `plan/current/feature-brief.md`)
- Constraints: only the human role controls a worker or replays a step. Telemetry never carries free text, so it never carries page content, model text, or secrets.
- Integrations: the OpenTelemetry API, which the operator's process connects to its own SDK and exporter

## Architecture Layer
- Latency target: the gate adds one store read and two store writes to each step
- Availability target: a control command takes effect at the next step. A running step finishes
- Scalability target: one control state for each worker id
- Security:
  - Only the `human` role runs `controlWorker` or `replayCheckpoint`. Any other role gets `denied` and a `denied-worker-control` security event.
  - Revoked is terminal. A revoked worker never starts another step.
  - Telemetry attributes take ids, kinds, versions, numbers, booleans, and outcome codes only.
  - Data class: internal.
- Data privacy: a checkpoint stores the step command, which holds ids, the catalogue, and configuration. It holds no evidence text and no credential
- Observability: this row adds it. Each control command also leaves a stored audit event
- Cost boundary: telemetry adds no model call. Replay reruns one step, and the idempotent use cases skip work that already committed

## Engineering Layer
- Stack: TypeScript 7 strict on Node.js 26 LTS, pnpm 12, Vitest 5, StrykerJS 10, `pg` 8, and `@opentelemetry/api` 1.10.0. The SDK packages `@opentelemetry/sdk-trace-base` 2.12.0 and `@opentelemetry/sdk-metrics` 3.2.0 are dev only. Build target: local.
- Components:
  - `domain`: adds `WORKER_STATES`, `WORKER_COMMANDS`, `decideWorkerControl`, and `mayStartStep`.
  - `application`: adds the `WorkerStore` and `Telemetry` ports, `controlWorker`, `runWorkerStep`, `replayCheckpoint`, `TELEMETRY_NAMES`, and instrumentation in existing use cases.
  - `test-support`: adds `InMemoryWorkerStore`, `workerStoreContract`, and `RecordingTelemetry`.
  - `adapters`: adds `PostgresWorkerStore` and `migrations/0007-workers.sql`.
  - `observability` (new): `OpenTelemetryTelemetry`.
- Data ownership: `application` owns worker control state, control events, and checkpoints (ADR-0004). Adapters store them.
- Deployment: none
- API versioning: the OpenTelemetry API follows semver. The adapter pins 1.10.0 exactly
- Dependency order: domain, application, test-support, adapters, observability.

### Control rule

| From | pause | resume | drain | revoke |
|------|-------|--------|-------|--------|
| running | paused | refused `already-running` | draining | revoked |
| paused | refused `already-paused` | running | draining | revoked |
| draining | refused `draining` | running | refused `already-draining` | revoked |
| revoked | refused `revoked` | refused `revoked` | refused `revoked` | refused `revoked` |

- `mayStartStep(state)` is true only for running.
- Paused and draining both refuse new steps. Drain marks a worker for shutdown, so pause no longer applies to it.

### Gate and checkpoint

`runWorkerStep(deps, { workerId, step, correlationId, replayOf? })` runs one step:

1. A blank worker or correlation id gives `invalid-command`.
2. The stored state, or running when none exists, must pass `mayStartStep`. Otherwise the result is `held` with the state, and no checkpoint.
3. The store records a started checkpoint: id, worker id, step kind, the step command, `replayOf`, the correlation id, and the start time.
4. The step runs `runDiscovery`, `triageFinding`, or `fixFinding` by its kind.
5. The store finishes the checkpoint with the outcome kind, or with `failed` and the error class name. A thrown error rethrows.
6. The result is `ran` with the checkpoint id and the use case outcome.

`replayCheckpoint(deps, { checkpointId, actorId, role, correlationId })` checks the human role, reads the checkpoint, and calls `runWorkerStep` with the stored step and `replayOf`. The use cases keep their idempotency keys, so a committed move replays as its stored outcome.

### Controls

`controlWorker(deps, { workerId, command, actorId, role, reason, correlationId })`:

1. A blank field gives `invalid-command`.
2. A role other than human gives `denied` and records a `denied-worker-control` security event.
3. `decideWorkerControl` on the stored state gives `refused` with its reason, or the next state.
4. The store writes the next state and one audit event together, guarded by the version it read. A lost race gives `conflict`.

### Telemetry

- Port: `span(name, attributes, run)`, `count(name, value, attributes)`, and `record(name, value, attributes)`.
- Spans: `worker.step`, `worker.control`, `finding.transition`, `model.call`, and `browser.session`. Each carries `correlation.id` and its outcome.
- Counters: `ravintio.worker.steps`, `ravintio.worker.controls`, `ravintio.finding.transitions`, `ravintio.model.calls`, `ravintio.model.tokens`, `ravintio.browser.sessions`, `ravintio.browser.blocked_requests`, and `ravintio.security.events`.
- Histograms: `ravintio.worker.step.duration` in milliseconds, and `ravintio.model.cost` in USD.
- `fakeDependencies` gives `RecordingTelemetry`. A worker gives `OpenTelemetryTelemetry`.
- The adapter records an exception on a span by its error class name only.

### Ports

- `WorkerStore`: `getControl(workerId)`, `applyControl(event, expectedVersion)`, `controlEvents(workerId)`, `startCheckpoint(record)`, `finishCheckpoint(id, result)`, `getCheckpoint(id)`, and `checkpoints(workerId, limit)`.
- `Telemetry`: as above.

## Component Paths
- src/domain/
- src/application/
- src/test-support/
- src/adapters/
- src/observability/
- package.json
- pnpm-lock.yaml
- product.yml
- README.md
- docs/
- plan/

## Scope
- In:
  - The control rule, `controlWorker`, `runWorkerStep`, and `replayCheckpoint`.
  - The `WorkerStore` port, its fake, its contract suite, and `PostgresWorkerStore` with migration 0007.
  - The `Telemetry` port, `RecordingTelemetry`, instrumentation, and `OpenTelemetryTelemetry`.
- Out: dashboards, alerts, exporter set-up, a worker process, a scheduler, and a control command line.
- Deferred:
  - Runbooks for each control, row 9.
  - Alert rules, row 9.

## Assumptions
- The SDK in-memory exporters show what a real exporter would receive - impact if wrong: a platform drops an attribute that the test sees.

## Risks
- A text attribute leaks page content or a secret into telemetry. Likelihood medium, impact high. Mitigation: a typed attribute set, and a test over every recorded attribute.
- An operator pauses a worker but a step already running finishes. Likelihood high, impact low. Mitigation: the docs state that a control takes effect at the next step.
- Replay repeats a side effect. Likelihood low, impact medium. Mitigation: each use case keeps its idempotency keys, and the fixer reuses an open pull request.

## Dependencies
- Upstream: rows 1 to 7
- Downstream: row 9 writes the runbooks and the alert rules
- Approved dependencies: `@opentelemetry/api` 1.10.0 at runtime in observability. `@opentelemetry/sdk-trace-base` 2.12.0 and `@opentelemetry/sdk-metrics` 3.2.0 as dev dependencies of observability.

## Active Skills
None

## Skill Map
| Requirement | Best-fit Skill | Rationale |
|-------------|----------------|-----------|
| REQ-026 - worker-control-policy | ravintio-implement | A pure rule suits the TDD loop |
| REQ-027 - worker-controls-and-checkpoints | ravintio-implement | Ports, fakes, and a contract suite suit the TDD loop |
| REQ-028 - telemetry | ravintio-implement | A port and a recording fake suit the TDD loop |
| REQ-029 - opentelemetry-adapter | ravintio-implement | An adapter against in-memory exporters suits the TDD loop |

## Repo Instructions
None

## Confirmation

Agent confirmed against plan/north-star.md: yes // Date and Time confirmed: 25 Dec 2026 @ 10:35 AM UTC
