---
title: "Requirement: REQ-029 - opentelemetry-adapter"
summary: "The new observability component implements the Telemetry port on the OpenTelemetry API, so the operator's registered SDK exports the spans and metrics."
status: "active"
version: "0.8.0"
---
# Requirement: REQ-029 - opentelemetry-adapter

**Feature:** 0000008-operations-and-observability
**Source:** US-028
**Priority:** must-have

## User Story

As a platform owner, I receive the signals through OpenTelemetry, so that my existing platform shows them.

## Functional Requirements

`src/observability` is a new component, `@ravintio/observability`, version 0.8.0. It depends on `@ravintio/application` and `@opentelemetry/api` 1.10.0 at runtime. `@opentelemetry/sdk-trace` 3.2.0 and `@opentelemetry/sdk-metrics` 3.2.0 are dev dependencies for its tests.

`src/observability/src/opentelemetry-telemetry.ts` exports, through the component index:

```ts
export type OpenTelemetryOptions = { readonly tracer?: Tracer; readonly meter?: Meter };
export class OpenTelemetryTelemetry implements Telemetry {
  constructor(options?: OpenTelemetryOptions); // defaults: trace.getTracer("ravintio") and metrics.getMeter("ravintio")
}
export const INSTRUMENTATION_SCOPE = "ravintio";
```

- `span` starts an active span with `tracer.startActiveSpan`, sets the given attributes, and calls `run` with a handle whose `set` adds attributes.
- On success it sets status `OK` and ends the span. On a thrown error it sets status `ERROR`, sets `error.type` to the error's class name, ends the span, and rethrows. It never calls `recordException`, because the message may hold untrusted text.
- `count` adds the value to a counter for the name. `record` records the value on a histogram for the name. The adapter creates each instrument once and reuses it.
- Each histogram declares its unit: `ms` for `ravintio.worker.step.duration` and `USD` for `ravintio.model.cost`.
- With no registered SDK, the OpenTelemetry API gives no-op instruments, so every call costs little and changes nothing.

## Acceptance Criteria

- [ ] AC-1: spans reach the exporter
  - Given a `TracerProvider` from `@opentelemetry/sdk-trace` with an `InMemorySpanExporter` and a `SimpleSpanProcessor`
  - When a span runs to success, and another throws an error with a message
  - Then the exporter holds both spans with their attributes, and the first has status `OK`
  - And the second has status `ERROR` and `error.type`, with no event that holds the message
- [ ] AC-2: metrics reach the reader
  - Given a `MeterProvider` with a `PeriodicExportingMetricReader` over an `InMemoryMetricExporter`
  - When the adapter counts twice on one counter and records on a histogram
  - Then a `forceFlush` exports data that holds the summed counter and the histogram with its unit and attributes
- [ ] AC-3: no SDK means no failure
  - Given no tracer or meter options and no registered SDK
  - When a span, a count, and a record run
  - Then each completes and the span returns its value

## Non-Functional Requirements

| NFR | Target |
|-----|--------|
| NFR-042 | `@opentelemetry/api` pinned to exactly 1.10.0 in the lock file |

## Out of Scope

- Exporter, collector, and SDK set-up. The operator's process registers them.
- A mutation run. ADR-0007 keeps adapter components out of the mutation scope.
