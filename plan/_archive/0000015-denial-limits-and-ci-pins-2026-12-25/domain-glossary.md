---
title: "Domain Glossary - denial limits and CI pins"
summary: "Definitions of domain terms used within this feature."
status: "active"
version: "0.11.0"
---
# Domain Glossary - denial limits and CI pins

**Feature:** 0000015-denial-limits-and-ci-pins
**Version:** 0.11.0

> Terms from the earlier glossaries in `plan/_archive/` still apply.

## Terms

| Term | Definition | Aliases | Used In |
|------|-----------|---------|---------|
| Event subject | `actor:{actorId}` for most security events, or `entry:{entryId}` for a blocked request | subject | application, test-support, adapters |
| Event limit | The most security events one subject may store in the event window | denial limit | application |
| Event window | The 60 minutes before the clock time that the event limit covers | window | application, adapters |
| Suppressed event | A security event over the limit that lands nowhere and adds to a counter | none | application |
| Retention floor | The youngest age, 90 days, that a security event prune may remove | floor | application |
| Mutation campaign | The scheduled full StrykerJS run on `main` | campaign | quality-gates |
| Pinned archive | A release download that CI checks against a fixed SHA-256 before use | none | quality-gates |
