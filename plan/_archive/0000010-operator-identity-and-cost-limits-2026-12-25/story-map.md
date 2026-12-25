---
title: "Story Map - 0000010-operator-identity-and-cost-limits"
summary: "The backbone of activities and steps, with the requirement that covers each step."
---
# Story Map - 0000010-operator-identity-and-cost-limits

## Backbone

| Activity | Step | Story | Requirement |
|----------|------|-------|-------------|
| List operators | Write operator ids in a versioned JSON file | US-034 | REQ-035 |
| List operators | Load the file and refuse a malformed one with each problem | US-034 | REQ-035 |
| List operators | Never write the file from any component | US-034 | REQ-035 |
| Act as a human | Pass the role check, then the directory check | US-033 | REQ-034 |
| Act as a human | Deny an unlisted id with a security event and a reason | US-033 | REQ-034 |
| Control spend | Set a spend limit over a time window | US-035 | REQ-036 |
| Control spend | Sum the stored estimates in the window | US-035 | REQ-036 |
| Control spend | Deny a call at the limit before the provider | US-035 | REQ-036 |
| Operate | Prove the operator's identity at a command line | none | gap: out of scope |
| Operate | Reload the directory without a restart | none | gap: out of scope |
| Operate | Limit spend for each role or prompt | none | gap: out of scope |

## Gaps

- Proof of identity and a directory reload: roadmap row 14 adds the operator CLI and the worker runtime.
- A limit for each role or prompt: no roadmap row needs it yet. One window covers all calls.
