---
title: "Story Map - 0000005-triage-and-deduplication"
summary: "The backbone of activities and steps, with the requirement that covers each step."
---
# Story Map - 0000005-triage-and-deduplication

## Backbone

| Activity | Step | Story | Requirement |
|----------|------|-------|-------------|
| Find signals | Turn outcomes, errors, and failed requests into signals | US-013 | REQ-014 |
| Find signals | Skip Chromium resource-load echoes and cap the count | US-013 | REQ-014 |
| Key signals | Normalise the route and the message | US-013 | REQ-014 |
| Key signals | Build the versioned key basis | US-013 | REQ-014 |
| Classify | Set severity, confidence, impact, reproducibility, and owner | US-014 | REQ-015 |
| Decide | Promote, defer, or reject with a reason and the policy version | US-014 | REQ-015 |
| Record candidates | Create one Candidate per signal in discovery | US-015 | REQ-016 |
| Record candidates | Store each signal with its observation reference | US-015 | REQ-016 |
| Triage | Claim a Candidate and register its key | US-016 | REQ-017 |
| Triage | Merge a repeat as Duplicate and decide the primary again | US-016 | REQ-017 |
| Triage | Record every decision | US-016 | REQ-017 |
| Triage | Show deferred findings in a queue | none | gap: out of scope |

## Gaps

- Show deferred findings in a queue: deferred findings stay in Triaging with a decision record. Row 8 adds the operations views.
