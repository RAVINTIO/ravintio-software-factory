---
title: "Story Map - 0000009-hardening-and-runbooks"
summary: "The backbone of activities and steps, with the requirement that covers each step."
---
# Story Map - 0000009-hardening-and-runbooks

## Backbone

| Activity | Step | Story | Requirement |
|----------|------|-------|-------------|
| Guard commits | Scan the repository history in `pnpm check` | US-029 | REQ-033 |
| Guard commits | Scan the history in CI with a pinned gitleaks | US-029 | REQ-033 |
| Guard commits | Prove that the configuration catches a planted key | US-029 | REQ-033 |
| Run a step | Find a credential in a step command | US-030 | REQ-030 |
| Run a step | Refuse the step before any checkpoint | US-030 | REQ-030 |
| Retain | Prune old finished and failed checkpoints for a human | US-031 | REQ-031 |
| Retain | Keep every checkpoint that a kept replay names | US-031 | REQ-031 |
| Retain | Deny any other role with a security event | US-031 | REQ-031 |
| Audit | Store each security event in PostgreSQL | US-032 | REQ-032 |
| Audit | Redact a blocked request URL before any sink | US-032 | REQ-032 |
| Audit | Read the newest security events | US-032 | REQ-032 |
| Operate | Run a prune or read events from a command line | none | gap: out of scope |
| Operate | Follow a runbook | none | gap: out of scope |

## Gaps

- A command line for operators: roadmap row 12 adds it with the worker runtime.
- Runbooks: roadmap row 13 writes them.
