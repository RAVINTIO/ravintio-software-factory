# Changelog (0000005-triage-and-deduplication, 21 DEC 2026)

**Feature:** Triage and deduplication
**Version:** 0.5.0
**PR:** [#5](https://github.com/ravintio/ravintio-software-factory/pull/5). The north-star skill sets the link in its post-merge commit.

## What changed

- `src/domain`: `extractSignals`, `normaliseRoute`, `normaliseMessage`, `normaliseSignal`, and `dedupBasis` turn evidence into signals and the `dedup/v1` key basis.
- `src/domain`: `classifySignal` and `decideTriage` apply `triage-policy/v1`. The policy promotes, defers, or rejects each signal with a named reason.
- `src/application`: `runDiscovery` records one Candidate and one stored signal for each signal. The new `FindingSignalStore` port holds the signals.
- `src/application`: `triageFinding` claims a Candidate, merges repeats under one key, and promotes a primary to Ready. The new `TriageStore` port holds keys, sightings, and decisions.
- `src/test-support`: in-memory signal and triage stores and two contract suites.
- `src/adapters`: `PostgresFindingSignalStore`, `PostgresTriageStore`, and migrations 0004 and 0005. These add four tables and one index.
- ADR-0015 to ADR-0017, and migrations M-005 and M-006.

## Why

Discovery now records observations from real browsers. Triage turns them into findings a fixer can trust: one finding per defect, each with a reason and a policy version. Row 7 lets a fixer lease a Ready finding.

## Deviations

- `PostgresTriageStore.register` takes an advisory lock on the key. Without it, 10 concurrent registers counted sightings out of order.
- `triage_decisions` keys on a sequence column, with a unique id. The sequence keeps record order when two decisions share a time.
- `triageFinding` throws when a transition does not commit. Each move carries an idempotency key, so a retry replays the moves that already committed.

## Validation results

- 1,027 tests pass in a clean clone with PostgreSQL 16 and Chromium. Mutation scores: domain 96.41 (break 90), application 92.00 (break 80).
- `pnpm audit`: 0 known vulnerabilities.
- All 13 checks verified by execution with real Chromium and PostgreSQL.
- Security review: no open critical or high finding.

## Skipped phases

None
