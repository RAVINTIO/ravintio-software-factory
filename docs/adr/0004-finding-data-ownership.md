---
title: "ADR 0004: The application component owns finding state and events"
summary: "Finding state and transition events belong to the application component through its FindingStore port."
status: "proposed"
component: "application"
version: "0.1.0"
---
# ADR-0004 - The application component owns finding state and events

**Feature:** 0000001-walking-skeleton
**Component:** application
**Decided by:** agent
**Date:** 2026-12-21T08:21:53Z

## Context

CLAUDE.md allows one owner per dataset. The domain is pure and stores nothing. Later rows add PostgreSQL adapters and several workers that change findings.

## Decision

The `application` component owns finding state, transition events, and idempotency records. It defines the `FindingStore` port. Adapters implement the port, and workers change findings only through application use cases. Each commit writes the finding and its event in one step, guarded by the expected version.

## Alternatives Considered

| Alternative | Pros | Cons | Why Rejected |
|-------------|------|------|-------------|
| Each worker owns its own states | Local control | Splits one state machine across owners | Breaks single ownership |
| The adapters component owns the data | Close to storage | Puts rules next to SQL | Rules belong to use cases, storage is a detail |

## Consequences

**Positive:**
- One path changes a finding, so every change yields an audit event.

**Negative:**
- Every worker depends on the application package.

**Risks:**
- A later adapter could write tables directly. Row 2 adds a contract test that every store must pass.
