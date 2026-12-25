# Changelog (0000016-lint-and-resilience-tests, 25 DEC 2026)

**Feature:** Lint and resilience tests
**Version:** 0.12.0
**PR:** [#12](https://github.com/ravintio/ravintio-software-factory/pull/12). The north-star skill sets the link in its post-merge commit.

## What changed

- Root: `pnpm lint` runs oxlint 1.99.0 with type-aware rules from `oxlint-tsgolint` 7.1.2000. `pnpm check` runs it after the secret scan. `.oxlintrc.json` holds the rules (ADR-0035).
- `src/application`: `fixFinding` returns `model-unavailable` on a timeout, a rate limit, a provider error, or a network failure. The finding stays InProgress and the lease ends. `TRANSIENT_MODEL_FAILURES` lists the four categories (ADR-0036).
- `src/application`: `triageFinding` resumes a Triaging finding that holds its own claim outcome and no decision (ADR-0038).
- `src/domain`: `redactText` redacts a secret query value in a route that follows white space.
- `src/test-support`: `faultyDependencies` injects one planned fault on the nth call of a port method. `HOSTILE_INPUTS` holds prompt injections, credential strings, and forged roles (ADR-0037).
- Tests: a worker resilience suite and a worker security suite for discovery, triage, and the fixer.
- Docs: the ESLint tech debt lines leave every component. Backlog entry 0000018 holds two follow-ups.

## Why

The brief asks for lint in the quality gates, and for resilience and security tests of the workers. A provider outage blocked every finding in progress. The new suites found a triage claim that a crash left stuck, and a credential that redaction kept.

## Deviations

- The design lists `./.oxlintrc.json`, because the gate-write hook skips a bare file name that starts with a dot.
- REQ-042 gained the triage resume, and REQ-043 gained the route redaction fix.
- Row 15 alert rules gain repeated transient model failures.

## Validation results

- 1,730 tests pass in a clean clone with PostgreSQL 16, Chromium, and gitleaks. Mutation scores: domain 96.45 (break 90), application 94.90 (break 80).
- `pnpm lint`: no warning. `pnpm secrets`: no leaks. `pnpm audit`: 0 known vulnerabilities.
- The transient failure, the triage resume, the redaction, and the lint ran by execution.
- Security review: no open critical or high finding. Overall risk is low.

## Skipped phases

None
