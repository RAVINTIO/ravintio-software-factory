# Build report - 0000011-fix-check-sandbox

**Run speed:** standard

## Phases

| Phase | Agents | Model tier | Wall clock (min) | Wall clock (s) | Parallel batches |
|-------|--------|------------|------------------|----------------|------------------|
| P0 Discovery | 0 | primary | 4 | 284 | 0 |
| P1 Plan | 0 | primary | 2 | 157 | 0 |
| P2 Implement | 0 | primary | 11 | 715 | 2 |
| P3 Validate and Accept | 2 | primary | 16 | 1014 | 1 |
| P4 Ship | 0 | primary | 0 | 22 | 0 |

- The P4 time is provisional. `post-squash.mjs` closes it at the PR's close time.

# Build Report - 0000011-fix-check-sandbox

## Parallelism

- P2 ran its units in the main context. U1 and U3 shared batch 1 with no shared file, then U2 and U4 ran in order.
- P3 ran the clean clone in the background while the agent ran the verification scripts and wrote the reports.
- The P3 docs edit pass ran as a subagent. The agent stopped the first one when the security fixes changed the docs, then started a second one.

## Self-corrections

Self-corrections: 17.

- A sandbox that could not start read as a failed check. Avoidable: map each failure path to a finding state in the design.
- The check could plant a `.git` hook. Not avoidable at low cost: the security review found it.
- The check could rewrite a fixed file. Not avoidable at low cost: the security review found it.
- The restore rejected a file at the clone root. Avoidable: test a top-level path as well as a nested one.
- The check reached the local PostgreSQL socket. Avoidable: list the paths that a network namespace leaves open in the design.
- The docs hook refused the runbook with no manifest for the file. Avoidable: read the manifest README first.
- docs-check refused `type: runbook`. Avoidable: read the allowed types first.
- oxlint refused a number in a template string. Avoidable: run lint before the test.
- The runbook held a passive line and the change word "new". Avoidable: run prose-check and docs-check on each draft.
- An overview edit broke the word limit twice. Avoidable: count words before the edit.
- docs-check refused a rewritten ADR-0013. Avoidable: add a Revision section from the start.
- The P2 block recorded 1 agent for a phase with none. Avoidable: pass the real count to the phase script.
- A build-log line and a design line ran past the sentence limit. Avoidable: count words before the call.
- A mode change on the scratchpad folder did not hold. Not avoidable at low cost: the host resets it.
- Stale clean-clone runs survived a stop, and a third never started. Avoidable: stop a run by its process id, in its own command.

## Improvements by phase

- P0: add a threat list for each sandbox boundary, covering `.git`, Unix sockets, and written files.
- P2: run a hostile check against each boundary before P3.
- P3: start the clean clone only after the security review lands its fixes.

## Stops and rework

Stops: none.

- Rework REQ-044 (U2): a sandbox that could not start read as a failed check.
- Rework REQ-044 (U1): the check could plant `.git` hooks.
- Rework REQ-045 (U2): the check could rewrite a file after the policy check.
- Rework REQ-045 (U2): the restore rejected a file at the clone root.
- Rework REQ-044 (U1): the check reached the local PostgreSQL socket.

## Inherited failures

Inherited failures: none.

## Workflow governance

| Metric | Value | Threshold | Result |
|--------|-------|-----------|--------|
| Rework loops per requirement (highest) | 3 (REQ-044) | 2 | breach |
| `Blocked:` stops | 0 | 1 | ok |
| Mid-pipeline design changes | 0 | 1 | ok |
| Human corrections at gates | 0 | 2 | ok |
| Longest CI run (seconds) | not measured | 420 | ok |

Breaches: 1. The gate reports and does not block. Counts come from marker lines only.

## Dispatch by class and tier

| Class | Tier | Units | Rework |
|-------|------|-------|--------|
| code | primary | 6 | 5 |
| docs | primary | 1 | 0 |
