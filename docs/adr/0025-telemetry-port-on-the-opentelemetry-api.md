---
title: "ADR 0025: Emit telemetry through a port with an attribute allowlist, on the OpenTelemetry API"
summary: "Application emits spans, counters, and histograms through a Telemetry port. Every attribute passes an allowlist filter. The new observability component implements the port on @opentelemetry/api only, and the operator registers the SDK."
status: "accepted"
component: "observability"
version: "0.8.0"
---
# ADR-0025 - Emit telemetry through a port with an attribute allowlist, on the OpenTelemetry API

**Feature:** 0000008-operations-and-observability
**Component:** observability
**Decided by:** agent
**Date:** 2026-12-25T10:39:28Z

## Context

Brief 7 names OpenTelemetry for traces, metrics, and structured correlation. Brief 3 says the system must not replace observability platforms. The north star treats browser content and model output as untrusted input. Telemetry often leaves the trust boundary, so free text in an attribute could leak page content or a secret.

## Decision

- Application defines a `Telemetry` port with `span`, `count`, and `record`, and fixed lists of span, counter, and histogram names.
- Every attribute goes through `telemetryAttributes`. It keeps allowlisted keys only, with finite numbers, booleans, and short strings of id characters.
- A span records an error by its class name only. It never records the message or the stack.
- The new `observability` component implements the port on `@opentelemetry/api` 1.10.0. It ships no SDK and no exporter. The operator's process registers them, so any platform can receive the signals.
- Tests use the SDK's in-memory span exporter and metric reader as dev dependencies.
- `fakeDependencies` uses a recording fake, so every use case test can check the attributes.

## Alternatives Considered

| Alternative | Pros | Cons | Why Rejected |
|-------------|------|------|-------------|
| Call the OpenTelemetry API in application | No port | Ties application to a library and makes tests read SDK output | The port keeps application free of infrastructure |
| Ship an OTLP exporter | Works with no set-up | Picks a transport for the operator and adds dependencies | Brief 3 leaves the platform to the operator |
| Redact free text in attributes | Keeps more detail | A missed pattern leaks text | An allowlist fails closed |
| Structured log lines | Familiar | Logs are not traces or metrics | Brief 7 names OpenTelemetry |

## Consequences

**Positive:**
- Any OpenTelemetry platform receives spans and metrics with no code change.
- No signal can carry page text, model text, or a secret, because the filter drops it.

**Negative:**
- An operator must register an SDK to see anything. With none, every call is a no-op.
- A new attribute needs a change to the allowlist.
