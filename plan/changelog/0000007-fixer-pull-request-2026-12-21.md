# Changelog (0000007-fixer-pull-request, 21 DEC 2026)

**Feature:** Fixer and pull request
**Version:** 0.7.0
**PR:** [#7](https://github.com/ravintio/ravintio-software-factory/pull/7). The north-star skill sets the link in its post-merge commit.

## What changed

- `src/domain`: `FIX_PROPOSAL_PROMPT` v1, `checkChangeSet`, `countChangedLines`, `decideRegressionProof`, and `fixBranchName` hold the change policy and the proof rule.
- `src/domain`: `renderPullRequest` builds the title and the eight-section body, with redaction and broken mentions.
- `src/domain`: `redactText` now removes GitHub, Anthropic, OpenAI, AWS, and Slack key formats. Its email pattern now runs in linear time.
- `src/application`: `fixFinding` turns a Ready finding into one pull request or a Blocked finding with a reason. The new `FixWorkspaceFactory` and `PullRequestHost` ports serve it.
- `src/test-support`: `FakeFixWorkspaceFactory` and `FakePullRequestHost`, wired into `fakeDependencies`.
- `src/repository`: a new component. `GitFixWorkspaceFactory` works in a temporary git clone. `GitHubPullRequestHost` calls only the pulls list and create endpoints.
- ADR-0021 to ADR-0023.

## Why

The north star stops the first release at an open pull request. The fixer reproduces a finding, proposes one source change and one test, and proves the test fails without the change. A human then reviews the pull request. The fixer never merges.

## Deviations

- PrOpen moves use the idempotency key `fix:{findingId}:pr`. A missing signal, observation, or catalogue entry gives Blocked with `not-reproduced`. REQ-024 now states both.
- The fake pull request host fails by call, `findOpen` or `open`, not by stage. The retry case needs `open` to fail after `findOpen` succeeds.
- The workspace also refuses a path that leaves the clone through a symbolic link.
- Roadmap row 9 gains a sandbox for the fix check (security finding S-001).

## Validation results

- 1,264 tests pass in a clean clone with PostgreSQL 16, Chromium, and git. Mutation scores: domain 96.55 (break 90), application 93.96 (break 80).
- `pnpm audit`: 0 known vulnerabilities.
- All 7 checks verified by execution with real git, the real SDK, and PostgreSQL against local servers.
- Security review: no open critical or high finding. Overall risk is medium.

## Skipped phases

None
