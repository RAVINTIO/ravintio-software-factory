# Acceptance Evidence - 0000002-durable-workflow-store

## Checks

| Check | Result |
|-------|--------|
| Library audit | Pass. No library standards file lists an avoided TypeScript library |
| Semantic coverage | Pass. Every criterion maps to a test, see below |
| Lint | Not configured. ESLint waits for TypeScript 7 support, roadmap row 9 |
| Typecheck | Pass. `tsc` strict, exit 0 |
| Tests | Pass in a clean clone with PostgreSQL 16. 8 files, 581 tests, 0 failures. Baseline holds no failures |
| Mutation | Pass. Domain 100 (break 90), application 95.57 (break 80). Adapters has no mutation run (ADR-0007) |
| Build | Not applicable. Node runs the sources through type stripping |
| Archetype gates | Pass. No gates installed |
| Dependency audit | Pass. 0 known vulnerabilities with `pg` 8.23.1 |

Self-correction cycles in P3: 0.

## Criterion coverage

| Criterion | Test |
|-----------|------|
| REQ-005 AC-1 | `src/domain/test/test-req-005-lease-policy.test.ts:34` |
| REQ-005 AC-2 | `src/domain/test/test-req-005-lease-policy.test.ts:99` |
| REQ-005 AC-3 | `src/domain/test/test-req-005-lease-policy.test.ts:159` |
| REQ-006 AC-1 | `src/application/test/test-req-006-lease-use-cases.test.ts:57` |
| REQ-006 AC-2 | `src/application/test/test-req-006-lease-use-cases.test.ts:95` |
| REQ-006 AC-3 | `src/application/test/test-req-006-lease-use-cases.test.ts:125` |
| REQ-007 AC-1 | `src/test-support/src/contracts.ts:87`, `:181`, run by `src/test-support/test/test-req-007-contracts-in-memory.test.ts` and `src/adapters/test/test-req-007-postgres-adapters.test.ts` |
| REQ-007 AC-2 | `src/adapters/test/test-req-007-postgres-adapters.test.ts:95` |
| REQ-007 AC-3 | `src/adapters/test/test-req-007-postgres-adapters.test.ts:110`, `:132` |

## Security

No critical or high finding stays open. The run mitigated the SQL injection risk with parameterised queries, and the lost update risk with a version guard. Two low findings stay open: predictable lease tokens and unbounded input strings. See `plan/current/security-report.md`.

## Execution

10 of 11 checks are `verified` by running the software against PostgreSQL. See `plan/current/verification-report.md`. The CI database service is `not-verifiable` in P3, because the `ci` workflow runs only on a pull request. P4 waits for its green run.

## Docs edit pass

23 changed docs reviewed. 10 edits in 7 docs, 2 cycles. Final `prose-check.mjs` exit code: 0.

## Search evidence

No check reported a missing program.
