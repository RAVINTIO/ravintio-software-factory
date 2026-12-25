# Acceptance Evidence - 0000009-hardening-and-runbooks

## Checks

| Check | Result |
|-------|--------|
| Library audit | Pass. The run adds no npm package. gitleaks v8.30.1 is a tool in local checks and CI |
| Semantic coverage | Pass. Every criterion maps to a test, see below |
| Secret scan | Pass. `pnpm secrets` found no leaks in the clean clone |
| Lint | Not configured. ESLint waits for TypeScript 7 support, roadmap row 10 |
| Typecheck | Pass. `tsc` strict, exit 0 |
| Tests | Pass in a clean clone with PostgreSQL 16, Chromium, and gitleaks. 53 files, 1,493 passed, 1 skipped guard, 0 failures. Baseline holds no failures |
| Mutation | Pass. Domain 96.53 (break 90), application 94.85 (break 80) |
| Build | Not applicable. Node runs the sources through type stripping |
| Archetype gates | Pass. No gates installed |
| Dependency audit | Pass. `pnpm audit` reports 0 known vulnerabilities |

The skipped test is the guard that fails only when gitleaks is absent and `REQUIRE_GITLEAKS=1`.

Self-corrections: 5.

- The gate-write hook refused `.gitleaks.toml`, because a bare dotfile entry does not match its file pattern. The design now lists `./.gitleaks.toml`.
- Component docs deferred six items to row 9 that the roadmap row never named. Rows 10, 13, and 14 now hold them.
- The first verification prune removed nothing, because the script aged rows by the real clock, not the fixed test clock.
- The security event contract built an event with an invalid rejection reason. The implementer fixed the fixture.
- The README claimed that each security event lands in PostgreSQL. No process wires that store yet, so it now says the adapter can store each one.

## Security

No critical or high finding. Overall risk low. S-001 (Go toolchain pin), S-005 (security event growth), and S-007 (operator identity) stay open for row 10.

## Execution

A scratch script ran the use cases on the real PostgreSQL stores, and gitleaks ran on a scratch repository with a planted key. Every criterion is `verified`. See `verification-report.md`.

## Docs edit pass

The changed user-facing docs took 3 cycles and 8 fixes. Final `prose-check` exit 0.

## Criterion coverage

| Criterion | Test |
|-----------|------|
| REQ-030 AC-1 | `src/domain/test/test-req-030-has-credential.test.ts:9` |
| REQ-030 AC-2 | `src/domain/test/test-req-030-has-credential.test.ts:34` |
| REQ-030 AC-3 | `src/application/test/test-req-030-step-credential-check.test.ts:49`, `:60`, `:73` |
| REQ-031 AC-1 | `src/application/test/test-req-031-checkpoint-retention.test.ts:63`, `src/test-support/src/contracts.ts:937`, `:948` |
| REQ-031 AC-2 | `src/test-support/src/contracts.ts:959`, `:968`, `:976` |
| REQ-031 AC-3 | `src/application/test/test-req-031-checkpoint-retention.test.ts:106`, `:125`, `:146` |
| REQ-032 AC-1 | `src/test-support/src/security-event-store-contract.ts:64` |
| REQ-032 AC-2 | `src/test-support/src/security-event-store-contract.ts:70`, `:76` |
| REQ-032 AC-3 | `src/application/test/test-req-032-security-events.test.ts:10`, `src/adapters/test/test-req-032-security-event-store-postgres.test.ts:52` |
| REQ-033 AC-1 | `src/quality-gates/test/test-req-033-secret-scan.test.ts:91` |
| REQ-033 AC-2 | `src/quality-gates/test/test-req-033-secret-scan.test.ts:100`, `:106` |
| REQ-033 AC-3 | `src/quality-gates/test/test-req-033-secret-scan.test.ts:119`, `:128` |
