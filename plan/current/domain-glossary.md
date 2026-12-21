---
title: "Domain Glossary - fixer-pull-request"
summary: "Definitions of domain terms used within this feature."
status: "active"
version: "0.7.0"
---
# Domain Glossary - fixer-pull-request

**Feature:** 0000007-fixer-pull-request
**Version:** 0.7.0

> Terms from the earlier glossaries in `plan/_archive/` still apply.

## Terms

| Term | Definition | Aliases | Used In |
|------|-----------|---------|---------|
| Fix proposal | A model output that names one source change, one regression test, a diagnosis, a risk, and an uncertainty | proposal | domain, application |
| Change set | The source path and text and the test path and text of one proposal | change | domain |
| Change policy | The rules that a change set must meet before any file is written | policy | domain |
| Regression proof | A check that fails with the test alone and passes with the change | proof | domain, application |
| Fix branch | The branch `fix/{findingId}` that holds the change for one finding | branch | domain, repository |
| Fix workspace | A temporary clone of the non-production repository at its base branch | workspace | application, repository |
| Pull request host | The service that lists and opens pull requests for a repository | host | application, repository |
| Reproduction | A fresh journey run that raises a signal with the finding's dedup basis | repro | application |
