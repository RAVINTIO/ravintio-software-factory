---
title: "ADR 0030: Bind the human role to a read-only operator directory"
summary: "Human-only actions also need an actor id that a JSON operator directory lists. A human edits the file, and the system only reads it."
status: "accepted"
component: "application"
version: "0.10.0"
---
# ADR-0030 - Bind the human role to a read-only operator directory

**Feature:** 0000010-operator-identity-and-cost-limits
**Component:** application
**Decided by:** agent
**Date:** 2026-12-25T11:51:43Z

## Context

ADR-0024 and ADR-0028 let only the `human` role control workers, replay steps, and prune checkpoints. The role is a claim that the caller makes, so any caller can claim it. The feature 9 security report left this open as S-007. The north star forbids the system from changing permissions.

## Decision

- `Dependencies` gains an `OperatorDirectory` port with `isOperator(actorId)`.
- `controlWorker`, `replayCheckpoint`, and `pruneCheckpoints` keep the role check first. A `human` actor then needs an id that the directory lists.
- An unlisted id gets `denied` and the same security event kind as a role denial. Each such event now carries `reason: "role"` or `reason: "unregistered-operator"`.
- The directory is a JSON file, `{ "version": 1, "operators": [...] }`, that a human edits. `parseOperatorDirectory` in the domain checks it. `loadOperatorDirectory` in adapters reads it once and never writes it.
- An invalid file fails the load with every problem, so a worker never starts with a partial directory.
- The directory authenticates nothing. The operator CLI in row 14 supplies the id from the operator's session.

## Alternatives Considered

| Alternative | Pros | Cons | Why Rejected |
|-------------|------|------|-------------|
| A PostgreSQL table of operators | One store for all state | A component could write a permission | The north star forbids the system from changing permissions |
| Signed operator tokens | Proves the caller's identity | Needs key handling and an issuer, before the CLI exists | Row 14 owns the caller's session |
| An environment variable list | No file to parse | Hard to review, and it leaks into child processes | A file under review suits a permission list |
| Keep the role claim alone | No change | Any caller acts as a human | S-007 stays open |

## Consequences

**Positive:**
- A role claim alone no longer controls a worker. A reviewer reads one file to see who may act.

**Negative:**
- A change to the file needs a restart until row 14 adds a reload.
- A caller that knows a listed id can still claim it until row 14 binds the id to a session.
