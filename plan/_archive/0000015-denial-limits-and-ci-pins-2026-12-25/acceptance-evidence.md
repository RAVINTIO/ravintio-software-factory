# Acceptance Evidence - 0000015-denial-limits-and-ci-pins

## Checks

| Check | Result |
|-------|--------|
| Library audit | Pass. The run adds no package |
| Semantic coverage | Pass. Every criterion maps to a test, see below |
| Secret scan | Pass. `pnpm secrets` found no leaks in the clean clone |
| Lint | Not configured. ESLint waits for TypeScript 7 support, roadmap row 12 |
| Typecheck | Pass. `tsc` strict, exit 0 |
| Tests | Pass in a clean clone with PostgreSQL 16, Chromium, and gitleaks. 68 files, 1,674 passed, 1 skipped guard, 0 failures. Baseline holds no failures |
| Mutation | Pass. Domain 96.62 (break 90), application 94.97 (break 80). The new files scored 100 and 96.15 before the survivor fix |
| Build | Not applicable. Node runs the sources through type stripping |
| Archetype gates | Pass. No gates installed |
| Dependency audit | Pass. `pnpm audit` reports 0 known vulnerabilities |

The skipped test is the guard that fails only when gitleaks is absent and `REQUIRE_GITLEAKS=1`.

Self-corrections: 6.

- The agent passed the wrong phase number to `build-log-phase.mjs next` at the P0 close. The script refused, and the agent reran it with 0.
- `pruneSecurityEvents` moved to `security-retention.ts` so that no import cycle forms. The requirement and design now name the file.
- Two mutants that dropped the prune's telemetry attributes survived. A new test pins the attributes.
- The design called any blank field invalid. The code checks `actorId` and `correlationId`, as the requirement says, and the design now matches.
- The docs edit pass fixed four claims, among them who GitHub tells when a scheduled run fails.
- A commit subject ran to 73 characters. The hook refused it, and the agent shortened it.

## Security

No critical or high finding. Overall risk low. S-001 (a flood hides later events for 60 minutes) stays open for the row 15 alert. S-003 (the caller supplies the operator id) stays open for row 14.

## Execution

A scratch script ran the use cases on the real PostgreSQL store. `psql` ran migration 0010 on a table that held a row. The gitleaks step of `ci.yml` ran in a scratch folder. Four checks are `verified`. The weekly workflow is `not-verifiable` before the merge, because GitHub runs it only from the default branch. See `verification-report.md`.

## Docs edit pass

The changed user-facing docs took 2 cycles and 4 fixes. Final `prose-check` exit 0.

## Criterion coverage

| Criterion | Test |
|-----------|------|
| REQ-037 AC-1 | `src/application/test/test-req-037-security-event-limit.test.ts:48`, `:88`, `:99`, `src/test-support/src/security-event-limit-contract.ts:30`, `:53`, `:61` |
| REQ-037 AC-2 | `src/application/test/test-req-037-security-event-limit.test.ts:64`, `:111` |
| REQ-037 AC-3 | `src/application/test/test-req-037-security-event-limit.test.ts:185` |
| REQ-038 AC-1 | `src/application/test/test-req-038-security-event-retention.test.ts:60`, `:68`, `:77`, `src/test-support/src/security-event-retention-contract.ts:50` |
| REQ-038 AC-2 | `src/application/test/test-req-038-security-event-retention.test.ts:115`, `:126` |
| REQ-038 AC-3 | `src/application/test/test-req-038-security-event-retention.test.ts:139`, `:161`, `src/test-support/src/security-event-retention-contract.ts:70` |
| REQ-039 AC-1 | `src/quality-gates/test/test-req-039-ci-pins.test.ts:15`, `:20`, `:27`, `:35`, `:41` |
| REQ-039 AC-2 | `src/quality-gates/test/test-req-039-ci-pins.test.ts:51`, `:55`, `:65`, `:73`, `:81` |
| REQ-039 AC-3 | `src/quality-gates/test/test-req-039-ci-pins.test.ts:89` |
