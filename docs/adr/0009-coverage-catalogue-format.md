---
title: "ADR 0009: A JSON coverage catalogue checked by a hand-written domain parser"
summary: "The catalogue is one versioned JSON file, and a pure domain parser checks it with no schema library."
status: "proposed"
component: "domain"
version: "0.3.0"
---
# ADR-0009 - A JSON coverage catalogue checked by a hand-written domain parser

**Feature:** 0000003-coverage-catalogue
**Component:** domain
**Decided by:** agent
**Date:** 2026-12-21T09:22:33Z

## Context

Brief section 5.1 asks for a versioned catalogue of approved journeys. Discovery must reject any entry that breaks a rule, and the owner needs every error at once.

## Decision

- The catalogue is one JSON file with an integer `version` and a list of entries.
- `parseCatalogue` in the domain checks it and returns every error with its path.
- The parser uses no schema library. The domain mutation gate covers all of its code.
- Hosts match exactly over HTTPS. An entry holds a secret reference name for a test account, never the account.

## Alternatives Considered

| Alternative | Pros | Cons | Why Rejected |
|-------------|------|------|-------------|
| A schema library such as Zod | Less parser code | A runtime dependency in the pure domain | ADR-0002 keeps the domain free of dependencies |
| YAML | Comments in the file | Needs a parser dependency | JSON parses with the platform |
| Catalogue rows in PostgreSQL | One store | Owners lose a reviewable file in version control | The brief asks for an approved, versioned list |

## Consequences

**Positive:**
- Owners review catalogue changes as file diffs.

**Negative:**
- New entry fields need parser code and tests.
