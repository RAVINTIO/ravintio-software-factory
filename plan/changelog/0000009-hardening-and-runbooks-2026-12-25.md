# Changelog (0000009-hardening-and-runbooks, 25 DEC 2026)

**Feature:** Hardening
**Version:** 0.9.0
**PR:** [#9](https://github.com/ravintio/ravintio-software-factory/pull/9). The north-star skill sets the link in its post-merge commit.

## What changed

- `.gitleaks.toml` and a `pnpm secrets` script. `pnpm check` runs the gitleaks scan of the whole git history first. CI installs gitleaks v8.30.1 and fetches the full history.
- `src/quality-gates`: a new component. Its tests plant a random key in a scratch repository and check that the scan fails. They also check the scripts and the CI file.
- `src/domain`: `hasCredential` finds a token, key, bearer value, or a URL or route with user info or a secret query name.
- `src/application`: `runWorkerStep` refuses a step whose command holds a credential, before any store call.
- `src/application`: `pruneCheckpoints` lets a human remove old finished and failed checkpoints. It keeps each replay chain that a kept checkpoint names. Any other role gets `denied` and a security event.
- `src/application`: a `SecurityEventStore` port and `SECURITY_EVENT_KINDS`. `recordSecurityEvent` redacts a blocked request URL before any sink.
- `src/test-support`: `InMemoryWorkerStore.pruneCheckpoints`, `RecordingSecuritySink.recent`, and `securityEventStoreContract`.
- `src/adapters`: `PostgresWorkerStore.pruneCheckpoints`, `PostgresSecurityEventStore`, and migration 0008 with one additive table.
- ADR-0027 to ADR-0029.

## Why

The north star asks for secrets to stay out of the repository, evidence, and model input. Feature 8 left two gaps: a step command could store a credential, and checkpoints grew without a limit. Denied actions lived only in memory, so a restart lost them.

## Deviations

- Roadmap row 9 split. Operator identity, cost limits, and denial rate limits moved to row 10. The fix check sandbox, the worker runtime, and runbooks moved to rows 11 to 13. Row 14 holds the recovery and defect-class work.
- The secret scan uses no path allowlist. Tests use values that start with `test-`, or build a random value at run time.
- No process wires `PostgresSecurityEventStore` yet. Row 12 adds the worker runtime that does.

## Validation results

- 1,493 tests pass in a clean clone with PostgreSQL 16, Chromium, and gitleaks. Mutation scores: domain 96.53 (break 90), application 94.85 (break 80).
- `pnpm secrets`: no leaks. `pnpm audit`: 0 known vulnerabilities.
- All 4 brief criteria verified by execution on PostgreSQL and a scratch git repository.
- Security review: no open critical or high finding. Overall risk is low.

## Skipped phases

None
