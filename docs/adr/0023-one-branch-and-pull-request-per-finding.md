---
title: "ADR 0023: One fix branch and one pull request per finding, checked before any new work"
summary: "The branch name derives from the finding id. A run asks the host for an open pull request on that branch first, and records it rather than opening another."
status: "accepted"
component: "application"
version: "0.7.0"
---
# ADR-0023 - One fix branch and one pull request per finding, checked before any new work

**Feature:** 0000007-fixer-pull-request
**Component:** application
**Decided by:** agent
**Date:** 2026-12-21T12:00:40Z

## Context

Brief section 6 asks that a crashed worker recover without duplicate branches or pull requests. ADR-0008 gives each finding a work lease. ADR-0004 keeps workflow data in application. The PrOpen transition takes an evidence reference.

## Decision

- `fixBranchName` derives `fix/{findingId}` from the finding id.
- `fixFinding` asks the host for an open pull request on that branch before it reproduces or calls a model. If one exists, it moves the finding to PrOpen with it.
- The push replaces the fix branch, so a retry after a crash between push and open starts clean.
- The PrOpen event holds `pr:{url}` as its evidence reference. No new table holds pull requests.

## Alternatives Considered

| Alternative | Pros | Cons | Why Rejected |
|-------------|------|------|-------------|
| A pull request table in PostgreSQL | Local lookup | A second record of host data that can drift | The host is the source of truth for pull requests |
| A random branch name per attempt | No push conflict | A retry opens a second pull request | The brief forbids duplicates |

## Consequences

**Positive:**
- A retry costs one host call and no model call when the pull request exists.

**Negative:**
- The fixer needs list rights on pull requests as well as create rights.
