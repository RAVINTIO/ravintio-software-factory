---
title: "Domain Glossary - model-gateway"
summary: "Definitions of domain terms used within this feature."
status: "active"
version: "0.6.0"
---
# Domain Glossary - model-gateway

**Feature:** 0000006-model-gateway
**Version:** 0.6.0

> Terms from the earlier glossaries in `plan/_archive/` still apply.

## Terms

| Term | Definition | Aliases | Used In |
|------|-----------|---------|---------|
| Prompt definition | The versioned contract of one model task: instructions, roles, output schema, refusal field, and limits | prompt | domain, application |
| Output schema | The JSON shape that a model output must meet | schema | domain |
| Untrusted text | Input from a page, a repository, or an issue. It goes to the model only in the user turn | none | domain, application |
| Proposal | Accepted model output. It informs a worker and moves no finding | none | application |
| Model call | One provider request with its outcome, tokens, cost, and latency | call record | application, adapters |
| Failure category | The named reason a provider call did not complete | none | application, model-gateway |
| Provider | A model service behind the `ModelProvider` port, such as Claude | none | application, model-gateway |
