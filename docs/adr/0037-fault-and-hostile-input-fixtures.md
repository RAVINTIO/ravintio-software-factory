---
title: "ADR 0037: Shared fault and hostile-input fixtures test each worker"
summary: "test-support exports faultyDependencies and HOSTILE_INPUTS, and one resilience suite and one security suite cover the discovery, triage, and fix workers."
status: "proposed"
component: "test-support"
version: "0.12.0"
---
# ADR-0037 - Shared fault and hostile-input fixtures test each worker

**Feature:** 0000016-lint-and-resilience-tests
**Component:** test-support
**Decided by:** agent
**Date:** 2026-12-25T13:02:25Z

## Context

Brief section 12 asks for resilience tests for retries, timeouts, throttling, duplicate delivery, worker crashes, and partial evidence. It also asks for security tests for prompt injection, credential leakage, unauthorised tool calls, and state-transition bypasses. Today each requirement test builds its own faults by hand, so no test covers each worker for each case.

## Decision

- `faultyDependencies(base, faults)` wraps a `Dependencies` value. A fault throws or returns a set value on the nth call of one port method. Every other call reaches the base port.
- The helper counts calls for each method, and it throws for an unknown target when it builds the wrapper.
- `HOSTILE_INPUTS` holds prompt-injection texts, credential-shaped `test-` strings, and forged role names. Each list is frozen.
- One resilience suite and one security suite in application cover the discovery, triage, and fix workers.

## Alternatives Considered

| Alternative | Pros | Cons | Why Rejected |
|-------------|------|------|-------------|
| A fake for each fault in each test | No shared helper | Repeats setup, and a new port needs edits in many tests | The wrapper covers every port with one helper |
| A mocking library | Rich API | A new dependency for test code | The helper fits in one file |
| Tests in each worker's own requirement file | Close to the code | No single place shows coverage for each worker | Brief section 12 lists the cases for each worker |

## Consequences

**Positive:**
- A new port gets fault cases with no new fake.
- A reviewer reads two files to see resilience and security coverage for each worker.

**Negative:**
- The wrapper reaches methods by name, so a renamed method fails when a test builds the wrapper, not at type check.
