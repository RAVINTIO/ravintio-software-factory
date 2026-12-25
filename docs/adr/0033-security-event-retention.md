---
title: "ADR 0033: A human-only prune removes security events older than 90 days or more"
summary: "pruneSecurityEvents needs the human role and a listed operator, keeps every event younger than 90 days, and widens the kind check for its denial event."
status: "proposed"
component: "application"
version: "0.11.0"
---
# ADR-0033 - A human-only prune removes security events older than 90 days or more

**Feature:** 0000015-denial-limits-and-ci-pins
**Component:** application
**Decided by:** agent
**Date:** 2026-12-25T12:25:06Z

## Context

Nothing removes security events today. Brief section 13 asks for a view of retention use. ADR-0028 set checkpoint pruning as a human-only action, and ADR-0030 added the operator directory check. The `security_events.kind` check allows five kinds, so a denial of the new prune needs a wider check.

## Decision

- `pruneSecurityEvents` takes an age from 90 to 3650 whole days. It needs the `human` role and an id that the operator directory lists.
- A denial stores a `denied-security-prune` event with the reason, through `recordSecurityEvent`.
- Success removes events whose `occurredAt` falls before the cutoff, and counts `ravintio.security.events_pruned`.
- Migration 0010 replaces `security_events_kind_check` with a check over the six kinds in one `ALTER TABLE`. The wider check accepts every stored row, and no data changes.

## Alternatives Considered

| Alternative | Pros | Cons | Why Rejected |
|-------------|------|------|-------------|
| Prune on a schedule with no human | No operator step | The system removes audit data on its own | The north star keeps such actions with a human |
| Reuse `denied-checkpoint-prune` for the denial | No check change | The kind names the wrong action | A reviewer reads the kind first |
| A floor of 30 days | Smaller table | Short for an incident review | 90 days covers a quarter |
| Drop the kind check | No future replacement | Any text becomes a valid kind | The check keeps the store honest |

## Consequences

**Positive:**
- An operator can age out events, and the table stops growing without bound.

**Negative:**
- A prune removes rows for good. The floor and the operator check guard it.
- The next new kind needs another replacement of the check.
