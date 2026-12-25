# Acceptance Evidence - 0000010-operator-identity-and-cost-limits

## Checks

| Check | Result |
|-------|--------|
| Library audit | Pass. The run adds no package |
| Semantic coverage | Pass. Every criterion maps to a test, see below |
| Secret scan | Pass. `pnpm secrets` found no leaks in the clean clone |
| Lint | Not configured. ESLint waits for TypeScript 7 support, roadmap row 12 |
| Typecheck | Pass. `tsc` strict, exit 0 |
| Tests | Pass in a clean clone with PostgreSQL 16, Chromium, and gitleaks. 61 files, 1,612 passed, 1 skipped guard, 0 failures. Baseline holds no failures |
| Mutation | Pass. Domain 96.62 (break 90), application 94.67 (break 80) |
| Build | Not applicable. Node runs the sources through type stripping |
| Archetype gates | Pass. No gates installed |
| Dependency audit | Pass. `pnpm audit` reports 0 known vulnerabilities |

The skipped test is the guard that fails only when gitleaks is absent and `REQUIRE_GITLEAKS=1`.

Self-corrections: 6.

- The agent wrote the requirement files before the story map. The story map found no new gap, so the requirements stand.
- The REQ-034 prune case needed a second old checkpoint, because retention keeps a replayed one.
- A spend denial inside `fixFinding` moved the finding to Blocked, which is terminal. `fixFinding` now returns `spend-limited` and keeps InProgress.
- The design said `isOperator` returns a boolean. It resolves to one.
- ADR-0031 cited ADR-0019 for the model call record. ADR-0020 holds that decision.
- The verification script first imported the fix prompt from application. The domain exports it.

## Security

No critical or high finding. Overall risk low. S-001 (the caller supplies the operator id) stays open for row 14. S-002 (the file owner and mode) stays open for row 15.

## Execution

A scratch script ran the use cases on the real PostgreSQL stores and loaded real directory files. Three criteria are `verified`. One sub-check, the spend denial inside `fixFinding`, is `not-verifiable` by the script, because the fix path needs a seeded finding and a fake workspace. See `verification-report.md`.

## Docs edit pass

The changed user-facing docs took 2 cycles and 4 fixes. Final `prose-check` exit 0.

## Criterion coverage

| Criterion | Test |
|-----------|------|
| REQ-034 AC-1 | `src/application/test/test-req-034-operator-directory-check.test.ts:79` |
| REQ-034 AC-2 | `src/application/test/test-req-034-operator-directory-check.test.ts:93` |
| REQ-034 AC-3 | `src/application/test/test-req-034-operator-directory-check.test.ts:106`, `:117` |
| REQ-035 AC-1 | `src/domain/test/test-req-035-parse-operator-directory.test.ts:21`, `:28`, `:44` |
| REQ-035 AC-2 | `src/domain/test/test-req-035-parse-operator-directory.test.ts:58`, `:91`, `:114`, `:122` |
| REQ-035 AC-3 | `src/adapters/test/test-req-035-operator-directory-file.test.ts:35`, `:49`, `:74` |
| REQ-036 AC-1 | `src/application/test/test-req-036-spend-limit.test.ts:79`, `src/test-support/src/spend-contract.ts:55`, `:71` |
| REQ-036 AC-2 | `src/application/test/test-req-036-spend-limit.test.ts:90`, `src/application/test/test-req-024-fix-run.test.ts:880` |
| REQ-036 AC-3 | `src/domain/test/test-req-036-spend-limit.test.ts:23`, `:37`, `src/application/test/test-req-036-spend-limit.test.ts:121` |
