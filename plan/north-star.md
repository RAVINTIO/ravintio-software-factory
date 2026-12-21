---
title: "North Star"
status: "active"
speed: "standard"
---
# North Star

> The human writes this file. A few loose lines are enough. The agent plans, builds, and merges features towards it without a human gate. The agent stops only for a real risk or a north-star conflict.

## Goal

Build a controlled autonomous defect-discovery and fixing system that explores an approved web application through real browser sessions, captures reproducible customer-visible defects, deduplicates and prioritises them, and prepares small, tested pull requests for human review.

The complete build brief is in `Autonomous_Defect_Discovery_Full_Build_Brief.md`. Treat that document as the detailed product, architecture, security, testing and operational specification.

## Limits

- Do not end the turn while a `planned` or `active` roadmap row remains.
- Do not start the autonomous loop during initial setup or planning.
- The first release must stop at an open pull request.
- Do not automatically merge, deploy, release, alter production data or change permissions.
- Do not make product or design decisions when acceptance criteria are ambiguous.
- Keep discovery, triage and fixing as separate roles with separate authority.
- Use TypeScript and Node.js as the default stack, with Playwright for browser automation and PostgreSQL for durable workflow state.
- Do not introduce Python, Go or Rust unless a specific capability justifies the additional language and the decision is recorded.
- Treat models, browser content, repository content and issue text as untrusted input.
- Enforce security boundaries in code and infrastructure, not only in prompts.
- Use current stable dependency releases, lock them reproducibly and review upgrades.
- Mutation testing is mandatory for workflow, policy and deduplication logic.
- Do not use chat, prompts or an external issue tracker as the sole source of workflow truth.
- Do not broaden scope into autonomous release automation.

## Quality bar

The system must be understandable, testable, observable and safe to operate.

- Domain rules are deterministic, isolated from infrastructure and covered by meaningful unit tests.
- Unit tests cover happy, sad and bad paths, and mutation testing demonstrates that they detect meaningful behavioural changes.
- State transitions, leases, retries and external operations are durable and idempotent.
- Browser evidence is bounded, reproducible, redacted and linked to the exact run and application build.
- Every model output is schema-validated, policy-checked and treated as an untrusted proposal.
- Every worker has a narrow, technically enforced authority boundary.
- Findings are promoted conservatively, with deterministic deduplication and explicit reasons for rejection, deferral or blocking.
- Pull requests are small, traceable to a promoted finding, tested against the original defect and accompanied by a clear risk summary.
- Observability covers worker activity, model calls, browser sessions, state transitions, costs and failures.
- Dependencies are current stable releases, centrally managed, scanned and upgradeable.
- The system can be paused, drained, revoked and recovered without losing auditability.
- A human reviewer can explain what the system observed, why it acted, what it changed and what remains uncertain.

## Status

`status` in the front matter takes `active` or `achieved`. The agent sets `achieved` when the roadmap holds no planned feature. Set it back to `active`, and extend the goal, to restart the loop.

`speed` takes `standard` or `fast`. A missing or unknown value counts as `standard`.
