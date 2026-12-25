# Acceptance Evidence - 0000016-lint-and-resilience-tests

## Checks

| Check | Result |
|-------|--------|
| Library audit | Pass. `oxlint` 1.99.0 and `oxlint-tsgolint` 7.1.2000, exact pins with lockfile hashes (ADR-0035) |
| Semantic coverage | Pass. Every criterion maps to a test, see below |
| Secret scan | Pass. `pnpm secrets` found no leaks in the clean clone |
| Lint | Pass. `pnpm lint` runs type-aware rules on `src` with no warning, in 0.73 seconds |
| Typecheck | Pass. `tsc` strict, exit 0 |
| Tests | Pass in a clean clone with PostgreSQL 16, Chromium, and gitleaks. 71 files, 1,730 passed, 1 skipped guard, 0 failures. Baseline holds no failures |
| Mutation | Pass. Domain 96.45 (break 90), application 94.90 (break 80) |
| Build | Not applicable. Node runs the sources through type stripping |
| Archetype gates | Pass. No gates installed |
| Dependency audit | Pass. `pnpm audit` reports 0 known vulnerabilities |

## Coverage

| Requirement | Tests |
|-------------|-------|
| REQ-040 lint in check | `src/quality-gates/test/test-req-040-lint.test.ts:36` to `:93`, `src/quality-gates/test/req-001-toolchain.test.ts` |
| REQ-041 transient model failures | `src/application/test/test-req-024-fix-run.test.ts:904`, `:909`, `:930`, `:955` |
| REQ-042 worker resilience suite | `src/application/test/test-req-042-worker-resilience.test.ts:196` to `:438` |
| REQ-043 worker security suite | `src/application/test/test-req-043-worker-security.test.ts:92` to `:444`, four `req-043` cases in `src/domain/test/test-req-011-redaction-rules.test.ts` |

Self-corrections: 11.

- The agent edited the wrong line of `design.md` and restored it in the next commit.
- `baseline-failures.md` first named the previous feature. The agent fixed the name.
- REQ-041 AC-1 asserted no new event. The fix itself moves Ready to InProgress, so the test and the requirement now assert that one event.
- A commit subject ran to 73 characters. The hook refused it, and the agent shortened it.
- The gate-write hook refused `.oxlintrc.json`. The design now lists `./.oxlintrc.json`.
- An overview edit broke the docs-check word limit. The agent merged bullets.
- The triage resume first resumed a manual claim. It now needs triage's own claim outcome (ADR-0038).
- The disable-comment search matched its own test file. The search now skips that file.
- A mutant on the Triaging check survived. A reject-crash test now pins it.
- Equivalent mutants on the failed-kind check survived. `isTransient` now takes a null category.
- The build log missed the RED marker for U1. The agent added it with the time of the failing run from the session record.

## Security

No critical or high finding. Overall risk low. The run fixes S-001, a route credential after white space. S-003 (concurrent resumes) stays open for row 14. S-004 and S-005 go to backlog entry 0000018.

## Execution

A scratch script ran the fix and triage use cases on the real PostgreSQL stores. A timeout kept the finding InProgress with no lease, and the next run opened a pull request. An auth failure still blocked. A crash after the triage claim resumed on replay with one decision. `redactText` redacted a route credential. oxlint failed a scratch file with a floating promise. Six checks are `verified`. See `verification-report.md`.

## Docs edit pass

The changed user-facing docs took 3 cycles and 8 fixes. Final `prose-check` exit 0.
