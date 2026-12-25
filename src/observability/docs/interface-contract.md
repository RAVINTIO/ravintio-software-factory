# Observability - interface contract

Import from `@ravintio/observability`.

| Export | Contract |
|--------|----------|
| `OpenTelemetryTelemetry({ tracer?, meter? })` | Implements `Telemetry`. The defaults are the global tracer and meter named `ravintio` |
| `INSTRUMENTATION_SCOPE` | `"ravintio"` |

The adapter follows these rules:

- `span` starts an active span with the given attributes and ends it when `run` settles. Success sets status `OK`.
- A thrown error sets status `ERROR` with no message and sets `error.type` to the error class name. The adapter never records the exception, so no message or stack leaves the process. The error rethrows.
- `count` and `record` create each instrument once and reuse it. `ravintio.worker.step.duration` has unit `ms`, and `ravintio.model.cost` has unit `USD`.
