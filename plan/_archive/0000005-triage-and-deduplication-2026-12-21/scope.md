---
title: "Scope - triage-and-deduplication"
summary: "Defines explicit boundaries of what is in scope and out of scope."
status: "active"
version: "0.5.0"
---
# Scope - triage-and-deduplication

**Feature:** 0000005-triage-and-deduplication
**Version:** 0.5.0

## In Scope
- `extractSignals`, `normaliseRoute`, `normaliseMessage`, `normaliseSignal`, and `dedupBasis` in `src/domain` (REQ-014).
- `classifySignal` and `decideTriage` under `triage-policy/v1` (REQ-015).
- The `FindingSignalStore` port, candidate recording in `runDiscovery`, its fake, contract suite, PostgreSQL store, and migration 0004 (REQ-016).
- The `TriageStore` port, `triageFinding`, its fake, contract suite, PostgreSQL store, and migration 0005 (REQ-017).

## Out of Scope
- Model-assisted triage.
- A human-facing queue screen.

## Deferred
- A scheduled triage worker loop: row 8. Until then a caller triages one finding per call.
- Re-triage when the policy version changes: row 9. Until then a decision keeps the version it ran under.
- A queue view of deferred findings: row 8. Until then decisions hold the deferral reason.
