# Acceptance Evidence - 0000007-fixer-pull-request

## Checks

| Check | Result |
|-------|--------|
| Library audit | Pass. The run adds no package. The repository component uses Node built-ins and the `git` program |
| Semantic coverage | Pass. Every criterion maps to a test, see below |
| Lint | Not configured. ESLint waits for TypeScript 7 support, roadmap row 9 |
| Typecheck | Pass. `tsc` strict, exit 0 |
| Tests | Pass in a clean clone with PostgreSQL 16, Chromium, and git. 40 files, 1,264 tests, 0 failures. Baseline holds no failures |
| Mutation | Pass. Domain 96.55 (break 90), application 93.96 (break 80) |
| Build | Not applicable. Node runs the sources through type stripping |
| Archetype gates | Pass. No gates installed |
| Dependency audit | Pass. `pnpm audit` reports 0 known vulnerabilities |

Self-corrections: 5.

- A test-writer expected a wrong LCS count and built a fixture with equal paths.
- A symbolic link in the clone let a write leave it.
- The repository package listed domain but imported none of it.
- Verification found a fake `ghp_` key in the pull request body.
- The first clean clone timed out on a quadratic email pattern.

## Criterion coverage

| Criterion | Test |
|-----------|------|
| REQ-022 AC-1 | `src/domain/test/test-req-022-fix-policy.test.ts:48`, `:52`, `:58`, `:64` |
| REQ-022 AC-2 | `src/domain/test/test-req-022-fix-policy.test.ts:139`, `:233`, `:237`, `:242`, `:250` |
| REQ-022 AC-3 | `src/domain/test/test-req-022-fix-policy.test.ts:267`, `:287` |
| REQ-023 AC-1 | `src/domain/test/test-req-023-pull-request-body.test.ts:50` |
| REQ-023 AC-2 | `src/domain/test/test-req-023-pull-request-body.test.ts:64` |
| REQ-023 AC-3 | `src/domain/test/test-req-023-pull-request-body.test.ts:72` |
| REQ-024 AC-1 | `src/application/test/test-req-024-fix-run.test.ts:209` |
| REQ-024 AC-2 | `src/application/test/test-req-024-fix-run.test.ts:334`, `:371`, `:408`, `:433` |
| REQ-024 AC-3 | `src/application/test/test-req-024-fix-run.test.ts:466` |
| REQ-025 AC-1 | `src/repository/test/test-req-025-repository-adapters.test.ts:64` |
| REQ-025 AC-2 | `src/repository/test/test-req-025-repository-adapters.test.ts:78`, `:92`, `:107` |
| REQ-025 AC-3 | `src/repository/test/test-req-025-repository-adapters.test.ts:292` |

## Security

No critical or high finding. Overall risk is medium. Four low or medium findings stay accepted:

- S-001 (medium): the check command runs model-written test code as the worker user with network access. No worker wires the adapter yet. Roadmap row 9 adds a sandbox first.
- S-007: the host token scope waits for the row 9 runbook.
- S-008: the host reply has no shape check.
- S-010: `model_calls.output` keeps a secret that the model repeats.

The run fixed two findings: provider keys in text (S-005) and the quadratic email pattern (S-011). See `security-report.md`.

## Execution evidence

All 7 checks in `verification-report.md` read `verified`. The run used real git, the real SDK, and PostgreSQL against local servers:

- The happy path pushed `fix/finding-1` with only the two proposed files and opened one pull request.
- A host failure after the create gave `error` at stage `host`. The retry reused the pull request with no model call, clone, or POST.
- A blocked path and a test that passed without the fix each gave Blocked with no push.
- No stored row held the token or the key. Each clone folder was gone after its run.

No criterion is `not-verifiable`. No call to GitHub or the live Claude API ran.

## Search evidence

No report named a missing program. No claim rests on documentation alone.

## Docs edit pass

23 changed docs. Two cycles made 9 fixes. Most corrected a claim against the code, such as the fix-run steps and the blocked file names. The final `prose-check.mjs` exit code is 0.
