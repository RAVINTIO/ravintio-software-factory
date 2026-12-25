---
title: "Requirement: REQ-036 - spend-limit"
summary: "callModel denies a call once the estimated spend in a time window reaches the limit, and records the denied call."
status: "active"
version: "0.10.0"
---
# Requirement: REQ-036 - spend-limit

**Feature:** 0000010-operator-identity-and-cost-limits
**Source:** US-035
**Priority:** must-have

## User Story

As an operator, I set a spend limit over a time window, so that model calls stop before cost runs away.

## Functional Requirements

`src/domain/src/spend-limit.ts` exports, through the domain index:

```ts
export type SpendLimit = { readonly limitUsd: number; readonly windowHours: number };
export const SPEND_LIMIT_RANGES = Object.freeze({
  limitUsd: { min: 0, max: 100_000 },
  windowHours: { min: 1, max: 744 },
});
// Empty when valid. Otherwise one line for each bad field.
export function checkSpendLimit(limit: SpendLimit): readonly string[];
export type SpendDecision = { readonly kind: "allowed" } | { readonly kind: "over-limit" };
export function decideSpend(spentUsd: number, limit: SpendLimit): SpendDecision;
```

- `limitUsd` must be a finite number above 0 and at most 100000. `windowHours` must be a whole number from 1 to 744.
- `decideSpend` gives `over-limit` when `spentUsd` is at or above `limitUsd`. A spend that is not a finite number counts as over the limit.

`src/application/src/ports.ts` adds to `ModelCallStore`:

```ts
// Sum of estimatedCostUsd for calls whose startedAt is at or after `since`, rounded to 6 decimal places.
spentSince(since: string): Promise<number>;
```

`ModelGatewayConfig` gains a required `spendLimit: SpendLimit`. `callModel` changes:

- An invalid `spendLimit` gives `invalid-command` with `invalid spend limit: ` and the problem lines.
- After the prompt guard allows the call, `callModel` reads `spentSince` for the clock time minus `windowHours`.
- `over-limit` stores a `ModelCall` with outcome `denied`, reason `spend limit reached`, an empty input digest, 0 redactions, and 0 tokens, cost, and latency. It returns `denied` and never calls the provider.
- A spend denial records no security event. It counts `ravintio.model.spend_denials` by 1, and `COUNTER_NAMES` gains that name.

`InMemoryModelCallStore` and `PostgresModelCallStore` implement `spentSince`. `modelCallStoreContract` covers it. Migration `0009-model-calls-started-at.sql` adds `CREATE INDEX model_calls_started_at ON model_calls (started_at)`.

Every caller that builds a `ModelGatewayConfig` passes a `spendLimit`, the tests included.

`callModel` exports the reason as `SPEND_LIMIT_REASON`. `fixFinding` gives `{ kind: "spend-limited" }` for a spend denial. The finding stays in InProgress with no Blocked event, so a later run resumes it.

## Acceptance Criteria

- [ ] AC-1: spend under the limit goes through
  - Given a limit of 1 USD over 24 hours, and stored calls that cost 0.4 USD in the window and 5 USD before it
  - When `callModel` runs
  - Then the provider gets the request, and `spentSince` returns exactly 0.4
- [ ] AC-2: spend at the limit gets denied
  - Given stored calls that cost exactly 1 USD in the window
  - When `callModel` runs
  - Then it returns `denied`, the provider gets no request, the stored call reads `spend limit reached`, and `ravintio.model.spend_denials` counts 1
- [ ] AC-3: bad limits get refused
  - Given a limit of 0, a negative one, one of 100001, a window of 0, a fraction, and 745
  - When `checkSpendLimit` and `callModel` run with each
  - Then each gives problem lines, `callModel` gives `invalid-command`, and the store holds no call
