---
title: "Feature Brief - fixer-pull-request"
summary: "A fixer leases one Ready finding, reproduces it, proves a model-proposed fix with a regression test, and opens one linked pull request in a non-production repository."
status: "approved"
version: "0.7.0"
---
# Feature Brief - fixer-pull-request

**Feature ID:** 0000007-fixer-pull-request

## Business Goal

Triage now promotes repeated defects to Ready. This row turns one Ready finding into a small pull request that a human reviews. The fixer reproduces the defect first. It asks the model gateway for a proposal of one source change and one regression test. Code then checks the proposal against a change policy. The new test must fail before the change and pass after it. The fixer opens one pull request linked to the finding, and never merges or approves it.

## Features

| Feature | User Stories | Priority | Wave |
|---------|-------------|----------|------|
| Fix policy | As a security owner, I rely on a pure change policy, so that a proposal touches only allowed paths within size limits | must-have | 1 |
| Pull request body | As a reviewer, I get evidence, diagnosis, tests, risk, and uncertainty in each pull request, so that I can judge it quickly | must-have | 1 |
| Fix run | As a workflow owner, I run the fixer on one Ready finding, so that it ends at an open pull request or a blocked finding with a reason | must-have | 1 |
| Repository adapters | As an operator, I point the fixer at a non-production repository and host, so that it works in a temporary clone and opens a real pull request | must-have | 1 |

## Target Architecture

### Components

| Component | Type | New or Existing | Responsibility |
|-----------|------|-----------------|---------------|
| domain | component-pack | existing | Adds the fix prompt, the change policy, the regression proof rule, the branch name, and the pull request body |
| application | component-pack | existing | Adds the `FixWorkspace` and `PullRequestHost` ports, and the `fixFinding` use case |
| test-support | component-pack | existing | Adds a fake workspace and a fake pull request host |
| repository | component-pack | new | Holds `GitFixWorkspace` and `GitHubPullRequestHost` |

### Data Ownership

| Data Store | Owner Component | Shared With |
|------------|----------------|-------------|
| finding state and events, with the pull request reference | application | adapters stores them through the ports |
| branches and pull requests | the non-production repository host | repository writes through the host API |

## Stack

| Concern | Decision |
|---------|----------|
| Language | TypeScript 7 |
| Runtime | Node.js 26 LTS |
| Repository | the `git` command line through `node:child_process`, with no shell |
| Host API | GitHub REST through the built-in `fetch`, with no new library |
| Testing | Vitest 5, StrykerJS 10 |
| Build target | local |

## Scope Boundaries

### In Scope
- A fix prompt definition with a refusal field and a confidence cap.
- A change policy: one source file and one test file, path rules, and size limits.
- A regression proof rule, a branch name rule, and a pull request body with required sections.
- `fixFinding`: lease, reproduce, propose, check, prove, push, open, and transition.
- `GitFixWorkspace` and `GitHubPullRequestHost`, tested with a local bare repository and a local HTTP server.

### Out of Scope
- Merge, approval, release, and deployment. The north star forbids them.
- A human decision after the pull request. Row 8 adds the operator controls.
- Live GitHub calls in tests. No credential exists here.

### Deferred
- Network isolation for the check run in a container: row 9.
- A pull request rate limit per day: row 9.
- Traces and metrics for fix runs: row 8.

## Non-Functional Requirements

| NFR | Target | Measurement |
|-----|--------|-------------|
| Mutation score, domain | 90 or more | StrykerJS break threshold |
| Mutation score, application | 80 or more | StrykerJS break threshold |
| Check run | ends at the configured timeout, with output cut at 20,000 characters | Adapter test |
| Pull requests per finding | at most 1, after any retry | Use case test |

## Scenario Paths

**Happy path:**

> A Ready finding reproduces in a fresh journey run. The model proposes one change and one test. The test fails alone and passes with the change. The fixer pushes `fix/{findingId}` and opens one pull request. The finding moves to PrOpen with the pull request reference.

**First-run path:**

> The repository has no branch for the finding. The fixer creates it from the base branch.

**Error / sad path:**

> Reproduction fails, the model refuses, the proposal breaks the policy, or the proof fails. The finding moves to Blocked with a named reason, and no pull request opens.

**Cross-session continuity:**

> A retry after a crash finds the open pull request for the branch. It records that pull request and opens no second one.

## Acceptance Criteria

- [ ] The change policy refuses a path outside the repository, a blocked path, and a second source file. It also refuses a change over the size limits. Each refusal has a reason.
- [ ] The proof rule accepts only a test that fails without the change and passes with it.
- [ ] The pull request body holds the finding link, evidence, diagnosis, tests and their results, risk, and uncertainty.
- [ ] `fixFinding` moves a reproduced finding to PrOpen with one pull request, and moves every failure to Blocked with a reason.
- [ ] A retry of `fixFinding` opens no second pull request for one finding.
- [ ] `GitFixWorkspace` and `GitHubPullRequestHost` work against a local bare repository and a local HTTP server.
