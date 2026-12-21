---
title: "Scope - fixer-pull-request"
summary: "Defines explicit boundaries of what is in scope and out of scope."
status: "active"
version: "0.7.0"
---
# Scope - fixer-pull-request

**Feature:** 0000007-fixer-pull-request
**Version:** 0.7.0

## In Scope
- `FIX_PROPOSAL_PROMPT`, `checkChangeSet`, `countChangedLines`, `decideRegressionProof`, and `fixBranchName` in `src/domain` (REQ-022).
- `renderPullRequest` in `src/domain` (REQ-023).
- The `FixWorkspaceFactory` and `PullRequestHost` ports, `fixFinding`, and both fakes (REQ-024).
- `GitFixWorkspaceFactory` and `GitHubPullRequestHost` in the new `src/repository` component (REQ-025).

## Out of Scope
- Merge, approval, release, and deployment.
- A human decision step after the pull request.
- Live host calls in tests.

## Deferred
- Network isolation for the check run: row 9. Until then the check runs with a scrubbed environment and a timeout.
- A daily pull request cap: row 9. Until then each finding has at most one pull request.
- Traces and metrics for fix runs: row 8. Until then transition events and model call records hold the trail.
