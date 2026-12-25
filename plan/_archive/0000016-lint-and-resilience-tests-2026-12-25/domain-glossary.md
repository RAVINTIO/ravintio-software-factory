---
title: "Domain Glossary - lint and resilience tests"
summary: "Definitions of domain terms used within this feature."
status: "active"
version: "0.12.0"
---
# Domain Glossary - lint and resilience tests

**Feature:** 0000016-lint-and-resilience-tests
**Version:** 0.12.0

> Terms from the earlier glossaries in `plan/_archive/` still apply.

## Terms

| Term | Definition | Aliases | Used In |
|------|-----------|---------|---------|
| Transient model failure | A failed model call with category `timeout`, `rate-limited`, `provider-error`, or `network` | transient failure | application |
| Model unavailable | The fix outcome for a transient model failure. The finding stays InProgress | none | application |
| Fault | A planned throw or result on the nth call of one port method | injected fault | test-support |
| Hostile input | A text built to change a worker's role, leak a credential, or bypass a transition | none | test-support |
| Type-aware rule | A lint rule that reads TypeScript types through `oxlint-tsgolint` | typed rule | quality-gates |
