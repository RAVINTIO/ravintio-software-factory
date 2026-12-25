---
title: "Domain Glossary - hardening"
summary: "Definitions of domain terms used within this feature."
status: "active"
version: "0.9.0"
---
# Domain Glossary - hardening

**Feature:** 0000009-hardening-and-runbooks
**Version:** 0.9.0

> Terms from the earlier glossaries in `plan/_archive/` still apply.

## Terms

| Term | Definition | Aliases | Used In |
|------|-----------|---------|---------|
| Credential | A JWT, a bearer value, a provider key, URL user info, or a secret query value | secret | domain, application |
| Secret scan | A gitleaks run over the repository history | gitleaks scan | quality-gates, CI |
| Retention cutoff | The time before which finished and failed checkpoints may go | cutoff, `before` | application, adapters |
| Kept chain | The checkpoints that a kept checkpoint names through `replayOf`, which pruning keeps | none | application, adapters |
| Security event store | The durable store of denied actions and blocked requests | none | application, adapters |
