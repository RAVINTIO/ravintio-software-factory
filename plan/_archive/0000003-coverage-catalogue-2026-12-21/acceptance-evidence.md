# Acceptance Evidence - 0000003-coverage-catalogue

## Checks

| Check | Result |
|-------|--------|
| Library audit | Pass. No library standards file lists an avoided TypeScript library |
| Semantic coverage | Pass. Every criterion maps to a test, see below |
| Lint | Not configured. ESLint waits for TypeScript 7 support, roadmap row 9 |
| Typecheck | Pass. `tsc` strict, exit 0 |
| Tests | Pass in a clean clone with PostgreSQL 16. 14 files, 744 tests, 0 failures. Baseline holds no failures |
| Mutation | Pass. Domain 94.50 (break 90), application 87.00 (break 80) |
| Build | Not applicable. Node runs the sources through type stripping |
| Archetype gates | Pass. No gates installed |
| Dependency audit | Pass. 0 known vulnerabilities. The run added no dependency |

Self-correction cycles in P3: 0.

## Criterion coverage

| Criterion | Test |
|-----------|------|
| REQ-008 AC-1 and AC-2 | `src/domain/test/test-req-008-catalogue-validation.test.ts:66` |
| REQ-008 AC-3 | `src/domain/test/test-req-008-catalogue-validation.test.ts:402` |
| REQ-008 command | `src/application/test/test-req-008-catalogue-check.test.ts:14`, `:32` |
| REQ-009 AC-1 | `src/domain/test/test-req-009-selection-policy.test.ts:80` |
| REQ-009 AC-2 | `src/domain/test/test-req-009-selection-policy.test.ts:96` |
| REQ-009 AC-3 | `src/domain/test/test-req-009-selection-policy.test.ts:179` |
| REQ-009 speed | `src/domain/test/test-req-009-selection-policy.test.ts:325` |
| REQ-010 AC-1 | `src/application/test/test-req-010-select-next-coverage.test.ts:32` |
| REQ-010 AC-2 | `src/application/test/test-req-010-select-next-coverage.test.ts:51` |
| REQ-010 AC-3 | `src/test-support/src/contracts.ts:301`, run by `src/test-support/test/test-req-010-selection-store-in-memory.test.ts` and `src/adapters/test/test-req-010-selection-store-postgres.test.ts` |

## Security

No critical or high finding stays open. The host check and the secret reference pattern mitigate the two high findings. Two low items stay open from row 2. See `plan/current/security-report.md`.

## Execution

All 10 checks are `verified` by running the software. See `plan/current/verification-report.md`.

## Docs edit pass

25 changed docs reviewed. 15 docs edited and 3 manifests updated, 1 cycle. Final `prose-check.mjs` exit code: 0.

## Search evidence

No check reported a missing program.
