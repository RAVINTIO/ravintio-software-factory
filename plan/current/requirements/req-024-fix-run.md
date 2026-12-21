---
title: "Requirement: REQ-024 - fix-run"
summary: "fixFinding leases one Ready finding, reproduces it, checks and proves a model proposal, and ends at PrOpen with one pull request or at Blocked with a reason."
status: "active"
version: "0.7.0"
---
# Requirement: REQ-024 - fix-run

**Feature:** 0000007-fixer-pull-request
**Source:** US-023
**Priority:** must-have

## User Story

As a workflow owner, I run the fixer on one Ready finding, so that it ends at a pull request or a reasoned block.

## Functional Requirements

`src/application/src/ports.ts` adds these types. `Dependencies` gains `workspaces: FixWorkspaceFactory` and `pullRequests: PullRequestHost`.

```ts
export type WorkspaceSpec = {
  readonly remoteUrl: string;
  readonly baseBranch: string;
  readonly checkCommand: readonly string[]; // argument list, no shell
  readonly checkTimeoutMs: number;
};

export type CheckResult = CheckRun & { readonly output: string }; // output cut at 20,000 characters

export type FixWorkspace = {
  read(path: string): Promise<string | undefined>;  // undefined for a missing file
  write(path: string, text: string): Promise<void>;
  runCheck(): Promise<CheckResult>;
  commitAndPush(branch: string, message: string): Promise<void>; // commits only written paths, replaces the remote branch
  dispose(): Promise<void>;
};

export type FixWorkspaceFactory = { prepare(spec: WorkspaceSpec): Promise<FixWorkspace> };

export type PullRequestRef = { readonly number: number; readonly url: string };
export type OpenPullRequest = { readonly branch: string; readonly base: string; readonly title: string; readonly body: string };
export type PullRequestHost = {
  findOpen(branch: string): Promise<PullRequestRef | undefined>;
  open(request: OpenPullRequest): Promise<PullRequestRef>;
};
```

`src/application/src/fix-finding.ts` exports, through the application index:

```ts
export type FixFindingCommand = {
  readonly findingId: string;
  readonly actorId: string;
  readonly correlationId: string;
  readonly catalogue: Catalogue;
  readonly workspace: WorkspaceSpec;
  readonly contextPaths: readonly string[];  // repository files the model may read
  readonly model: ModelGatewayConfig;
  readonly leaseTtlSeconds: number;
  readonly journeyTimeoutMs: number;
};

export type FixStage = "workspace" | "host";
export type FixFindingOutcome =
  | { readonly kind: "pr-open"; readonly pullRequest: PullRequestRef; readonly reused: boolean }
  | { readonly kind: "blocked"; readonly reason: string }
  | { readonly kind: "lease-held"; readonly holder: string }
  | { readonly kind: "not-ready"; readonly state: FindingState }
  | { readonly kind: "not-found" }
  | { readonly kind: "error"; readonly stage: FixStage; readonly detail: string }
  | { readonly kind: "invalid-command"; readonly detail: string };

export async function fixFinding(deps: Dependencies, command: FixFindingCommand): Promise<FixFindingOutcome>;
```

- Flow, with role `fixer` on every transition:
  1. A blank finding id, actor id, or correlation id gives `invalid-command`. A missing finding gives `not-found`.
  2. `acquireLease` with the actor as holder. `held` gives `lease-held`.
  3. Ready moves to InProgress with idempotency key `fix:{findingId}:start`. InProgress continues. Any other state gives `not-ready`.
  4. `pullRequests.findOpen(fixBranchName(findingId))`. A result moves InProgress to PrOpen with evidence reference `pr:{url}` and gives `pr-open` with `reused: true`.
  5. Read the finding signal and its observation. Re-run the journey on the observation's entry, viewport, browser, and start URL. Store it with `recordObservation`, building the selection from the original observation.
  6. No new signal whose `dedupBasis` matches the stored signal's basis gives Blocked with `not-reproduced`.
  7. `workspaces.prepare(command.workspace)`. Read each context path. Call `callModel` with `FIX_PROPOSAL_PROMPT`, role `fixer`, and untrusted text that holds the signal and each context file under a `--- {path}` line.
  8. An outcome other than `accepted` gives Blocked with `model-{kind}`, such as `model-refused` or `model-rejected`.
  9. Read the original source and test. A `checkChangeSet` problem gives Blocked with `policy-{code}` of the first problem.
  10. Write the test, `runCheck`, write the source, and `runCheck` again. `not-proven` gives Blocked with `proof-{reason}`.
  11. `commitAndPush(branch, "Fix {findingId}")`, then `open` with base `command.workspace.baseBranch` and the `renderPullRequest` text. Move to PrOpen with `pr:{url}` and give `pr-open` with `reused: false`.
- Every Blocked move uses idempotency key `fix:{findingId}:blocked` and the reason above.
- Every PrOpen move uses idempotency key `fix:{findingId}:pr`.
- A missing signal, observation, or catalogue entry at step 5 gives Blocked with `not-reproduced`.
- A `finally` block disposes of the workspace and releases the lease on every path after step 2.
- A thrown error from the workspace or the host gives `error` with its stage. The finding stays in InProgress.
- `src/test-support` adds `FakeFixWorkspaceFactory` and `FakePullRequestHost`, and `fakeDependencies` gains both.
  - The fake workspace starts from a file map. It answers `runCheck` from a queue of results, then exit 0.
  - It records every write, check, push, and disposal.
  - The fake host keeps pull requests by branch and numbers them from 1.
  - `failNext(stage)` on either fake makes the next call throw.

## Acceptance Criteria
- [ ] AC-1: a reproduced finding gets one pull request
  - Given a Ready finding whose journey reproduces its signal, an accepted proposal, and check results of exit 1 then exit 0
  - When `fixFinding` runs
  - Then the outcome is `pr-open` and the finding is PrOpen with `pr:{url}`. The host holds one pull request on `fix/{findingId}`, and the lease is free
- [ ] AC-2: each failure blocks with a reason
  - Given in turn: no reproduction, a refused proposal, a proposal for `.github/x.yml`, and a test that passes without the fix
  - When `fixFinding` runs for each
  - Then the finding moves to Blocked with `not-reproduced`, `model-refused`, `policy-blocked-path`, and `proof-test-passes-without-fix`. No pull request opens
- [ ] AC-3: a retry opens no second pull request
  - Given a host that fails at `open` after a push, then a host with an open pull request on the branch
  - When `fixFinding` runs, then runs again
  - Then the first run gives `error` at stage `host` with the finding in InProgress. The second gives `pr-open` with `reused: true` and no new model call

## Dependencies
- REQ-022 and REQ-023. REQ-020 for `callModel`.
