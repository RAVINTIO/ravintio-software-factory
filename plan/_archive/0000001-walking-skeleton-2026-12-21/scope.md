---
title: "Scope - walking-skeleton"
summary: "Defines explicit boundaries of what is in scope and out of scope."
status: "active"
version: "0.1.0"
---
# Scope - walking-skeleton

**Feature:** 0000001-walking-skeleton
**Version:** 0.1.0

## In Scope
- A pnpm 12 workspace over `src/*` with strict TypeScript 7, Vitest 5, and StrykerJS 10 (REQ-001).
- A `ci` GitHub Actions workflow that runs `pnpm check` on Node 26 (REQ-001).
- The finding state machine, role authority table, and frozen transition events in `src/domain` (REQ-002).
- The `recordCandidate` and `transitionFinding` use cases and four ports in `src/application` (REQ-003).
- Deterministic fakes for every port in `src/test-support` (REQ-003).
- The `pnpm demo` walk from Candidate to PrOpen (REQ-004).

## Out of Scope
- PostgreSQL storage of findings and events. Row 2 covers it.
- Leases, queues, object storage, browser sessions, model calls, and HTTP endpoints.
- Merge, deploy, release, production data, and permission changes.

## Deferred
- Durable storage and leases: row 2. Blocks nothing in this row.
- A Deferred triage outcome and the way out of Blocked: row 5. Until then, Blocked is terminal.
- ESLint: row 9. typescript-eslint does not yet declare TypeScript 7 support. Until then, `tsc` strict mode is the only static gate.
- Latency, availability, and scale targets: rows 2 and 8. This row has no I/O and no service.
