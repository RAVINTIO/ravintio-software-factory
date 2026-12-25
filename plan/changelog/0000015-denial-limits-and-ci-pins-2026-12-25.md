# Changelog (0000015-denial-limits-and-ci-pins, 25 DEC 2026)

**Feature:** Denial limits and CI pins
**Version:** 0.11.0
**PR:** [#11](https://github.com/ravintio/ravintio-software-factory/pull/11). The north-star skill sets the link in its post-merge commit.

## What changed

- `src/application`: `recordSecurityEvent` stores at most 100 events for each subject in 60 minutes. Each event over the limit counts on `ravintio.security.suppressed_events`.
- `src/application`: `SECURITY_EVENT_LIMIT` and `securityEventSubject`. A blocked request's subject is its journey entry. Every other event's subject is its actor.
- `src/application`: `pruneSecurityEvents` removes events at least 90 days old for a listed operator. A denial stores a `denied-security-prune` event.
- `src/application`: the `SecurityEventSink` port takes a subject in `record`, and gains `countSince` and `pruneBefore`.
- `src/test-support`: both methods on `RecordingSecuritySink`, and two contract suites.
- `src/adapters`: both methods on `PostgresSecurityEventStore`, and migration 0010 with a `subject` column, an index, and a wider kind check.
- CI: `ci.yml` downloads the gitleaks `v8.30.1` archive and checks its SHA-256. It no longer runs Go.
- CI: the new `mutation.yml` runs `pnpm mutate` each Monday and on demand.
- ADR-0032 to ADR-0034. Backlog entry 0000017 for stale row 8 deferrals in component docs.

## Why

A hostile page could fill `security_events` with one row for each request, and nothing removed old rows. CI built gitleaks with a floating Go version. The brief asks for a complete mutation campaign at least weekly.

## Deviations

- `pruneSecurityEvents` lives in `security-retention.ts`, so that no import cycle forms with `telemetry.ts`.
- Row 15 alert rules gain the suppressed event counter.

## Validation results

- 1,674 tests pass in a clean clone with PostgreSQL 16, Chromium, and gitleaks. Mutation scores: domain 96.62 (break 90), application 94.97 (break 80).
- `pnpm secrets`: no leaks. `pnpm audit`: 0 known vulnerabilities.
- The limit, the prune, migration 0010, and the gitleaks step ran by execution. The weekly workflow can run only after the merge.
- Security review: no open critical or high finding. Overall risk is low.

## Skipped phases

None
