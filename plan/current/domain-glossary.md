---
title: "Domain Glossary - coverage-catalogue"
summary: "Definitions of domain terms used within this feature."
status: "active"
version: "0.3.0"
---
# Domain Glossary - coverage-catalogue

**Feature:** 0000003-coverage-catalogue
**Version:** 0.3.0

> Terms from the earlier glossaries in `plan/_archive/` still apply.

## Terms

| Term | Definition | Aliases | Used In |
|------|-----------|---------|---------|
| Catalogue | The versioned list of approved coverage entries | coverage catalogue | domain, application |
| CoverageEntry | One approved journey with its hosts, auth, route, viewports, browsers, checks, and priority | coverage item | domain, application |
| AllowedHost | An exact hostname that discovery may visit for an entry | allowlist host | domain |
| AccountRef | The name of a secret that holds a test account, never the account itself | secret reference | domain |
| Combination | One entry with one viewport and one browser | none | domain, application, adapters |
| Selection | A recorded choice of one combination, with catalogue version and rationale | coverage selection | domain, application, adapters |
| Rationale | The score parts that explain a selection | none | domain, application |
| Staleness | Whole hours since a combination's latest selection, capped at 168 | none | domain |
| ReviewBy | The date after which an entry stops running until its owner reviews it | review date | domain |
