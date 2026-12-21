---
title: "Requirement: REQ-008 - catalogue-validation"
summary: "A pure parser for the coverage catalogue, a host check, and a command that checks a file."
status: "active"
version: "0.3.0"
---
# Requirement: REQ-008 - catalogue-validation

**Feature:** 0000003-coverage-catalogue
**Source:** US-007
**Priority:** must-have

## User Story

As a coverage owner, I get every catalogue error at once, so that only approved entries reach discovery.

## Functional Requirements
- `src/domain` exports `parseCatalogue(input: unknown)`. It returns `valid` with a frozen `Catalogue`, or `invalid` with a list of `{ path, code }` errors.
- The parser applies the entry rules in the design table. It reports every error, not only the first.
- Error codes: `not-object`, `invalid-version`, `missing-field`, `invalid-id`, `duplicate-id`, `invalid-host`, `invalid-auth`, `invalid-route`, `invalid-list`, `invalid-level`, `invalid-date`, `blank-field`.
- `isHostAllowed(entry, url)` returns true only for an `https:` URL whose hostname equals a listed host. A URL with a user name or password, or one that fails to parse, returns false.
- `pnpm catalogue:check {file}` reads a JSON file and prints one line per error. It exits 0 when the file is valid and 1 otherwise.
- `src/test-support/fixtures/coverage-catalogue.example.json` holds a valid catalogue with three entries.

## Acceptance Criteria
- [ ] AC-1: a valid catalogue parses
  - Given the example catalogue
  - When `parseCatalogue` runs
  - Then it returns `valid` with three frozen entries
- [ ] AC-2: the parser lists every error
  - Given a catalogue with a duplicate id, a wildcard host, and a bad review date
  - When `parseCatalogue` runs
  - Then it returns `invalid` with all three errors and their paths
- [ ] AC-3: only listed HTTPS hosts pass
  - Given an entry that lists `shop.staging.example.com`
  - When `isHostAllowed` checks that host over HTTPS, over HTTP, with credentials, and another host
  - Then only the first returns true

## Dependencies
- None
