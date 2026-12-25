---
title: "Scope - operator identity and cost limits"
summary: "Defines explicit boundaries of what is in scope and out of scope."
status: "active"
version: "0.10.0"
---
# Scope - operator identity and cost limits

**Feature:** 0000010-operator-identity-and-cost-limits
**Version:** 0.10.0

## In Scope
- The `OperatorDirectory` port, `InMemoryOperatorDirectory`, the directory check in `controlWorker`, `replayCheckpoint`, and `pruneCheckpoints`, and `DENIAL_REASONS` (REQ-034).
- `parseOperatorDirectory` in `src/domain`, and `loadOperatorDirectory` in `src/adapters` (REQ-035).
- `checkSpendLimit`, `decideSpend`, the required `spendLimit`, `ModelCallStore.spentSince` in memory and in PostgreSQL, and migration 0009 (REQ-036).

## Out of Scope
- Authentication of the actor id.
- Any write to the operator directory by the system. The north star forbids a change of permissions.
- A spend limit for each role, actor, or prompt.

## Deferred
- The denial rate limit, security event retention, the Go pin in CI, and a weekly mutation campaign: row 11. Until then each denial records an event with no limit.
- ESLint and resilience tests: row 12. Until then `tsc` strict and the test suites are the only static checks.
- The operator CLI and a directory reload: row 14. Until then a caller passes the actor id in code, and a change to the file needs a restart.
