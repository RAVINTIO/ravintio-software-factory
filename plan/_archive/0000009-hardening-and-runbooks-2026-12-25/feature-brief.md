---
title: "Feature Brief - hardening"
summary: "A gitleaks scan guards every local check and CI run, stored checkpoints refuse credentials and age out, and denied actions land in a durable store."
status: "approved"
version: "0.9.0"
---
# Feature Brief - hardening

**Feature ID:** 0000009-hardening-and-runbooks

## Business Goal

The north star asks for a system that enforces its security boundaries in code and infrastructure. Feature 7 showed that a secret check at the push comes too late. Feature 8 left two gaps: a credential in a step command reaches a checkpoint, and checkpoints grow without limit. Denied actions also reach only an in-memory sink. This release closes those gaps before the worker runtime arrives in row 12.

## Features

| Feature | User Stories | Priority | Wave |
|---------|-------------|----------|------|
| Secret scan | As a maintainer, I run a secret scan in every local check and CI run, so that no credential reaches a commit on GitHub | must-have | 1 |
| Step credential check | As an operator, I rely on the gate to refuse a step whose command holds a credential, so that no checkpoint stores one | must-have | 1 |
| Checkpoint retention | As an operator, I prune old finished and failed checkpoints, so that the table stays bounded and replay links stay whole | must-have | 1 |
| Durable security events | As a security reviewer, I read denied actions from PostgreSQL, so that the audit trail survives a restart | must-have | 1 |

## Target Architecture

### Components

| Component | Type | New or Existing | Responsibility |
|-----------|------|-----------------|---------------|
| domain | component-pack | existing | Adds `hasCredential`, a credential test that ignores emails |
| application | component-pack | existing | Adds the credential check to `runWorkerStep`, `pruneCheckpoints`, and a `SecurityEventStore` port |
| test-support | component-pack | existing | Adds pruning to the in-memory worker store, reads to the recording security sink, and contract suites |
| adapters | component-pack | existing | Adds pruning to `PostgresWorkerStore`, `PostgresSecurityEventStore`, and migration 0008 |
| quality-gates | component-pack | new | Holds the gitleaks configuration test |

### Data Ownership

| Data Store | Owner Component | Shared With |
|------------|----------------|-------------|
| worker checkpoints | application | adapters prunes them through the port |
| security events | application | adapters stores them through the port |

## Stack

| Concern | Decision |
|---------|----------|
| Language | TypeScript 7 |
| Runtime | Node.js 26 LTS |
| Secret scanner | gitleaks v8.30.1, default rules, installed with `go install` |
| Database | PostgreSQL through `pg`, with an additive migration |
| Testing | Vitest 5, StrykerJS 10 |
| Build target | local |

## Scope Boundaries

### In Scope
- `.gitleaks.toml` that extends the default rules, with no path allowlist.
- A `secrets` script that `pnpm check` runs first, and a CI step that installs gitleaks.
- `hasCredential` in the domain, and a gate check on the whole step command.
- `pruneCheckpoints` for the human role, with a store method in memory and in PostgreSQL.
- A `SecurityEventStore` port with `record` and `recent`, an in-memory store, and `PostgresSecurityEventStore`.

### Out of Scope
- Deletion of control events. They stay as the audit trail.
- Retention of observations and evidence. Brief 13 asks only to measure their volume.
- A scheduler for pruning. Row 12 adds the operator CLI that runs it.

### Deferred
- Operator identity, cost limits, resilience tests, and a mutation campaign: row 10.
- A sandbox for the fix check: row 11.
- The worker runtime and an operator CLI: row 12.
- Runbooks: row 13.

## Non-Functional Requirements

| NFR | Target | Measurement |
|-----|--------|-------------|
| Mutation score, domain | 90 or more | StrykerJS break threshold |
| Mutation score, application | 80 or more | StrykerJS break threshold |
| Secret scan | exit 1 on a planted key, and exit 0 on the repository | Quality-gates test with the real gitleaks binary |
| Stored credentials | no checkpoint and no security event holds a credential | Use case tests and a P3 scan of each table |

## Scenario Paths

**Happy path:**

> `pnpm check` runs the secret scan and passes. A worker step with no credential stores its checkpoint. A denied control lands in the security event table.

**First-run path:**

> A prune on an empty checkpoint table removes zero rows. The first security event needs no set-up beyond migration 0008.

**Error / sad path:**

> A planted key fails the scan with exit 1. A step whose command holds a token gets `invalid-command` and stores no checkpoint. A non-human prune gets `denied` and raises a security event.

**Cross-session continuity:**

> Security events and kept checkpoints survive a restart. Retention keeps a checkpoint that a kept replay names.

## Acceptance Criteria

- [ ] The secret scan fails on a planted key, passes on the repository, and runs in `pnpm check` and CI.
- [ ] `runWorkerStep` refuses a step whose command holds a credential, and stores no checkpoint for it.
- [ ] `pruneCheckpoints` removes old finished and failed checkpoints for a human, keeps replay links whole, and denies any other role.
- [ ] Each security event lands in PostgreSQL with no credential, and `recent` reads the newest first.
