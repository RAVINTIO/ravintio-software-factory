---
title: "Scope - browser-evidence-capture"
summary: "Defines explicit boundaries of what is in scope and out of scope."
status: "active"
version: "0.4.0"
---
# Scope - browser-evidence-capture

**Feature:** 0000004-browser-evidence-capture
**Version:** 0.4.0

## In Scope
- `redactText`, `redactUrl`, and `redactHeaders` in `src/domain` (REQ-011).
- `boundEvidence`, the evidence and observation ports, `recordObservation`, both fakes, both contract suites, `FileEvidenceStore`, `PostgresObservationStore`, and migration 0003 (REQ-012).
- The `JourneyRunner` port, `PlaywrightJourneyRunner` in the new `src/browser`, fixture pages, `runDiscovery`, and the CI Chromium install (REQ-013).

## Out of Scope
- Firefox and WebKit runs.
- Video, traces, and customer-like interaction beyond page load.

## Deferred
- S3-compatible artefact storage: row 8. Until then artefacts live on a local disk.
- Accessibility and layout checks: row 9.
- Scheduled discovery runs: row 8.
- Interaction steps in catalogue entries: a later row. Until then a journey loads its start route only.
