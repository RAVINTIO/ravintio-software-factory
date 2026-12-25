---
title: "Scope - operations-and-observability"
summary: "Defines explicit boundaries of what is in scope and out of scope."
status: "active"
version: "0.8.0"
---
# Scope - operations-and-observability

**Feature:** 0000008-operations-and-observability
**Version:** 0.8.0

## In Scope
- `WORKER_STATES`, `WORKER_COMMANDS`, `decideWorkerControl`, and `mayStartStep` in `src/domain` (REQ-026).
- The `WorkerStore` port, `controlWorker`, `runWorkerStep`, `replayCheckpoint`, `InMemoryWorkerStore`, its contract suite, `PostgresWorkerStore`, and migration 0007 (REQ-027).
- The `Telemetry` port, the name lists, `telemetryAttributes`, `RecordingTelemetry`, and instrumentation in application (REQ-028).
- `OpenTelemetryTelemetry` in the new `src/observability` component (REQ-029).

## Out of Scope
- Dashboards and alerts. Brief 3 keeps the system out of the platform's job.
- Exporter, collector, and SDK set-up.
- A worker process, a scheduler, and a control command line.

## Deferred
- Runbooks for pause, drain, revoke, and replay: row 9. Until then the ADR and the interface contract describe each control.
- Alert rules for retry storms, finding spikes, and cost: row 9. Until then the metrics exist with no rule on them.
- A retention rule for checkpoints: row 9. Until then checkpoints grow with each step.
