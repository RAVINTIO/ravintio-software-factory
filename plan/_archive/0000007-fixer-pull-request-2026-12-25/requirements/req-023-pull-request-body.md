---
title: "Requirement: REQ-023 - pull-request-body"
summary: "A pure renderer that builds the pull request title and body with every required section, redacted model text, and no mentions."
status: "active"
version: "0.7.0"
---
# Requirement: REQ-023 - pull-request-body

**Feature:** 0000007-fixer-pull-request
**Source:** US-022
**Priority:** must-have

## User Story

As a reviewer, I get evidence, diagnosis, tests, risk, and uncertainty in each pull request, so that I can judge it quickly.

## Functional Requirements

`src/domain/src/pull-request.ts` exports these through the domain index. The function is pure, never throws, and never mutates its input.

```ts
export type PullRequestInput = {
  readonly findingId: string;
  readonly entryId: string;
  readonly category: SignalCategory;
  readonly route: string;                       // the normalised route of the signal
  readonly observationIds: readonly string[];   // the original observation, then the reproduction
  readonly diagnosis: string;                   // model text
  readonly sourcePath: string;
  readonly testPath: string;
  readonly changedLines: number;
  readonly checkCommand: readonly string[];
  readonly before: CheckRun;
  readonly after: CheckRun;
  readonly risk: string;                        // model text
  readonly uncertainty: string;                 // model text
  readonly confidence: number;
};

export type PullRequestText = { readonly title: string; readonly body: string };

export const MAX_PULL_REQUEST_TITLE = 120;
export const MAX_PULL_REQUEST_BODY = 60_000;
export function renderPullRequest(input: PullRequestInput): PullRequestText;
```

- The title is `Fix {category} on {route} ({findingId})`, cut to `MAX_PULL_REQUEST_TITLE` characters.
- The body holds these `##` headings in order: `Finding`, `Evidence`, `Diagnosis`, `Change`, `Tests`, `Risk`, `Uncertainty`, and `Review`.
  - Finding: the finding id, the entry id, the category, and the route.
  - Evidence: one `observation:{id}` line for each observation id.
  - Change: the source path, the test path, and the changed-line count.
  - Tests: the check command joined by spaces. Then the exit code and timeout flag of each run, without the fix and with it.
  - Diagnosis, Risk, and Uncertainty: the model text. Confidence goes under Uncertainty, to 2 decimal places.
  - Review: "A human must review and merge this pull request. The fixer never merges or approves it."
- Each model text, which means diagnosis, risk, and uncertainty, passes through `redactText` first.
- In every model text, each `@` gets a zero-width space (`\u200B`) after it, so no mention fires.
- A body over `MAX_PULL_REQUEST_BODY` characters ends at that limit with the line `(cut at 60000 characters)`, and the result stays within the limit.

## Acceptance Criteria
- [ ] AC-1: every section is present
  - Given a full input
  - When `renderPullRequest` runs
  - Then the body holds all eight headings in order, each observation reference, the check command, and both exit codes
- [ ] AC-2: model text is safe
  - Given a diagnosis with `Bearer abc.def` and `@octocat`
  - When `renderPullRequest` runs
  - Then the body holds `Bearer [REDACTED]` and `@\u200Boctocat`, and neither original text
- [ ] AC-3: limits hold
  - Given a route of 200 characters and a diagnosis of 70,000 characters
  - When `renderPullRequest` runs
  - Then the title has 120 characters and the body has at most 60,000 characters

## Dependencies
- REQ-022 for `CheckRun`.
