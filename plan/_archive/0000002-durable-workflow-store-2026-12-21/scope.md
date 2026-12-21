---
title: "Scope - durable-workflow-store"
summary: "Defines explicit boundaries of what is in scope and out of scope."
status: "active"
version: "0.2.0"
---
# Scope - durable-workflow-store

**Feature:** 0000002-durable-workflow-store
**Version:** 0.2.0

## In Scope
- `decideLease` and `isLeaseLive` in `src/domain` (REQ-005).
- The `LeaseStore` port, `acquireLease`, `releaseLease`, and `InMemoryLeaseStore` (REQ-006).
- `migrate`, `PostgresFindingStore`, and `PostgresLeaseStore` in the new `src/adapters` (REQ-007).
- Contract suites for both ports, run against fakes and PostgreSQL (REQ-007).
- A `postgres:19` service in the `ci` job (REQ-007).

## Out of Scope
- Queues, object storage, and the HTTP API.
- Lease checks inside `transitionFinding`.
- Connection pool tuning and database provisioning.

## Deferred
- Fixer lease enforcement: row 7. Until then a fixer may transition without a lease.
- Pause, drain, and replay: row 8. Blocks nothing here.
- Availability targets: row 8.
