---
title: "Requirement: REQ-022 - fix-policy"
summary: "The fix prompt, the change policy, the changed-line count, the regression proof rule, and the fix branch name, all as pure domain code."
status: "active"
version: "0.7.0"
---
# Requirement: REQ-022 - fix-policy

**Feature:** 0000007-fixer-pull-request
**Source:** US-021
**Priority:** must-have

## User Story

As a security owner, I rely on a pure change policy, so that a proposal touches only allowed paths within size limits.

## Functional Requirements

`src/domain/src/fix-policy.ts` exports these through the domain index. Every function is pure, never throws, and never mutates its input.

```ts
export const FIX_PROPOSAL_PROMPT: PromptDefinition; // frozen, see the design "Fix proposal prompt"

export type ChangeSet = {
  readonly sourcePath: string;
  readonly sourceContent: string;
  readonly testPath: string;
  readonly testContent: string;
};

export type ChangeOriginals = {
  readonly source: string | undefined; // undefined when the file does not exist
  readonly test: string | undefined;   // undefined for a new test file
};

export const CHANGE_PROBLEM_CODES = Object.freeze([
  "bad-path", "blocked-path", "not-a-test-path", "test-as-source", "same-path",
  "source-missing", "no-source-change", "too-many-changed-lines",
] as const);
export type ChangeProblemCode = (typeof CHANGE_PROBLEM_CODES)[number];
export type ChangeProblem = { readonly code: ChangeProblemCode; readonly path: "sourcePath" | "testPath" | "change" };

export const MAX_CHANGED_LINES = 300;
export function checkChangeSet(change: ChangeSet, originals: ChangeOriginals): readonly ChangeProblem[];
export function countChangedLines(before: string, after: string): number;

export type CheckRun = { readonly exitCode: number | null; readonly timedOut: boolean };
export type RegressionProof =
  | { readonly kind: "proven" }
  | { readonly kind: "not-proven"; readonly reason: "check-timed-out" | "test-passes-without-fix" | "test-fails-with-fix" };
export function decideRegressionProof(before: CheckRun, after: CheckRun): RegressionProof;

export function fixBranchName(findingId: string): string;
```

- `FIX_PROPOSAL_PROMPT` matches the design: id `fix-proposal`, version `1`, and roles `["fixer"]`. It holds the nine required fields with their limits, refusal field `refused`, a confidence cap of 0.9, and limits 60,000, 16,000, and 120,000.
- `checkPromptDefinition` finds no problem in it. The instructions ask for one JSON object, a change to one existing source file, and one test that fails before the change.
- The instructions also ask the model to set `refused` when the fix needs a product decision.
- `checkChangeSet` checks in this order and returns every problem found, frozen:
  1. Each path, `sourcePath` then `testPath`: `bad-path` if empty, starting with `/`, holding `\` or NUL, or with an empty, `.`, or `..` segment. A bad path skips the other checks for that path.
  2. `blocked-path` if the first segment is `.git` or `.github`, or the last segment is `package.json`, `pnpm-lock.yaml`, `package-lock.json`, `yarn.lock`, or starts with `.env`.
  3. `not-a-test-path` for a `testPath` that does not end in `.test.ts`, `.test.js`, `.spec.ts`, or `.spec.js`. `test-as-source` for a `sourcePath` that does.
  4. `same-path` at `change` when both paths are equal.
  5. `source-missing` at `sourcePath` when `originals.source` holds no text. Otherwise `no-source-change` when the new text equals the original.
  6. `too-many-changed-lines` at `change` when `countChangedLines(originals.source ?? "", sourceContent) + countChangedLines(originals.test ?? "", testContent)` is above `MAX_CHANGED_LINES`.
- `countChangedLines` splits on `\n` and returns lines added plus lines removed by a longest-common-subsequence diff. Empty text has zero lines. Equal texts give 0.
- `decideRegressionProof` follows the design order: a timeout on either run first, then `before.exitCode === 0`, then `after.exitCode !== 0`.
- `fixBranchName` returns `fix/` and the id, with each character outside `A-Za-z0-9._-` replaced by `-`.

## Acceptance Criteria
- [ ] AC-1: the policy refuses each bad change
  - Given `sourcePath` `../etc/passwd`, then `.github/workflows/ci.yml`, then `src/a.test.ts` as source, then a missing source file
  - When `checkChangeSet` runs
  - Then the problems are `bad-path`, `blocked-path`, `test-as-source`, and `source-missing`, each at `sourcePath`
- [ ] AC-2: size and proof rules hold
  - Given `sourcePath` values `../etc/passwd`, `.github/workflows/ci.yml`, `src/a.test.ts`, and a missing source file
  - When `checkChangeSet` and `decideRegressionProof` run
  - Then the change gives `too-many-changed-lines`. The runs give `proven`, `test-passes-without-fix`, `test-fails-with-fix`, and `check-timed-out`
- [ ] AC-3: the prompt and branch are safe
  - Given `FIX_PROPOSAL_PROMPT` and the id `finding 7/x`
  - When `checkPromptDefinition` and `fixBranchName` run
  - Then the prompt has no problem and only the `fixer` role. The branch is `fix/finding-7-x`

## Dependencies
- REQ-018 and REQ-019 for `PromptDefinition` and `checkPromptDefinition`.
