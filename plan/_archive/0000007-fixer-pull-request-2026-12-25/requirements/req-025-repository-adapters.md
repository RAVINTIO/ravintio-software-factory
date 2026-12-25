---
title: "Requirement: REQ-025 - repository-adapters"
summary: "GitFixWorkspaceFactory works in a temporary clone through the git command line. GitHubPullRequestHost lists and opens pull requests through two REST endpoints."
status: "active"
version: "0.7.0"
---
# Requirement: REQ-025 - repository-adapters

**Feature:** 0000007-fixer-pull-request
**Source:** US-024
**Priority:** must-have

## User Story

As an operator, I point the fixer at a non-production repository, so that it opens a real pull request from a temporary clone.

## Functional Requirements

A new component `src/repository` (package `@ravintio/repository`) depends on `@ravintio/application` and `@ravintio/domain` only. It has `component.yml`, `docs/`, `package.json`, and `vitest.config.ts`, with no mutation run, as for adapters.

```ts
export type GitFixWorkspaceOptions = { readonly workRoot?: string }; // parent of each temporary clone, default os.tmpdir()
export class GitFixWorkspaceFactory implements FixWorkspaceFactory {
  constructor(options?: GitFixWorkspaceOptions);
  prepare(spec: WorkspaceSpec): Promise<FixWorkspace>;
}

export type GitHubPullRequestHostOptions = {
  readonly owner: string;
  readonly repo: string;
  readonly token: string;    // from the caller; never read from a file in this repository
  readonly baseURL?: string; // default https://api.github.com; tests point it at a local server
};
export class GitHubPullRequestHost implements PullRequestHost {
  constructor(options: GitHubPullRequestHostOptions);
  findOpen(branch: string): Promise<PullRequestRef | undefined>;
  open(request: OpenPullRequest): Promise<PullRequestRef>;
}
```

- `GitFixWorkspaceFactory.prepare` makes a folder with `mkdtemp` and runs `git clone --depth 1 --branch {baseBranch} {remoteUrl} {folder}`. It sets `user.name` and `user.email` to `ravintio-fixer` in the clone.
- Every `git` call uses `execFile` with an argument list and no shell. A failed call throws an error that names the git subcommand and the exit code.
- `read` and `write` resolve the path inside the clone. A path that resolves outside it, or into `.git`, throws. `write` creates parent folders.
- `runCheck` spawns `checkCommand[0]` with the other items as arguments, in the clone, with no shell.
  - The environment holds only `PATH` from the worker, `HOME` set to the clone, and `CI` set to `1`.
  - After `checkTimeoutMs` it stops the process with `SIGKILL` and reports `timedOut: true` and `exitCode: null`.
  - It joins stdout and stderr and keeps the first 20,000 characters.
- `commitAndPush` runs `git checkout -B {branch}`, then `git add --` with each written path, `git commit -m`, and `git push --force origin {branch}`. It adds no other path.
- `dispose` removes the clone folder. A second call does nothing.
- `GitHubPullRequestHost` sends `Authorization: Bearer {token}`, `Accept: application/vnd.github+json`, and `X-GitHub-Api-Version: 2022-11-28`.
  - `findOpen` calls `GET /repos/{owner}/{repo}/pulls?state=open&head={owner}:{branch}` and returns the first item's `number` and `html_url`, or undefined for an empty list.
  - `open` calls `POST /repos/{owner}/{repo}/pulls` with `title`, `head`, `base`, `body`, and `maintainer_can_modify: false`.
  - A status outside 200 to 299 throws an error that names the method and the status, and never the body or a header.
  - It calls no other endpoint.

## Acceptance Criteria
- [ ] AC-1: the workspace works in a temporary clone
  - Given a local bare repository with a `main` branch
  - When `prepare` runs, then `write`, `runCheck`, and `commitAndPush` to `fix/f-1`
  - Then the bare repository holds `fix/f-1` with exactly the written paths changed, and `dispose` removes the folder
- [ ] AC-2: the check and the paths stay inside bounds
  - Given a check that prints the environment, a check that sleeps past its timeout, and a write to `../x`
  - When each runs
  - Then the first output holds no variable but `PATH`, `HOME`, and `CI`. The second gives `timedOut: true`, and the write throws
- [ ] AC-3: the host calls two endpoints only
  - Given a local HTTP server that answers the list with one pull request, then with none, then answers the create call
  - When `findOpen` runs twice and `open` runs once
  - Then the results are the first pull request, undefined, and the created one. The server saw only `GET` and `POST` on `/repos/{owner}/{repo}/pulls` with the token header

## Dependencies
- REQ-024 for the port types.
