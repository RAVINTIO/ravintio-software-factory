# Design - 0000007-fixer-pull-request

## Feature
- Problem: triage promotes defects to Ready, but nothing turns a Ready finding into a tested change that a human can review.
- Adoption mode: standard-iterative (signal: `plan/_archive/0000006-model-gateway-2026-12-21/` exists)
- Feature ID: 0000007-fixer-pull-request
- Version: 0.7.0 (minor bump from 0.6.0)
- Discovery: see `plan/current/discovery.md`

## Product Layer
- User stories:
  - US-021: As a security owner, I rely on a pure change policy, so that a proposal touches only allowed paths within size limits
  - US-022: As a reviewer, I get evidence, diagnosis, tests, risk, and uncertainty in each pull request, so that I can judge it quickly
  - US-023: As a workflow owner, I run the fixer on one Ready finding, so that it ends at a pull request or a reasoned block
  - US-024: As an operator, I point the fixer at a non-production repository, so that it opens a real pull request from a temporary clone
- Acceptance criteria confirmed: 6 (see `plan/current/feature-brief.md`)
- Constraints: the fixer never merges, approves, releases, or deploys. Model output is a proposal that code checks and a test proves.
- Integrations: the `git` command line, a GitHub-compatible REST API, the model gateway, and the journey runner

## Architecture Layer
- Latency target: none for the model or the check run. Each has its own timeout from configuration
- Availability target: deferred to row 8, recorded in scope
- Scalability target: one finding per `fixFinding` run, under one work lease
- Security:
  - Only the `fixer` role moves a finding from Ready, and only under its lease.
  - The workspace writes only the two proposed paths. The host adapter calls only the list and create pull request endpoints.
  - The check runs from an argument list with no shell, in a scrubbed environment, with a timeout.
  - Data class: internal.
- Data privacy: the model gateway redacts repository text and evidence before the call. `renderPullRequest` redacts each model text again before it reaches the host
- Observability: each transition event holds the actor, role, reason, and the pull request reference. Model calls keep their own records
- Cost boundary: one model call per run. A retry with an open pull request makes no model call

## Engineering Layer
- Stack: TypeScript 7 strict on Node.js 26 LTS, pnpm 12, Vitest 5, StrykerJS 10, the `git` command line, and the built-in `fetch`. No new library. Build target: local.
- Components:
  - `domain`: adds `FIX_PROPOSAL_PROMPT`, `checkChangeSet`, `countChangedLines`, `decideRegressionProof`, `fixBranchName`, and `renderPullRequest`.
  - `application`: adds the `FixWorkspaceFactory` and `PullRequestHost` ports, `Dependencies.workspaces` and `Dependencies.pullRequests`, and `fixFinding`.
  - `test-support`: adds `FakeFixWorkspaceFactory` and `FakePullRequestHost`.
  - `repository` (new): `GitFixWorkspaceFactory` and `GitHubPullRequestHost`.
- Data ownership: `application` owns finding state and events (ADR-0004). The pull request reference lives in the `PrOpen` event as `pr:{url}`. The host owns branches and pull requests.
- Deployment: none
- API versioning: the host adapter sends `X-GitHub-Api-Version: 2022-11-28`
- Dependency order: domain, application, test-support, repository.

### Fix proposal prompt

- `FIX_PROPOSAL_PROMPT`: id `fix-proposal`, version `1`, roles `fixer` only.
- Output fields, all required:
  - `diagnosis`, at most 2,000 characters.
  - `sourcePath` and `testPath`, at most 200 characters each.
  - `sourceContent` and `testContent`, the whole new file text, at most 20,000 characters each.
  - `risk` and `uncertainty`, at most 1,000 characters each.
  - `confidence`, a number from 0 to 1, with a cap of 0.9.
  - `refused`, a boolean.
- Limits: `maxInputChars` 60,000, `maxOutputTokens` 16,000, `timeoutMs` 120,000.

### Change policy

`checkChangeSet(change, original)` returns every problem with its code:

1. `bad-path` for a path that is empty, absolute, holds a backslash, a NUL, or a `..` or `.` segment.
2. `blocked-path` for a path under `.git/` or `.github/`, a `.env` file, `package.json`, or a lock file.
3. `not-a-test-path` when `testPath` does not end in `.test.ts`, `.test.js`, `.spec.ts`, or `.spec.js`.
4. `test-as-source` when `sourcePath` has a test ending, and `same-path` when both paths match.
5. `source-missing` when the source file does not exist in the workspace.
6. `no-source-change` when the new source text equals the original.
7. `too-many-changed-lines` when `countChangedLines` of both files sums above 300.

### Regression proof

`decideRegressionProof(before, after)` takes two check results, each with an exit code and a timeout flag:

1. Either run timed out: `not-proven` with `check-timed-out`.
2. `before` exits 0: `not-proven` with `test-passes-without-fix`.
3. `after` exits other than 0: `not-proven` with `test-fails-with-fix`.
4. Otherwise `proven`.

### Branch and pull request

- `fixBranchName(findingId)` gives `fix/` and the id, with each character outside `A-Za-z0-9._-` replaced by `-`.
- `renderPullRequest(input)` gives a title of at most 120 characters and a body with these sections in order: Finding, Evidence, Diagnosis, Change, Tests, Risk, Uncertainty, Review.
- The body redacts each model text, puts a zero-width space after each `@`, and keeps at most 60,000 characters.
- The Review section says that a human must review and merge the pull request.

### Fix flow

1. A blank finding, actor, or correlation id gives `invalid-command`.
2. Acquire the work lease for the actor. A held lease gives `lease-held`.
3. A Ready finding moves to InProgress. An InProgress finding under this lease continues. Any other state gives `not-ready`.
4. Ask the host for an open pull request on `fixBranchName`. If one exists, move to PrOpen with it and stop.
5. Re-run the journey of the finding's signal. No signal with the same dedup basis gives Blocked with `not-reproduced`.
6. Prepare a workspace. Read the context paths of the command, then call `callModel` with `FIX_PROPOSAL_PROMPT`. Any outcome but `accepted` gives Blocked with `model-{outcome}`.
7. Run the change policy. A problem gives Blocked with `policy-{code}` for the first problem.
8. Write the test, run the check, write the source, and run the check again. A failed proof gives Blocked with `proof-{reason}`.
9. Commit both paths, push the branch, and open the pull request. Move to PrOpen with `pr:{url}`.
10. Dispose of the workspace and release the lease on every path.
11. A workspace or host error returns `error` with its stage. The finding stays in InProgress for a retry.

### Ports

- `FixWorkspaceFactory.prepare(spec)` clones `spec.remoteUrl` at `spec.baseBranch` into a new folder. `spec.checkCommand` is an argument list and `spec.checkTimeoutMs` its limit.
- `FixWorkspace`: `read(path)`, `write(path, text)`, `runCheck()`, `commitAndPush(branch, message)`, and `dispose()`.
- `PullRequestHost`: `findOpen(branch)` and `open({ branch, base, title, body })`. Each returns `{ number, url }`.

## Component Paths
- src/domain/
- src/application/
- src/test-support/
- src/adapters/
- src/repository/
- package.json
- pnpm-lock.yaml
- product.yml
- README.md
- docs/
- plan/

## Scope
- In:
  - The fix prompt, the change policy, the proof rule, the branch name, and the pull request body.
  - `fixFinding`, both ports, and both fakes.
  - `GitFixWorkspaceFactory` and `GitHubPullRequestHost`, with local tests.
- Out: merge, approval, release, deployment, a human decision step, and live host calls in tests.
- Deferred:
  - Network isolation for the check run, row 9.
  - A pull request rate limit, row 9.
  - Traces and metrics for fix runs, row 8.

## Assumptions
- A local bare repository and a local REST server test the adapters fairly - impact if wrong: a live host refuses a field the fake accepts.

## Risks
- Model-written test code runs on the worker. Likelihood medium, impact high. Mitigation: a scrubbed environment, a timeout, a temporary folder, and no credential in the check environment. Network isolation waits for row 9.
- A retry opens a second pull request. Likelihood low, impact medium. Mitigation: one branch per finding, and the host check before any new work.

## Dependencies
- Upstream: rows 1 to 6
- Downstream: row 8 adds operator controls over open pull requests
- Approved dependencies: no new library. Earlier approvals stay.

## Active Skills
None

## Skill Map
| Requirement | Best-fit Skill | Rationale |
|-------------|----------------|-----------|
| REQ-022 - fix-policy | ravintio-implement | Pure rules suit the TDD loop |
| REQ-023 - pull-request-body | ravintio-implement | A pure renderer suits the TDD loop |
| REQ-024 - fix-run | ravintio-implement | Ports and fakes suit the TDD loop |
| REQ-025 - repository-adapters | ravintio-implement | Adapters against a local repository and server suit the TDD loop |

## Repo Instructions
None

## Confirmation

Agent confirmed against plan/north-star.md: yes // Date and Time confirmed: 21 Dec 2026 @ 11:59 AM UTC
