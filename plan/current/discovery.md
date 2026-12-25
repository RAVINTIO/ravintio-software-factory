---
title: "Discovery - 0000008-operations-and-observability"
summary: "Raw discovery-pass findings: what the orchestrator knew before coaching began."
---
# Discovery - 0000008-operations-and-observability

## Header (all modes)

| Field | Value |
|-------|-------|
| Adoption mode detected | `standard-iterative` |
| Detection signal | `plan/_archive/0000007-fixer-pull-request-2026-12-25/ exists` |
| Git pre-flight | `branch claude/quirky-heisenberg-5v65x3 reset to origin/main 63a77f1 after PR #7 merged` |
| Skills inbox | `empty` |
| Track | `full` |

## Mode Findings

### Standard Iterative

- Current version (`product.yml`): `0.7.0`. Next minor: `0.8.0`.
- Prior features: rows 1 to 7 shipped the state machine, PostgreSQL stores, leases, the coverage catalogue, redacted observations, triage, the model gateway, and the fixer.
- Constraining ADRs:
  - ADR-0004: application owns workflow data.
  - ADR-0006 and ADR-0007: PostgreSQL through `pg` with plain SQL migrations in the adapters component.
  - ADR-0008: a work lease with a token and an expiry guards each finding.
  - ADR-0020: application records each model call with tokens, cost, and latency.
- Each use case already takes a `correlationId`, and the stores keep it. The domain holds four roles: discovery, triage, fixer, and human.
- Brief 13 asks for metrics on coverage, yield, triage rates, reproduction and fixer success, model failures, cost, and evidence volume.
- Brief 13 asks for dashboards and alerts. Brief 3 says the system must not replace observability platforms.
- Brief 13 asks every worker to support pause, drain, revoke, and replay from an auditable checkpoint.
- Brief 7 names OpenTelemetry for traces, metrics, and structured correlation. Brief 8 names `packages/observability` for the conventions.
- Current stable releases: `@opentelemetry/api` 1.10.0, `@opentelemetry/sdk-trace-base` 2.12.0, and `@opentelemetry/sdk-metrics` 3.2.0. The lock file already holds `@opentelemetry/api` 1.10.0 through Vitest.
- No telemetry collector exists in this environment. Tests use the in-memory exporters of the OpenTelemetry SDK.
- No repo instructions exist under `ravintio-overrides/instructions/`.

## Backlog

- No open entries.
