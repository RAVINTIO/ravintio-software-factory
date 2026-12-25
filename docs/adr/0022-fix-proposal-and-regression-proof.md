---
title: "ADR 0022: A fix proposal names one source file and one test, and a regression proof gates it"
summary: "The fix prompt asks for whole-file text of one source file and one test. Domain code checks paths and size, and the test must fail before the change and pass with it."
status: "accepted"
component: "domain"
version: "0.7.0"
---
# ADR-0022 - A fix proposal names one source file and one test, and a regression proof gates it

**Feature:** 0000007-fixer-pull-request
**Component:** domain
**Decided by:** agent
**Date:** 2026-12-21T12:00:40Z

## Context

Brief section 5.4 asks for the smallest reasonable change and a regression test that fails against the original behaviour. ADR-0019 limits the output schema to a subset with no arrays of objects. It grows only by ADR. The north star asks for security enforced in code.

## Decision

- `FIX_PROPOSAL_PROMPT` asks for flat fields: one source path and its whole new text, and one test path and its whole new text. The schema subset stays as it is.
- `checkChangeSet` refuses bad paths and blocked paths such as `.github/`, `package.json`, and lock files. It also refuses a test path as source and a change over 300 changed lines.
- The source file must already exist. A fix changes code and adds no module.
- `decideRegressionProof` needs a failing check with the test alone and a passing check with the change. A timeout never counts.

## Alternatives Considered

| Alternative | Pros | Cons | Why Rejected |
|-------------|------|------|-------------|
| A unified diff in one field | Small output | Hard to apply safely, and a diff can touch any path | Path checks need named paths |
| Arrays of file objects | Multi-file fixes | Grows the schema subset and the change surface | One source file covers the smallest change |
| Accept a test that passes after the change | Simpler | Does not show the test catches the defect | The brief asks for a test that fails first |

## Consequences

**Positive:**
- Each pull request holds a test that shows the defect.

**Negative:**
- A defect that needs two source files ends Blocked with `policy-` or `proof-` reasons. A human then fixes it.
