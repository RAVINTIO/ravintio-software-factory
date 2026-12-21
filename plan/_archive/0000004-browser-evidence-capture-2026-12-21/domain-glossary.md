---
title: "Domain Glossary - browser-evidence-capture"
summary: "Definitions of domain terms used within this feature."
status: "active"
version: "0.4.0"
---
# Domain Glossary - browser-evidence-capture

**Feature:** 0000004-browser-evidence-capture
**Version:** 0.4.0

> Terms from the earlier glossaries in `plan/_archive/` still apply.

## Terms

| Term | Definition | Aliases | Used In |
|------|-----------|---------|---------|
| Journey | One browser visit to an entry's start route at one viewport | run | application, browser |
| RawJourney | What the runner saw, before redaction and bounds | raw evidence | application, browser |
| Observation | A stored, redacted, bounded record of one journey | none | application, adapters |
| Artefact | A binary file from a journey, such as a screenshot, stored by content hash | evidence file | application, adapters |
| Digest | The SHA-256 hex of an artefact's bytes | content hash | application, adapters |
| Redaction | Replacing a secret or email with a marker before storage | none | domain |
| EvidenceLimits | The caps on list sizes, text length, and screenshot bytes | evidence bounds | domain |
| BlockedRequest | A request that the host check stopped inside the browser | none | browser, application |
| Outcome | How a journey ended: completed, timeout, navigation-failed, page-crashed, or unsupported-browser | none | application, browser |
