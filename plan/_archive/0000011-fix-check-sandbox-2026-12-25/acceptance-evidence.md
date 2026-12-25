# Acceptance Evidence - 0000011-fix-check-sandbox

## Checks

| Check | Result |
|-------|--------|
| Library audit | Pass. The run adds no package. The sandbox uses util-linux programs on the host |
| Semantic coverage | Pass. Every criterion maps to a test, see below |
| Secret scan | Pass. `pnpm secrets` found no leaks in the clean clone |
| Lint | Pass. `pnpm lint` runs type-aware rules on `src` with no warning |
| Typecheck | Pass. `tsc` strict, exit 0 |
| Tests | Pass in a clean clone of `0ae48b6` with `REQUIRE_SANDBOX=1`, PostgreSQL 16, Chromium, and gitleaks. 74 files, 1,769 passed, 1 skipped guard, 0 failures. Baseline holds no failures |
| Mutation | Pass. Domain 96.45 (break 90), application 94.90 (break 80) |
| Build | Not applicable. Node runs the sources through type stripping |
| Archetype gates | Pass. No gates installed |
| Dependency audit | Pass. `pnpm audit` reports 0 known vulnerabilities |
| CI sandbox cases | Pending. The `check` job of the pull request must pass with `REQUIRE_SANDBOX=1` (REQ-046 AC-3) |

## Coverage

| Requirement | Tests |
|-------------|-------|
| REQ-044 check sandbox | `src/repository/test/test-req-044-check-sandbox.test.ts:36` to `:219`, 16 cases |
| REQ-045 unprivileged check user | `src/repository/test/test-req-045-unprivileged-check-user.test.ts:15` to `:174`, 10 cases |
| REQ-046 sandbox in CI | `src/quality-gates/test/test-req-046-sandbox-in-ci.test.ts`, 4 cases |
| REQ-047 sandbox runbook | `docs-check.mjs ship` and the runbook manifest `docs/manifest/runbooks/fix-check-sandbox.md.yml` |

Self-corrections: 17.

- A sandbox that could not start read as a failed check. `runCheck` now probes first and throws.
- The security review found that the check could plant a `.git` hook. The sandbox now covers `.git` and drops capabilities.
- The security review found that the check could rewrite a fixed file. The push now writes each file again.
- The hostile `.git` run found that the restore rejected a file at the clone root. A test now covers it.
- The security review found that the check reached the local PostgreSQL socket. The sandbox now covers the socket folders.
- The docs hook refused the runbook with no manifest for the file. The agent added one.
- docs-check refused `type: runbook`. The manifest now says `how-to`.
- oxlint refused a number in a template string. The probe now uses `String(code)`.
- The runbook held a passive line and the change word "new". The agent reworded both.
- An overview edit broke the docs-check word limit twice. The agent shortened the decision lines.
- docs-check refused a rewritten ADR-0013. The ADR now keeps its text and gains a Revision section.
- The P2 block recorded 1 agent, but P2 spawned none. The agent set it to 0.
- A build-log line and a design line ran past the sentence limit. The agent split both.
- A mode change on the scratchpad folder did not hold. The tests now pick a Node build that any user can run.
- Two stale clean-clone runs survived a stop, and a third never started. The agent stopped them by process id and ran one clean clone.

## Security

No open critical or high finding. Overall risk medium.

- The run mitigates S-001 (`.git` hooks) and S-002 (Unix sockets), both high, with a test for each.
- It also mitigates S-003, a rewritten file.
- S-004 stays accepted: the check can read world-readable host files, so the runbook asks for a dedicated host.

## Execution

- Scratch scripts ran `fixFinding` with the real git workspace and a hostile check, as root with `runAs` 65534.
- Loopback and a public address gave `ENETUNREACH`, and a 300-fork loop stopped with `Cannot fork`.
- A `.git` hook, a config read, and an unmount all failed, and the branch held the fixed file.
- A root worker with no `runAs` gave a check error at stage `workspace`, and the finding stayed InProgress.
- The sandbox added 24.5 ms for each check, against a 500 ms target.
- One criterion is `not-verifiable` here: CI runs only on the pull request.

## Docs edit pass

The changed user-facing docs took 2 cycles and 5 fixes. Final `prose-check` exit 0.

## Search evidence

No report named a missing program. `command -v unshare prlimit setpriv mount` found each program on this host.
