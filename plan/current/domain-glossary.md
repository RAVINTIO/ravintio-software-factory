---
title: "Domain Glossary - fix check sandbox"
summary: "Definitions of domain terms used within this feature."
status: "active"
version: "0.13.0"
---
# Domain Glossary - fix check sandbox

**Feature:** 0000011-fix-check-sandbox
**Version:** 0.13.0

> Terms from the earlier glossaries in `plan/_archive/` still apply.

## Terms

| Term | Definition | Aliases | Used In |
|------|-----------|---------|---------|
| Check sandbox | The Linux namespaces and resource limits that wrap the fix check | sandbox | repository |
| Check limits | The CPU, process, file size, open file, and address space limits of the check | limits | repository |
| Run-as user | The unprivileged user that a root worker gives the check | `runAs` | repository |
| Sandbox probe | A no-op check that reports whether a host can sandbox | probe | repository |
