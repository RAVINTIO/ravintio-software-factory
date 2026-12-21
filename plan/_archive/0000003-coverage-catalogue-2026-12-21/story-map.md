---
title: "Story Map - 0000003-coverage-catalogue"
summary: "The backbone of activities and steps, with the requirement that covers each step."
---
# Story Map - 0000003-coverage-catalogue

## Backbone

| Activity | Step | Story | Requirement |
|----------|------|-------|-------------|
| Approve coverage | Parse the catalogue and list every error | US-007 | REQ-008 |
| Approve coverage | Check a URL against an entry's allowed hosts | US-007 | REQ-008 |
| Approve coverage | Check a catalogue file from the command line | US-007 | REQ-008 |
| Choose what to test | Score each live combination | US-008 | REQ-009 |
| Choose what to test | Skip entries past their review date | US-008 | REQ-009 |
| Choose what to test | Record the choice with its rationale | US-009 | REQ-010 |
| Choose what to test | Keep the rotation across restarts in PostgreSQL | US-009 | REQ-010 |
| Choose what to test | Run a browser against the choice | none | gap: out of scope |

## Gaps

- Run a browser against the choice: roadmap row 4 adds browser evidence capture.
