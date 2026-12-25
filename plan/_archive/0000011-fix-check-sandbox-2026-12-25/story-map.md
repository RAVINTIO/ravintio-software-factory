---
title: "Story Map - 0000011-fix-check-sandbox"
summary: "The backbone of activities and steps, with the requirement that covers each step."
---
# Story Map - 0000011-fix-check-sandbox

## Backbone

| Activity | Step | Story | Requirement |
|----------|------|-------|-------------|
| Fix a finding | Run the check with no network and in new namespaces | US-043 | REQ-044 |
| Fix a finding | Stop the check at its CPU, process, file, and open-file limits | US-043 | REQ-044 |
| Fix a finding | Drop a root worker's check to the `runAs` user | US-044 | REQ-045 |
| Fix a finding | Refuse the check for a root worker with no `runAs` | US-044 | REQ-045 |
| Set up a host | Probe whether the host can sandbox | US-043 | REQ-044 |
| Set up a host | Read the runbook for set-up and failures | US-046 | REQ-047 |
| Check a change | Run the sandbox tests in CI with `REQUIRE_SANDBOX=1` | US-045 | REQ-046 |
| Fix a finding | Install packages through an allowlisted registry | none | gap: out of scope |
| Operate | Probe the sandbox when the worker starts | none | gap: out of scope |

## Gaps

- A package install with allowlisted network access: the brief asks for restricted network, and none is the strictest form. The runbook names an offline store. No roadmap row needs it yet.
- The probe at worker start: roadmap row 14 builds the worker runtime.
