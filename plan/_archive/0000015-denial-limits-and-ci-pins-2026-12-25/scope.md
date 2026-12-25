---
title: "Scope - denial limits and CI pins"
summary: "Defines explicit boundaries of what is in scope and out of scope."
status: "active"
version: "0.11.0"
---
# Scope - denial limits and CI pins

**Feature:** 0000015-denial-limits-and-ci-pins
**Version:** 0.11.0

## In Scope
- `SECURITY_EVENT_LIMIT`, `securityEventSubject`, the limit in `recordSecurityEvent`, `countSince` in memory and in PostgreSQL, and the suppressed event counter (REQ-037).
- `pruneSecurityEvents`, the `denied-security-prune` kind, and `pruneBefore` in memory and in PostgreSQL (REQ-038).
- Migration 0010: the `subject` column, its index, and the wider kind check (REQ-037, REQ-038).
- The pinned gitleaks download in `ci.yml`, and the weekly `mutation.yml` workflow (REQ-039).

## Out of Scope
- A lockout of an actor after repeated denials.
- A prune that runs with no human.
- A subject for rows stored before migration 0010.

## Deferred
- ESLint and resilience tests: row 12. Until then `tsc` strict and the test suites are the only static checks.
- The prune runbook and the alert on suppressed events: row 15. Until then an operator reads the counter by hand.
