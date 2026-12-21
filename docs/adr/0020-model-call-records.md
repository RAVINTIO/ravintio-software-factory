---
title: "ADR 0020: Store each model call in an additive table owned by application"
summary: "Migration 0006 adds model_calls with prompt identity, provider, model id, tokens, cost, latency, outcome, failure category, and a digest of the sent text."
status: "accepted"
component: "application"
version: "0.6.0"
---
# ADR-0020 - Store each model call in an additive table owned by application

**Feature:** 0000006-model-gateway
**Component:** application
**Decided by:** agent
**Date:** 2026-12-21T11:29:38Z

## Context

Brief section 9 asks the gateway to record latency, token and cost estimates, model identity, and the failure category. Brief section 11 lists prompt, model, and tool versions in the data model. ADR-0004 gives application ownership of workflow data. ADR-0014 keeps unredacted text out of every store.

## Decision

- Migration 0006 adds the `model_calls` table and an index on `correlation_id` and `started_at`. It adds and changes nothing else, so the agent decides it here.
- Each row holds the prompt id and version, provider, model id, actor, role, and correlation id.
- Each row also holds the start time, latency, tokens, estimated cost, outcome, reason, and failure category.
- The row keeps the SHA-256 digest of the redacted text, never the text.
- The row keeps the output value only for an `accepted` call.
- Rows are append-only.

## Alternatives Considered

| Alternative | Pros | Cons | Why Rejected |
|-------------|------|------|-------------|
| Store the sent text | Full replay | Stores page text twice, and a missed secret spreads | The observation already holds the redacted evidence |
| Log lines only | No schema change | Logs are not durable workflow truth | The north star forbids chat or logs as the only source |

## Consequences

**Positive:**
- An operator can audit every call of one correlation id with its cost.

**Negative:**
- Replaying a call needs the observation it came from.
