---
title: "Requirement: REQ-030 - step-credential-check"
summary: "A pure domain test finds a credential in text, and the worker gate refuses a step whose command holds one before it stores a checkpoint."
status: "active"
version: "0.9.0"
---
# Requirement: REQ-030 - step-credential-check

**Feature:** 0000009-hardening-and-runbooks
**Source:** US-030
**Priority:** must-have

## User Story

As an operator, I rely on the gate to refuse a step whose command holds a credential, so that no checkpoint stores one.

## Functional Requirements

`src/domain/src/redaction.ts` exports, through the domain index:

```ts
export function hasCredential(input: string): boolean;
```

`hasCredential` returns true when the input holds any of these:

- A JWT, a bearer value, or a provider key, by the patterns that `redactText` uses.
- A URL with a user name or a password.
- A URL whose query holds a parameter name that `redactText` treats as secret.
- A route that starts with `/` and has a query with such a name, as in `/checkout?token=abc`. The route may follow a double quote, so a route inside JSON counts.

It returns false for an email address, for `[REDACTED]` markers, and for text with none of the above. It is pure.

`runWorkerStep` in `src/application/src/workers.ts` keeps the feature 8 check on `workspace.remoteUrl` first. It then runs `hasCredential` on `JSON.stringify(step.command)`. A match returns `{ kind: "invalid-command", detail: "the step command holds a credential" }` before any store call.

## Acceptance Criteria

- [ ] AC-1: the domain test finds each credential kind
  - Given a JWT, a bearer value, a provider key, and a URL with user info
  - And a URL with `?token=x`, and a JSON string that holds the route `/a?session=x`
  - When `hasCredential` runs on each
  - Then it returns true
- [ ] AC-2: the domain test ignores safe text
  - Given an email address, a `[REDACTED]` marker, a URL with `?page=2`, a route with no query, and an empty string
  - When `hasCredential` runs on each
  - Then it returns false
- [ ] AC-3: the gate refuses a step with a credential
  - Given a discovery step whose catalogue route holds `?token=x`, and a fix step whose check command holds a bearer value
  - When `runWorkerStep` runs each for a running worker
  - Then each returns `invalid-command` with the detail above
  - And the store holds no checkpoint, and no use case ran

## Non-Functional Requirements

| NFR | Target |
|-----|--------|
| NFR-043 | Domain mutation score 90 or more |
| NFR-044 | Application mutation score 80 or more |

## Out of Scope

- Redaction of a step command. A redacted command would replay a different step (ADR-0028).
