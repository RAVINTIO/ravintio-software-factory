---
title: "Story Map - 0000015-denial-limits-and-ci-pins"
summary: "The backbone of activities and steps, with the requirement that covers each step."
---
# Story Map - 0000015-denial-limits-and-ci-pins

## Backbone

| Activity | Step | Story | Requirement |
|----------|------|-------|-------------|
| Record a denial | Name the subject of the event | US-036 | REQ-037 |
| Record a denial | Count the subject's events in the last 60 minutes | US-036 | REQ-037 |
| Record a denial | Store the event below the limit, or count it as suppressed | US-036 | REQ-037 |
| Age out events | Check the age, the role, and the operator directory | US-037 | REQ-038 |
| Age out events | Remove events before the cutoff and report the count | US-037 | REQ-038 |
| Age out events | Store a denial of the prune as an event | US-037 | REQ-038 |
| Keep the gates sound | Check the gitleaks archive against a pinned SHA-256 | US-038 | REQ-039 |
| Keep the gates sound | Run the mutation campaign each week and on demand | US-038 | REQ-039 |
| Operate | Lock out an actor after repeated denials | none | gap: out of scope |
| Operate | Prune events on a schedule with no human | none | gap: out of scope |
| Operate | Alert on the suppressed event counter | none | gap: out of scope |

## Gaps

- A lockout: the brief asks for bounded storage, and a lockout would stop a buggy worker for good. No roadmap row needs it.
- A scheduled prune: the north star keeps destructive actions with a human. No roadmap row needs it.
- The alert on suppressed events: roadmap row 15 holds the alert rules.
