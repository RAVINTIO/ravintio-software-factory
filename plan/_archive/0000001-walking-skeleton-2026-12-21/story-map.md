---
title: "Story Map - 0000001-walking-skeleton"
summary: "The backbone of activities and steps, with the requirement that covers each step."
---
# Story Map - 0000001-walking-skeleton

> Each row is one step under an activity. The Requirement cell names a requirement or a gap.

## Backbone

| Activity | Step | Story | Requirement |
|----------|------|-------|-------------|
| Build the repo | Install locked dependencies | US-001 | REQ-001 |
| Build the repo | Run type checks, tests, and mutation tests in one command | US-001 | REQ-001 |
| Build the repo | Run the same command in CI on each pull request | US-001 | REQ-001 |
| Move a finding | Record a new candidate | US-002 | REQ-002 |
| Move a finding | Check a requested transition against the table and the role | US-002 | REQ-002 |
| Move a finding | Build an immutable transition event | US-002 | REQ-002 |
| Apply a transition | Load the finding and check its version | US-003 | REQ-003 |
| Apply a transition | Replay a repeated idempotency key | US-003 | REQ-003 |
| Apply a transition | Report a role denial to the security sink | US-003 | REQ-003 |
| Apply a transition | Run the demo walk to PR open | US-003 | REQ-004 |
| Apply a transition | Store findings in PostgreSQL | none | gap: out of scope |

## Gaps

- Store findings in PostgreSQL: row 2 of the roadmap covers durable storage, so this row keeps an in-memory store.
- Run the demo walk: US-003 implies four criteria, so the demo splits into REQ-004 with the same source story.
