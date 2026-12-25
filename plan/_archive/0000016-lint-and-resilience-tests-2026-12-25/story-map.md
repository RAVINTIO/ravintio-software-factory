---
title: "Story Map - 0000016-lint-and-resilience-tests"
summary: "The backbone of activities and steps, with the requirement that covers each step."
---
# Story Map - 0000016-lint-and-resilience-tests

## Backbone

| Activity | Step | Story | Requirement |
|----------|------|-------|-------------|
| Check a change | Run oxlint with type-aware rules in `pnpm check` | US-039 | REQ-040 |
| Check a change | Fail on a correctness or promise finding | US-039 | REQ-040 |
| Fix a finding | Keep the finding InProgress after a transient model failure | US-040 | REQ-041 |
| Fix a finding | Block the finding after any other model failure | US-040 | REQ-041 |
| Test the workers | Inject a fault into a named port method | US-041 | REQ-042 |
| Test the workers | Assert that each worker loses no work and makes no duplicate | US-041 | REQ-042 |
| Test the workers | Feed hostile input to each worker | US-042 | REQ-043 |
| Test the workers | Assert that roles, tools, and states stay fixed | US-042 | REQ-043 |
| Operate | Retry a model call inside one run | none | gap: out of scope |
| Operate | Alert on repeated transient failures | none | gap: out of scope |

## Gaps

- A retry inside one run: the gateway keeps `maxRetries: 0`, so the spend check sees each attempt. The next run retries. No roadmap row needs it.
- The alert on repeated transient failures: roadmap row 15 holds the alert rules.
