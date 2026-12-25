# Build report - 0000007-fixer-pull-request

**Run speed:** standard

## Phases

| Phase | Agents | Model tier | Wall clock (min) | Wall clock (s) | Parallel batches |
|-------|--------|------------|------------------|----------------|------------------|
| P0 Discovery | 0 | primary | 4 | 258 | 0 |
| P1 Plan | 0 | primary | 3 | 222 | 0 |
| P2 Implement | 0 | primary | 22 | 1353 | 0 |
| P3 Validate and Accept | 0 | primary | 11 | 681 | 0 |
| P4 Ship | 0 | primary | 0 | 18 | 0 |

- The P4 time is provisional. `post-squash.mjs` closes it at the PR's close time.

# Build Report - 0000007-fixer-pull-request

## Parallelism

- The four test-writers, REQ-022 to REQ-025, ran in one parallel batch.
- The REQ-024 and REQ-025 implementers ran in parallel with the REQ-022 and REQ-023 refactor.
- One implementer built REQ-022 and REQ-023 in turn, because both write the domain index.
- U5, the living docs unit, ran inline while the subagents ran. They wrote to separate files.
- P3 ran the clean clone, the execution verification, and the docs edit pass in the background while the agent wrote the security report.

## Self-corrections

Self-corrections: 5.

- A test-writer expected a wrong LCS count and built a fixture with equal paths. Avoidable: the requirement gave the rule, and a worked example would have caught it.
- A symbolic link in the clone let a write leave it. Avoidable: the requirement named path containment but not links.
- The repository package listed domain but imported none of it. Avoidable at scaffold time.
- Verification found a fake `ghp_` key in the pull request body. Not avoidable in P2: the gap sat in the redaction rules from feature 4.
- The first clean clone timed out on a quadratic email pattern. Not avoidable in P2: the pattern dates from feature 4, and only a 60,000-character test exposed it.

## Improvements by phase

- P1: state link handling whenever a requirement names path containment.
- P2: log each `RED:` marker when its test-writer returns, not in one command after the batch.
- P3: run a secret scanner such as gitleaks before the push, with an allowlist for test fixtures. GitHub push protection caught a fake test token only at the push.

## Stops and rework

- Stop: GitHub push protection refused the push. It flagged a made-up Slack-style token in the provider-key redaction test. The human chose to mark it as a false positive.
- Stop: `build-log-check.mjs` flagged three `RED:` markers with one time, 12:05:23 (REQ-022, REQ-023, and REQ-025). The agent logged them in one command after the test-writers returned. The human approved moving the REQ-023 marker to 12:04, the minute its test-writer returned. A `Correction:` line in the log records the change.
- Rework: REQ-022 (test-writer), REQ-023 (implementer) twice, and REQ-025 (implementer) twice. The build log holds one line for each.

## Inherited failures

Inherited failures: none.

## Workflow governance

| Metric | Value | Threshold | Result |
|--------|-------|-----------|--------|
| Rework loops per requirement (highest) | 2 (REQ-023) | 2 | ok |
| `Blocked:` stops | 0 | 1 | ok |
| Mid-pipeline design changes | 0 | 1 | ok |
| Human corrections at gates | 0 | 2 | ok |
| Longest CI run (seconds) | not measured | 420 | ok |

Breaches: 0. The gate reports and does not block. Counts come from marker lines only.

## Dispatch by class and tier

| Class | Tier | Units | Rework |
|-------|------|-------|--------|
| docs | inline | 1 | 0 |
| unclassified | unclassified | 11 | 5 |
