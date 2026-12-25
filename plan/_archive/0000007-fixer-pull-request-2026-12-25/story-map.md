---
title: "Story Map - 0000007-fixer-pull-request"
summary: "The backbone of activities and steps, with the requirement that covers each step."
---
# Story Map - 0000007-fixer-pull-request

## Backbone

| Activity | Step | Story | Requirement |
|----------|------|-------|-------------|
| Claim a finding | Take the work lease and move a Ready finding to InProgress | US-023 | REQ-024 |
| Reproduce | Re-run the journey and match the dedup basis | US-023 | REQ-024 |
| Propose a fix | Call the model gateway with the fix prompt and the context files | US-023 | REQ-024 |
| Check the proposal | Refuse bad and blocked paths, a test path as source, and an oversized change | US-021 | REQ-022 |
| Prove the fix | Run the check with the test alone, then with the change | US-021 | REQ-022 |
| Work in a clone | Clone the base branch into a temporary folder, write files, and run the check | US-024 | REQ-025 |
| Open the pull request | Name the branch from the finding and render the body | US-022 | REQ-023 |
| Open the pull request | Push the branch and open one pull request on the host | US-024 | REQ-025 |
| Record the result | Move to PrOpen with the pull request reference, or to Blocked with a reason | US-023 | REQ-024 |
| Recover | Find the open pull request on a retry and open no second one | US-023 | REQ-024 |
| Limit the rate | Cap pull requests per day | none | gap: out of scope |

## Gaps

- Cap pull requests per day: one finding has at most one pull request. Row 9 adds a daily cap.
