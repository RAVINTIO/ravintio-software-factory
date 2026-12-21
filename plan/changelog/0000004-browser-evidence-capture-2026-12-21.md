# Changelog (0000004-browser-evidence-capture, 21 DEC 2026)

**Feature:** Browser evidence capture
**Version:** 0.4.0
**PR:** [#4](https://github.com/ravintio/ravintio-software-factory/pull/4). The north-star skill sets the link in its post-merge commit.

## What changed

- `src/domain`: `redactText`, `redactUrl`, and `redactHeaders` remove credential headers, URL user info, secret query and fragment values, bearer values, JWTs, and emails.
- `src/domain`: `boundEvidence` and `DEFAULT_EVIDENCE_LIMITS` cap lists, texts, and screenshots. `VIEWPORT_SIZES` and `JOURNEY_OUTCOMES` name the run inputs and results.
- `src/application`: `recordObservation`, `runDiscovery`, and the `EvidenceStore`, `ObservationStore`, and `JourneyRunner` ports. The security sink gains `blocked-request` events.
- `src/browser` (new): `PlaywrightJourneyRunner` runs one journey in a fresh Chromium context. It blocks every request and WebSocket to a host outside the entry.
- `src/test-support`: in-memory evidence and observation stores, `FakeJourneyRunner`, and two contract suites.
- `src/adapters`: `FileEvidenceStore`, `PostgresObservationStore`, and migration 0003, which adds one table and one index.
- CI installs Chromium before `pnpm check`.
- ADR-0012 to ADR-0014 and migration M-004.

## Why

Discovery needs evidence from real browsers that is safe to store and small enough to triage. Triage and deduplication in row 5 read these observations.

## Deviations

- The URL rule also redacts fragment pairs and runs the text rules on the path. The design redaction table lists both.
- `FileEvidenceStore` writes a temp file and renames it, so a cut-off write leaves no partial file.
- The runner also routes WebSockets through the host check.
- `recordObservation` refuses unparseable timestamps.

## Validation results

- 869 tests pass in a clean clone with PostgreSQL 16 and Chromium. Mutation scores: domain 95.38 (break 90), application 90.94 (break 80).
- `pnpm audit`: 0 known vulnerabilities.
- All 11 checks verified by execution with real Chromium and PostgreSQL.
- Security review: no open critical or high finding.

## Skipped phases

None
