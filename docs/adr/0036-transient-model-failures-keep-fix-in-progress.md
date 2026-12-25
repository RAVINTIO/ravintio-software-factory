---
title: "ADR 0036: A transient model failure keeps a fix in progress"
summary: "fixFinding returns model-unavailable for a timeout, rate limit, provider error, or network error, and the finding stays InProgress."
status: "accepted"
component: "application"
version: "0.12.0"
---
# ADR-0036 - A transient model failure keeps a fix in progress

**Feature:** 0000016-lint-and-resilience-tests
**Component:** application
**Decided by:** agent
**Date:** 2026-12-25T13:02:25Z

## Context

`fixFinding` blocks a finding after any failed model call. Blocked is terminal, so a model timeout loses the work for good. ADR-0031 keeps a fix InProgress after a spend denial, because the denial is not the finding's fault. Brief section 12 asks for resilience to retries, timeouts, and throttling. The gateway sets `maxRetries: 0`, so the spend check sees each attempt.

## Decision

- `TRANSIENT_MODEL_FAILURES` lists `timeout`, `rate-limited`, `provider-error`, and `network`.
- A failed call in one of those categories returns `{ kind: "model-unavailable", category }`. The finding stays InProgress, and the lease goes free.
- Every other failed category still blocks with `model-failed`. They are `auth`, `invalid-request`, `refusal`, and `truncated`.
- The next `fixFinding` run retries. The use case adds no retry of its own.

## Alternatives Considered

| Alternative | Pros | Cons | Why Rejected |
|-------------|------|------|-------------|
| Retry inside `callModel` with backoff | Recovers within one run | Each attempt spends money, and a slow provider holds the lease longer | The next run retries with a fresh spend check |
| Turn on SDK retries in the gateway | No code in application | The spend check and the `ModelCall` record miss the retries | It hides cost |
| Keep every failure as Blocked | No change | A timeout loses work for good | It breaks the brief's resilience aim |
| Treat `truncated` as transient | One more category recovers | The same prompt truncates again | A retry cannot fix it |

## Consequences

**Positive:**
- A provider outage leaves findings fixable.
- Each attempt still stores a `ModelCall` with its category, so an operator sees the outage.

**Negative:**
- A long outage keeps a finding InProgress for each run. The roadmap row 15 alert rules name the signals to watch.
