---
title: "Requirement: REQ-028 - telemetry"
summary: "A Telemetry port with spans, counters, and histograms. Application instruments worker steps, controls, transitions, model calls, browser sessions, and security events with allowlisted attributes only."
status: "active"
version: "0.8.0"
---
# Requirement: REQ-028 - telemetry

**Feature:** 0000008-operations-and-observability
**Source:** US-027
**Priority:** must-have

## User Story

As an operator, I see spans and metrics for steps, transitions, model calls, and browser sessions, so that I can watch the system.

## Functional Requirements

### Port

`src/application/src/ports.ts` adds these types. `Dependencies` gains `telemetry: Telemetry`.

```ts
export type TelemetryValue = string | number | boolean;
export type TelemetryAttributes = Readonly<Record<string, TelemetryValue>>;
export type SpanHandle = { set(attributes: TelemetryAttributes): void };
export type Telemetry = {
  // Runs `run` inside a span. A thrown error marks the span as an error with the class name only, then rethrows.
  span<T>(name: SpanName, attributes: TelemetryAttributes, run: (span: SpanHandle) => Promise<T>): Promise<T>;
  count(name: CounterName, value: number, attributes: TelemetryAttributes): void;
  record(name: HistogramName, value: number, attributes: TelemetryAttributes): void;
};
```

### Names and attributes

`src/application/src/telemetry.ts` exports, through the application index:

- `SPAN_NAMES`: `worker.step`, `worker.control`, `finding.transition`, `model.call`, and `browser.session`. `SpanName` is their union.
- `COUNTER_NAMES`: `ravintio.worker.steps`, `ravintio.worker.controls`, `ravintio.finding.transitions`, `ravintio.model.calls`, `ravintio.model.tokens`, `ravintio.browser.sessions`, `ravintio.browser.blocked_requests`, and `ravintio.security.events`. `CounterName` is their union.
- `HISTOGRAM_NAMES`: `ravintio.worker.step.duration` in milliseconds and `ravintio.model.cost` in USD. `HistogramName` is their union.
- `TELEMETRY_ATTRIBUTE_KEYS`: `correlation.id`, `worker.id`, `worker.step`, `worker.state`, `worker.command`, `checkpoint.id`, `replay.of`, `outcome`, `finding.id`, `finding.from`, `finding.to`, `actor.role`, `prompt.id`, `prompt.version`, `model.provider`, `model.id`, `failure.category`, `token.kind`, `browser.name`, `viewport.name`, `journey.entry`, `security.kind`, and `error.type`.
- `telemetryAttributes(input: Readonly<Record<string, unknown>>): TelemetryAttributes` keeps a key only if the allowlist holds it. It keeps a finite number and a boolean. It keeps a string of at most 128 characters that matches `^[A-Za-z0-9._:/@+-]*$`. It drops every other key and value.

Every call to the port goes through `telemetryAttributes`.

### Instrumentation

| Where | Signal | Attributes |
|-------|--------|------------|
| `runWorkerStep` | span `worker.step`, counter `ravintio.worker.steps`, histogram `ravintio.worker.step.duration` | worker id, step kind, correlation id, checkpoint id, replay of, outcome |
| `controlWorker` | span `worker.control`, counter `ravintio.worker.controls` | worker id, command, actor role, correlation id, outcome |
| `applyDecision` | span `finding.transition`, counter `ravintio.finding.transitions` when it commits | finding id, from, to, actor role, correlation id, outcome |
| `callModel` | span `model.call`, counter `ravintio.model.calls`, counter `ravintio.model.tokens` with `token.kind` `input` and `output`, histogram `ravintio.model.cost` | prompt id and version, provider, model id, actor role, correlation id, outcome, failure category |
| each `deps.journeys.run` call | span `browser.session`, counter `ravintio.browser.sessions`, counter `ravintio.browser.blocked_requests` with the run's blocked request count | browser, viewport, journey entry id, correlation id, outcome |
| each `deps.security.record` call | counter `ravintio.security.events` | security kind |

- The duration comes from two clock reads. The fixed test clock steps one second for each read.
- `src/test-support` adds `RecordingTelemetry`. It keeps every span with its name, attributes, set attributes, and error type. It keeps every counter and histogram call. `fakeDependencies` returns `telemetry: RecordingTelemetry`.

## Acceptance Criteria

- [ ] AC-1: the attribute filter
  - Given an input with an allowlisted id, a key outside the list, a 129-character string, a string with a space, `NaN`, and a boolean
  - When `telemetryAttributes` runs
  - Then it keeps the id and the boolean and drops the rest
- [ ] AC-2: each use case emits its signals
  - Given fake dependencies with `RecordingTelemetry`
  - When a worker step runs discovery, triage, and a model call, and a human controls a worker
  - Then the recording holds each span and counter that the table names, with its outcome
- [ ] AC-3: no free text in any signal
  - Given a discovery run on a page whose text holds an email address and a sentence
  - When the test reads every recorded span, counter, and histogram
  - Then each attribute key is in the allowlist, and no value holds the page text, a space, or an `@` before a domain

## Non-Functional Requirements

| NFR | Target |
|-----|--------|
| NFR-041 | Every recorded attribute passes `telemetryAttributes`, measured by the use case test |

## Out of Scope

- Dashboards, alerts, and exporter set-up.
