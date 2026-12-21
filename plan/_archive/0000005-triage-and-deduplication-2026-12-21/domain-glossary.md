---
title: "Domain Glossary - triage-and-deduplication"
summary: "Definitions of domain terms used within this feature."
status: "active"
version: "0.5.0"
---
# Domain Glossary - triage-and-deduplication

**Feature:** 0000005-triage-and-deduplication
**Version:** 0.5.0

> Terms from the earlier glossaries in `plan/_archive/` still apply.

## Terms

| Term | Definition | Aliases | Used In |
|------|-----------|---------|---------|
| Signal | One possible defect in an observation, such as a page error or a failed request | defect signal | domain, application |
| Normalised signal | A signal with its route and message stripped of run-specific values | none | domain |
| Key basis | The versioned text that the deduplication key hashes | none | domain, application |
| Dedup key | SHA-256 hex of the key basis | deduplication key | application, adapters |
| Primary finding | The first finding registered under a key | primary | application |
| Sighting | One distinct observation under a key | none | domain, application, adapters |
| Triage decision | A record of one promote, defer, merge, or reject, with its reason and policy version | decision | application, adapters |
| Policy version | The name of the rule set that made a decision, `triage-policy/v1` here | none | domain, application |
