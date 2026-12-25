---
title: "ADR 0031: Deny model calls once spend in a window reaches a limit"
summary: "ModelGatewayConfig requires a spend limit over a window of hours. At the limit, callModel records a denied call before any provider request."
status: "accepted"
component: "application"
version: "0.10.0"
---
# ADR-0031 - Deny model calls once spend in a window reaches a limit

**Feature:** 0000010-operator-identity-and-cost-limits
**Component:** application
**Decided by:** agent
**Date:** 2026-12-25T11:51:43Z

## Context

ADR-0020 has the gateway store one `ModelCall` for each call, with an estimated cost. Brief section 14 puts cost controls in delivery stage 5. Section 13 asks for alerts on cost thresholds. Nothing stops a call today when spend climbs.

## Decision

- `ModelGatewayConfig` requires `spendLimit: { limitUsd, windowHours }`. A limit above 0 and at most 100000, and a window of 1 to 744 whole hours, are valid.
- After the prompt guard, `callModel` reads the window's spend from `ModelCallStore.spentSince(now minus the window)`. The store sums the cost estimates. `decideSpend` denies at or above the limit.
- A denied call stores a `ModelCall` with outcome `denied` and reason `spend limit reached`. It never reaches the provider. The `model_calls` check constraint stays as it is.
- A spend denial is not a security event. It counts on `ravintio.model.spend_denials`.
- One window covers all model calls.
- Migration 0009 adds an index on `model_calls (started_at)` for the sum.

## Alternatives Considered

| Alternative | Pros | Cons | Why Rejected |
|-------------|------|------|-------------|
| A new outcome `over-limit` | A clearer record | Replaces the outcome check constraint | `denied` with a reason says the same with no constraint change |
| An optional limit | No caller changes | A missing limit means no limit | The north star asks for enforced boundaries |
| Reserve the worst-case cost before the call | No overshoot | Needs a reservation record and a release on every path | Each prompt caps its output, so the overshoot stays small |
| A limit for each role or prompt | Finer control | More configuration before any worker runtime runs | One window is enough until row 14 |

## Consequences

**Positive:**
- Model spend stops at a known limit, and the stored calls show each denial.

**Negative:**
- Calls in flight at the same moment can each pass the check, so spend can pass the limit by their cost.
- One busy role can use up the budget of another.
- A fix run that the limit denies keeps its finding in InProgress, so the finding waits for budget instead of a block.
