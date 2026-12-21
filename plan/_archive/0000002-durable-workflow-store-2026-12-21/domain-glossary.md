---
title: "Domain Glossary - durable-workflow-store"
summary: "Definitions of domain terms used within this feature."
status: "active"
version: "0.2.0"
---
# Domain Glossary - durable-workflow-store

**Feature:** 0000002-durable-workflow-store
**Version:** 0.2.0

> Terms from `plan/_archive/0000001-walking-skeleton-2026-12-21/domain-glossary.md` still apply.

## Terms

| Term | Definition | Aliases | Used In |
|------|-----------|---------|---------|
| Lease | A time-limited claim by one holder on one finding | work lease | domain, application, adapters |
| Holder | The worker identity that holds a lease | lease holder | domain, application |
| LeaseToken | A secret-free id that proves a lease belongs to its holder | token | domain, application, adapters |
| LeaseDecision | The outcome of `decideLease`: granted, held, or rejected | none | domain |
| Live | A lease whose expiry is later than now | active | domain |
| Migration | One SQL file that changes the schema, applied once | schema migration | adapters |
| ContractSuite | A shared test set that every implementation of a port must pass | port contract | test-support, adapters |
