---
title: "Story Map - 0000002-durable-workflow-store"
summary: "The backbone of activities and steps, with the requirement that covers each step."
---
# Story Map - 0000002-durable-workflow-store

## Backbone

| Activity | Step | Story | Requirement |
|----------|------|-------|-------------|
| Claim a finding | Decide whether a lease request wins | US-004 | REQ-005 |
| Claim a finding | Acquire or renew a lease through the port | US-005 | REQ-006 |
| Claim a finding | Release a lease with its token | US-005 | REQ-006 |
| Keep state durable | Create the schema on a new database | US-006 | REQ-007 |
| Keep state durable | Commit findings, events, and idempotency records in one transaction | US-006 | REQ-007 |
| Keep state durable | Store leases with compare-and-swap | US-006 | REQ-007 |
| Keep state durable | Run CI against a real database | US-006 | REQ-007 |
| Keep state durable | Require a lease for fixer transitions | none | gap: out of scope |

## Gaps

- Require a lease for fixer transitions: roadmap row 7 adds the fixer and its lease check.
