# Verification Report - 0000008-operations-and-observability

## What ran

- PostgreSQL 16 on `127.0.0.1:5433` with trust auth and no password.
- A clean clone of `HEAD` through `clean-clone-test.mjs`, running `pnpm check` with `DATABASE_URL` and `REQUIRE_DATABASE=1`.
- A scratch script outside the repository imported the source of application, test-support, adapters, and observability. It used these parts:
  - `fakeDependencies` with the real `PostgresWorkerStore` on a scratch schema that `migrate` built with migrations 0001 to 0007.
  - `OpenTelemetryTelemetry` on a `TracerProvider` with an `InMemorySpanExporter`, and on a `MeterProvider` with a `PeriodicExportingMetricReader` over an `InMemoryMetricExporter`.
  - `OpenTelemetryTelemetry` with no options and no registered SDK.

The script dropped its schema. No request left the machine.

## Results

| Criterion | Method | Outcome | Evidence |
|-----------|--------|---------|----------|
| Brief AC-1 the control rule follows the table, and revoked is terminal | Script run, and the clean-clone suite | verified | A human pause, resume, drain, and revoke each gave `applied`. A fifth command, resume, gave `refused` `revoked`. The domain suite checks all 16 cells |
| Brief AC-2 human controls leave an audit event, and other roles get denied | Script run on PostgreSQL | verified | The stored events read `running>paused`, `paused>running`, `running>draining`, and `draining>revoked` in order. A `triage` role got `denied`, and the sink held a `denied-worker-control` event |
| Brief AC-3 the gate refuses a stopped worker and checkpoints each step | Script run on PostgreSQL | verified | A paused worker's triage step gave `held` with state `paused`. A running worker's step gave `ran`, and its stored checkpoint read `finished` with the outcome kind. A fix step with a user name and password in its remote URL gave `invalid-command` |
| Brief AC-4 replay links to the original | Script run on PostgreSQL | verified | A human replay gave `ran`, and the newest checkpoint held `replayOf` set to the original id. A replay of a triage step that already committed leaves the finding unchanged, as `test-req-027-worker-controls.test.ts` shows. The script did not run that case |
| Brief AC-5 signals carry no free text | Script run with `RecordingTelemetry` | verified | The recording held `worker.control` and `worker.step` spans. All recorded attribute keys were in the allowlist, and no value held a space |
| Brief AC-6 the adapter exports through the OpenTelemetry API | Script run with in-memory exporters | verified | The success span exported with status 1 (OK) and its start and set attributes. The error span exported with status 2 (ERROR), `error.type` `SecretError`, no event, and no status message. A counter summed to 3. The duration histogram had unit `ms`. With no SDK, a span returned 42 |

No criterion is `not-verifiable`. No exporter or collector ran, because the operator registers them (ADR-0025). The in-memory exporters stand in for them, as risk R-029 states.

## Defects found

None in P3.
