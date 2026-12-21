# Verification Report - 0000001-walking-skeleton

## What ran

- Node 26.15.1 and pnpm 12.30.1 from the nodejs.org and npm releases, in the container.
- A clean clone of `HEAD` through `clean-clone-test.mjs`, running `pnpm install --frozen-lockfile && pnpm check`.
- A scratch script that imports the three components and calls each use case with the criterion inputs.
- A scratch clone with the application `break` threshold raised to 99, running `pnpm mutate`.
- `pnpm demo` in the working tree.

No service started, so nothing needed a tear-down.

## Results

| Criterion | Method | Outcome | Evidence |
|-----------|--------|---------|----------|
| REQ-001 AC-1 check passes on a clean tree | CLI in a clean clone | verified | Install and check exit 0. 495 tests pass. Mutation scores: domain 100, application 94.17 |
| REQ-001 AC-2 mutation gate fails below threshold | CLI in a scratch clone with break 99 | verified | `pnpm mutate` exits 1. Stryker reports score 94.17 under breaking threshold 99 |
| REQ-001 AC-3 CI runs the check | not run here | not-verifiable | The `ci` workflow runs only on a pull request. P4 waits for its green run before the merge |
| REQ-002 AC-1 listed transitions pass | Script call | verified | fixer Ready to InProgress returns `accepted` |
| REQ-002 AC-2 other requests fail with a named reason | Script call | verified | Wrong role gives `role-not-authorised`. Ready to PrOpen gives `unknown-transition`. A blank reason gives `missing-reason` |
| REQ-002 AC-3 events are frozen | Script call | verified | Writing `event.reason` throws `TypeError` |
| REQ-003 AC-1 stale version | Script call | verified | Expected version 1 against stored 2 gives `version-conflict` 1 and 2 |
| REQ-003 AC-2 idempotent replay | Script call | verified | A repeated key returns `committed`. The store keeps 2 events before and after |
| REQ-003 AC-3 role denial reaches the sink | Script call | verified | triage Ready to InProgress gives `role-not-authorised`. The sink holds 1 event and the store keeps 3 |
| REQ-004 AC-1 demo prints the full walk | `pnpm demo` | verified | 5 JSON lines from Candidate to PrOpen, exit 0 |
| REQ-004 AC-2 demo fails on a broken step | Script call to `runDemoWalk` | verified | Exit code 1. The last line holds the `role-not-authorised` error |
