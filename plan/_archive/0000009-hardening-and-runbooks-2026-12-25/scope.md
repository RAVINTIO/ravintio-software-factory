---
title: "Scope - hardening"
summary: "Defines explicit boundaries of what is in scope and out of scope."
status: "active"
version: "0.9.0"
---
# Scope - hardening

**Feature:** 0000009-hardening-and-runbooks
**Version:** 0.9.0

## In Scope
- `hasCredential` in `src/domain`, and the gate check in `runWorkerStep` (REQ-030).
- `pruneCheckpoints`, the `WorkerStore.pruneCheckpoints` method in memory and in PostgreSQL, and the `denied-checkpoint-prune` event (REQ-031).
- The `SecurityEventStore` port, `SECURITY_EVENT_KINDS`, URL redaction in `recordSecurityEvent`, `RecordingSecuritySink.recent`, `PostgresSecurityEventStore`, and migration 0008 (REQ-032).
- `.gitleaks.toml`, the `secrets` script, the CI install step, and the new `src/quality-gates` component (REQ-033).

## Out of Scope
- Deletion of control events. They stay as the audit trail.
- Retention of observations, evidence, and security events.
- A pre-commit hook. The pack owns the git hooks.

## Deferred
- Operator identity for worker controls: row 10. Until then a caller's role claim decides who controls a worker.
- Cost limits, resilience tests, and a weekly mutation campaign: row 10.
- A sandbox for the fix check: row 11. Until then the check runs as the worker user.
- A worker runtime and an operator CLI: row 12. Until then an operator calls `pruneCheckpoints` from code.
- Runbooks and alert rules: row 13. Until then the ADRs and interface contracts describe each operation.
