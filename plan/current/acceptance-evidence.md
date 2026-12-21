# Acceptance Evidence - 0000001-walking-skeleton

## Checks

| Check | Result |
|-------|--------|
| Library audit | Pass. No avoided TypeScript library is installed |
| Semantic coverage | Pass. Every criterion maps to a test, see below |
| Lint | Not configured. ESLint waits for TypeScript 7 support, roadmap row 9 |
| Typecheck | Pass. `tsc` strict, exit 0 |
| Tests | Pass in a clean clone. 4 files, 495 tests, 0 failures. Baseline holds no failures |
| Mutation | Pass. Domain 100 (break 90), application 94.17 (break 80) |
| Build | Not applicable. Node runs the sources through type stripping |
| Archetype gates | Pass. No gates installed |
| Dependency audit | Pass after ADR-0005. 0 known vulnerabilities |

Self-correction cycles in P3: 2. One pinned the CI actions. One added the advisory overrides.

## Criterion coverage

| Criterion | Test |
|-----------|------|
| REQ-001 AC-1 to AC-3 | `src/domain/test/req-001-toolchain.test.ts:8` |
| REQ-002 AC-1 | `src/domain/test/test-req-002-finding-state-machine.test.ts:133` |
| REQ-002 AC-2 | `src/domain/test/test-req-002-finding-state-machine.test.ts:261` |
| REQ-002 AC-3 | `src/domain/test/test-req-002-finding-state-machine.test.ts:350` |
| REQ-003 AC-1 | `src/application/test/test-req-003-transition-use-case.test.ts:63` |
| REQ-003 AC-2 | `src/application/test/test-req-003-transition-use-case.test.ts:120` |
| REQ-003 AC-3 | `src/application/test/test-req-003-transition-use-case.test.ts:169` |
| REQ-004 AC-1 | `src/application/test/test-req-004-demo-walk.test.ts:14`, `:61` |
| REQ-004 AC-2 | `src/application/test/test-req-004-demo-walk.test.ts:78` |

## Security

No critical or high finding. The run mitigated two medium findings: dev advisories (ADR-0005) and floating CI action tags. Two low findings stay open for later rows: unbounded input strings and caller-supplied roles. See `plan/current/security-report.md`.

## Execution

10 of 11 criteria are `verified` by running the software. See `plan/current/verification-report.md`. REQ-001 AC-3 is `not-verifiable` in P3, because the `ci` workflow runs only on a pull request. P4 waits for its green run.

## Search evidence

No check reported a missing program. Node 26 and pnpm 12 came from their official releases.

## Docs edit pass

8 changed docs, 1 cycle, final `prose-check.mjs` exit 0.
