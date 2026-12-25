---
title: "Domain Glossary - operator identity and cost limits"
summary: "Definitions of domain terms used within this feature."
status: "active"
version: "0.10.0"
---
# Domain Glossary - operator identity and cost limits

**Feature:** 0000010-operator-identity-and-cost-limits
**Version:** 0.10.0

> Terms from the earlier glossaries in `plan/_archive/` still apply.

## Terms

| Term | Definition | Aliases | Used In |
|------|-----------|---------|---------|
| Operator | A person whose actor id the operator directory lists | registered operator | application, adapters |
| Operator directory | A versioned JSON file of operator ids that a human edits and the system only reads | directory | domain, application, adapters |
| Human-only action | `controlWorker`, `replayCheckpoint`, or `pruneCheckpoints` | none | application |
| Denial reason | Why a human-only action got `denied`: `role` or `unregistered-operator` | reason | application |
| Spend limit | The most estimated cost in USD that model calls may reach within a window | budget | domain, application |
| Spend window | The hours before the clock time that the spend sum covers | window | domain, application, adapters |
| Spend denial | A model call that the spend limit stopped before the provider | none | application |
