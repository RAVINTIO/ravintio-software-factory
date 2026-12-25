---
title: "Feature Brief - operations-and-observability"
summary: "A human operator pauses, drains, revokes, resumes, and replays workers from audited checkpoints, and every worker step emits OpenTelemetry traces and metrics."
status: "approved"
version: "0.8.0"
---
# Feature Brief - operations-and-observability

**Feature ID:** 0000008-operations-and-observability

## Business Goal

The system can discover, triage, and fix defects, but an operator cannot stop a worker or see what it does. This row adds a control state for each worker. A human pauses, drains, revokes, or resumes a worker, and each command leaves an audit event. Each worker step runs through one gate that refuses work unless the worker runs. The gate stores a checkpoint for each step, so a human can replay a step later. Every step, transition, model call, and browser session also emits OpenTelemetry spans and metrics for an existing observability platform.

## Features

| Feature | User Stories | Priority | Wave |
|---------|-------------|----------|------|
| Control policy | As an operator, I rely on a pure control rule, so that pause, drain, revoke, and resume behave the same everywhere | must-have | 1 |
| Controls and checkpoints | As an operator, I control a worker and replay a stored step, so that I can stop and recover work without losing the audit trail | must-have | 1 |
| Telemetry | As an operator, I see a span and metrics for each step, transition, model call, and browser session, so that I can watch the system | must-have | 1 |
| OpenTelemetry adapter | As a platform owner, I receive the signals through OpenTelemetry, so that my existing platform shows them | must-have | 1 |

## Target Architecture

### Components

| Component | Type | New or Existing | Responsibility |
|-----------|------|-----------------|---------------|
| domain | component-pack | existing | Adds the worker control rule |
| application | component-pack | existing | Adds the `WorkerStore` and `Telemetry` ports, `controlWorker`, `runWorkerStep`, `replayCheckpoint`, and the instrumentation |
| test-support | component-pack | existing | Adds an in-memory worker store, its contract suite, and a recording telemetry fake |
| adapters | component-pack | existing | Adds `PostgresWorkerStore` and migration 0007 |
| observability | component-pack | new | Holds `OpenTelemetryTelemetry` on `@opentelemetry/api` |

### Data Ownership

| Data Store | Owner Component | Shared With |
|------------|----------------|-------------|
| worker control state, control events, and checkpoints | application | adapters stores them through the port |
| spans and metrics after export | the operator's observability platform | observability sends them through the OpenTelemetry API |

## Stack

| Concern | Decision |
|---------|----------|
| Language | TypeScript 7 |
| Runtime | Node.js 26 LTS |
| Telemetry API | `@opentelemetry/api` 1.10.0 |
| Telemetry tests | `@opentelemetry/sdk-trace-base` 2.12.0 and `@opentelemetry/sdk-metrics` 3.2.0, dev only |
| Database | PostgreSQL through `pg`, with an additive migration |
| Testing | Vitest 5, StrykerJS 10 |
| Build target | local |

## Scope Boundaries

### In Scope
- A pure control rule over the states running, paused, draining, and revoked.
- `controlWorker` for the human role, with an audit event for each command and a security event for a denied one.
- `runWorkerStep` for discovery, triage, and fix steps, with one checkpoint for each step.
- `replayCheckpoint` for the human role, linked to the original checkpoint.
- A `Telemetry` port with spans, counters, and histograms, and instrumentation of steps, transitions, model calls, browser sessions, and controls.
- `OpenTelemetryTelemetry`, tested with the SDK's in-memory exporters.

### Out of Scope
- Dashboards and alerts. Brief 3 says the system must not replace observability platforms.
- An exporter or collector set-up. The operator's process registers its own OpenTelemetry SDK.
- A worker process, a scheduler, or a command line for controls.

### Deferred
- Runbooks for pause, drain, revoke, and replay: row 9.
- Alert rules for retry storms, finding spikes, and cost: row 9 runbooks name them.

## Non-Functional Requirements

| NFR | Target | Measurement |
|-----|--------|-------------|
| Mutation score, domain | 90 or more | StrykerJS break threshold |
| Mutation score, application | 80 or more | StrykerJS break threshold |
| Telemetry attributes | ids, kinds, versions, numbers, and outcomes only. No free text | Use case test over every recorded attribute |
| Gate | a worker that is not running starts no step | Use case test |

## Scenario Paths

**Happy path:**

> A running worker runs a step through `runWorkerStep`. The gate stores a started checkpoint, runs the use case, and stores the finished outcome. A span and metrics record the step.

**First-run path:**

> A worker with no stored control state counts as running.

**Error / sad path:**

> A paused, draining, or revoked worker starts no step and gets `held`. A step that throws stores a failed checkpoint and rethrows. A non-human control command gets `denied` and raises a security event.

**Cross-session continuity:**

> A paused worker stays paused after a restart, because the store holds its state. A human replays a stored checkpoint, and the replay reuses the same idempotency keys.

## Acceptance Criteria

- [ ] The control rule allows each listed command, refuses every other pair with a reason, and keeps revoked terminal.
- [ ] `controlWorker` applies a human command with an audit event, and denies any other role with a security event.
- [ ] `runWorkerStep` refuses a worker that is not running, and stores one checkpoint for each step it runs.
- [ ] `replayCheckpoint` reruns a stored step for a human and links the new checkpoint to the original.
- [ ] Each step, transition, model call, browser session, and control emits a span or metric with no free-text attribute.
- [ ] `OpenTelemetryTelemetry` exports spans and metrics through the OpenTelemetry API, and the PostgreSQL worker store passes the contract suite.
