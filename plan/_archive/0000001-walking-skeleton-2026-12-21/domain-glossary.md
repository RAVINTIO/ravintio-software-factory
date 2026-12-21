---
title: "Domain Glossary - walking-skeleton"
summary: "Definitions of domain terms used within this feature."
status: "active"
version: "0.1.0"
---
# Domain Glossary - walking-skeleton

**Feature:** 0000001-walking-skeleton
**Version:** 0.1.0

## Terms

| Term | Definition | Aliases | Used In |
|------|-----------|---------|---------|
| Finding | A tracked defect claim with an id, a state, and a version | none | domain, application |
| FindingState | One of Candidate, Triaging, Duplicate, Rejected, Ready, InProgress, PrOpen, HumanDecision, Resolved, Blocked | state | domain |
| Role | The worker role that requests a transition: discovery, triage, fixer, or human | worker role | domain, application |
| Actor | The identity of the worker or person that requests a transition | actor id | domain, application |
| TransitionRequest | A request to move a finding to a target state, with actor, role, reason, and evidence | request | domain, application |
| TransitionEvent | The immutable record of one accepted transition | audit event | domain, application |
| Rejection | The named reason the domain refuses a request | denial | domain, application |
| ModelMetadata | The model id and prompt version recorded on an event when a model took part | model metadata | domain |
| PolicyDecision | The id of the rule that allowed the transition, such as `transition-table/v1` | policy version | domain |
| EvidenceRef | A string reference to stored evidence for a transition | evidence reference | domain |
| CorrelationId | An id that links every event of one workflow chain | trace id | domain, application |
| IdempotencyKey | A caller key that makes a repeated request return the first outcome | none | application |
| ExpectedVersion | The finding version the caller read before it asked for a transition | none | application |
| SecurityEvent | A record of a denied action sent to the security event sink | denied action | application |
