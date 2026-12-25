---
title: "ADR 0028: Refuse a worker step that holds a credential, and prune old checkpoints outside replay chains"
summary: "The gate refuses a step whose command holds a credential, and never redacts it. A human prunes finished and failed checkpoints older than a cutoff, and the store keeps each replay chain whole."
status: "accepted"
component: "application"
version: "0.9.0"
---
# ADR-0028 - Refuse a worker step that holds a credential, and prune old checkpoints outside replay chains

**Feature:** 0000009-hardening-and-runbooks
**Component:** application
**Decided by:** agent
**Date:** 2026-12-25T11:19:11Z

## Context

ADR-0024 stores each step command as JSON and refuses only a repository URL with user info. The feature 8 security report found two gaps. A token in a catalogue route or a check command reaches a checkpoint (S-006). Checkpoints grow with each step (S-008).

## Decision

- `hasCredential` in the domain matches the credential kinds that `redactText` and `redactUrl` remove, apart from emails.
- `runWorkerStep` runs it on the whole step command and refuses a match with `invalid-command`, before any checkpoint.
- The gate never redacts a command, so a replay runs the stored step unchanged.
- `pruneCheckpoints` lets the human role remove `finished` and `failed` checkpoints older than 1 to 3650 days.
- The store keeps any checkpoint that a kept checkpoint names in `replay_of`, through the chain. It never removes a `started` checkpoint or a control event.

## Alternatives Considered

| Alternative | Pros | Cons | Why Rejected |
|-------------|------|------|-------------|
| Redact the stored command | The step still runs | A replay runs a different step | Replay must rerun what ran |
| Check only known URL fields | Fewer false matches | A new field escapes the check | The whole command is one check |
| Delete on a foreign key cascade | One rule in the schema | A replay loses its original, and the change alters a constraint | The kept chain needs no schema change |
| Prune control events too | A smaller database | The audit trail breaks | Brief 11 asks for immutable audit events |

## Consequences

**Positive:**
- No checkpoint stores a credential that the rules detect. A human can bound the table.

**Negative:**
- The gate refuses a route with a query name such as `promo_code`. The redaction rules strip that value from evidence too.
- A `started` checkpoint from a crash stays until a human reviews it.
