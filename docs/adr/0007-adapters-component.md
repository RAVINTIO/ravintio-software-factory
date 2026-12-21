---
title: "ADR 0007: An adapters component holds infrastructure code"
summary: "PostgreSQL adapters live in src/adapters, own no data, and rely on contract suites in place of a mutation gate."
status: "proposed"
component: "adapters"
version: "0.2.0"
---
# ADR-0007 - An adapters component holds infrastructure code

**Feature:** 0000002-durable-workflow-store
**Component:** adapters
**Decided by:** agent
**Date:** 2026-12-21T08:55:50Z

## Context

Brief section 8 names `packages/adapters` for persistence and external APIs. ADR-0004 makes `application` the owner of finding data. The north star makes mutation testing mandatory for workflow, policy, and deduplication logic.

## Decision

- Add `src/adapters` as `@ravintio/adapters`. It implements application ports and owns no data.
- Put lease policy in `domain`, so the mutation gate covers it.
- Test the adapters with the shared contract suites against a real database. The adapters have no StrykerJS run, because they hold no workflow, policy, or deduplication rule.

## Alternatives Considered

| Alternative | Pros | Cons | Why Rejected |
|-------------|------|------|-------------|
| Adapters inside application | One package | Application then imports pg | Keeps use cases free of infrastructure |
| Mutation-test the adapters | More checks | Each mutant needs a database round trip, so runs slow down | The rules live in domain, and contract suites cover the SQL |

## Consequences

**Positive:**
- Use cases stay testable with fakes, and one contract suite checks each store.

**Negative:**
- No mutation score backs the SQL mapping code.

**Risks:**
- A rule could slip into adapter code. P3 reviews the adapters for logic that belongs in domain.
