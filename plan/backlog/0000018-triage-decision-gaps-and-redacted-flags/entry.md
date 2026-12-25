---
title: "Backlog Entry: 0000018 - triage decision gaps and redacted flags"
summary: "A discovered-but-out-of-scope item deferred for pickup at a future discovery run."
status: "open"
priority: "low"
theme: "resilience"
---
# Backlog Entry: 0000018 - triage decision gaps and redacted flags

**Source feature:** 0000016-lint-and-resilience-tests

**Source phase:** P3

**Deferral source:** discovered mid-flight

**Date filed:** 2026-12-25

---

## Problem

- A crash after a Rejected, Duplicate, or Ready move in `triageFinding` leaves the finding with no decision row. The state is right, but the decision log misses one row (security report S-004).
- `hasCredential` flags a URL whose secret query value already reads `[REDACTED]`. A guard can refuse redacted text that holds no secret (security report S-005).

## Suggested Action

- Let triage record a missing decision for its own claimed finding in any later state, through the idempotent moves.
- Skip a query value that equals the redaction marker in `hasSecretQueryName`, and test both guards with redacted input.

## Why Deferred

Neither item loses a finding or leaks a secret. Each needs its own design check.
