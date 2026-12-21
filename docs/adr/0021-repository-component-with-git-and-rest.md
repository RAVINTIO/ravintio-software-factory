---
title: "ADR 0021: A repository component reaches git through its command line and the host through REST"
summary: "GitFixWorkspaceFactory runs git with argument lists in a temporary clone. GitHubPullRequestHost calls two REST endpoints through the built-in fetch."
status: "proposed"
component: "repository"
version: "0.7.0"
---
# ADR-0021 - A repository component reaches git through its command line and the host through REST

**Feature:** 0000007-fixer-pull-request
**Component:** repository
**Decided by:** agent
**Date:** 2026-12-21T12:00:40Z

## Context

Brief section 5.4 asks the fixer to work in an ephemeral workspace and open a pull request. Brief section 10 permits repository writes only for branch and pull request operations. The north star asks for current stable dependencies and few new ones. ADR-0003 places brief packages as components under `src/`.

## Decision

- A new `repository` component holds both adapters. No other component runs `git` or calls the host.
- `GitFixWorkspaceFactory` runs the `git` command line through `execFile` with argument lists and no shell.
- `GitHubPullRequestHost` calls only `GET /repos/{owner}/{repo}/pulls` and `POST /repos/{owner}/{repo}/pulls` through the built-in `fetch`.
- The caller passes the token. No file in the repository holds one.

## Alternatives Considered

| Alternative | Pros | Cons | Why Rejected |
|-------------|------|------|-------------|
| `@octokit/rest` | Typed client for every endpoint | A large new dependency that also exposes merge and review calls | Two endpoints do not need it |
| A git library such as `isomorphic-git` | No `git` binary needed | A new dependency with its own push and auth model | Every worker image already holds `git` |
| Put both adapters in `adapters` | One fewer component | Mixes PostgreSQL with repository write authority | Separate components keep separate authority |

## Consequences

**Positive:**
- The fixer's repository authority sits in one small component that a reviewer can audit.

**Negative:**
- The worker needs the `git` binary on its path.
