# Acceptance Evidence - 0000005-triage-and-deduplication

## Checks

| Check | Result |
|-------|--------|
| Library audit | Pass. The run adds no library. No library standards file is installed |
| Semantic coverage | Pass. Every criterion maps to a test, see below |
| Lint | Not configured. ESLint waits for TypeScript 7 support, roadmap row 9 |
| Typecheck | Pass. `tsc` strict, exit 0 |
| Tests | Pass in a clean clone with PostgreSQL 16 and Chromium. 30 files, 1,027 tests, 0 failures. Baseline holds no failures |
| Mutation | Pass. Domain 96.41 (break 90), application 92.00 (break 80) |
| Build | Not applicable. Node runs the sources through type stripping |
| Archetype gates | Pass. No gates installed |
| Dependency audit | Pass. `pnpm audit` reports 0 known vulnerabilities |

Self-corrections: 2. Both were test reworks: a strict index read in REQ-014 and a ticking-clock assertion in REQ-017.

## Criterion coverage

| Criterion | Test |
|-----------|------|
| REQ-014 AC-1 | `src/domain/test/test-req-014-signals-and-keys.test.ts:78` |
| REQ-014 AC-2 | `src/domain/test/test-req-014-signals-and-keys.test.ts:110` |
| REQ-014 AC-3 | `src/domain/test/test-req-014-signals-and-keys.test.ts:482` |
| REQ-015 AC-1 | `src/domain/test/test-req-015-triage-policy.test.ts:131` |
| REQ-015 AC-2 | `src/domain/test/test-req-015-triage-policy.test.ts:139`, `:149`, `:159` |
| REQ-015 AC-3 | `src/domain/test/test-req-015-triage-policy.test.ts:221` |
| REQ-016 AC-1 | `src/application/test/test-req-016-candidate-signals.test.ts:82` |
| REQ-016 AC-2 | `src/application/test/test-req-016-candidate-signals.test.ts:187` |
| REQ-016 AC-3 | `src/test-support/src/contracts.ts:555`, run by `src/test-support/test/test-req-016-signal-store-in-memory.test.ts:4` and `src/adapters/test/test-req-016-signal-store-postgres.test.ts:39` |
| REQ-017 AC-1 | `src/application/test/test-req-017-triage-run.test.ts:62` |
| REQ-017 AC-2 | `src/application/test/test-req-017-triage-run.test.ts:204` |
| REQ-017 AC-3 | `src/test-support/src/contracts.ts:619`, run by `src/test-support/test/test-req-017-triage-store-in-memory.test.ts:5` and `src/adapters/test/test-req-017-triage-store-postgres.test.ts:52` |

## Security

No critical or high finding. Overall risk is low. One low finding stays accepted: two triage workers on one Candidate can each record a decision. A work lease closes it when roadmap row 8 schedules triage. See `security-report.md`.

## Execution evidence

All 13 checks in `verification-report.md` read `verified`. The run used real Chromium and PostgreSQL:

- Two sightings of one thrown error merged into one key. The primary reached Ready with `severity-threshold-met` and its observation reference.
- The 404 stayed deferred at 2 sightings.
- A clean page created no Candidate.
- A missing catalogue entry gave Rejected with `unknown-entry`.

No criterion is `not-verifiable`.

## Search evidence

No report named a missing program. No claim rests on documentation alone.

## Docs edit pass

20 changed docs. One cycle corrected four claims in three docs. The final `prose-check.mjs` exit code is 0.
