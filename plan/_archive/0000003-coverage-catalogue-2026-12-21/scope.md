---
title: "Scope - coverage-catalogue"
summary: "Defines explicit boundaries of what is in scope and out of scope."
status: "active"
version: "0.3.0"
---
# Scope - coverage-catalogue

**Feature:** 0000003-coverage-catalogue
**Version:** 0.3.0

## In Scope
- `parseCatalogue` and `isHostAllowed` in `src/domain`, the `catalogue:check` command, and an example catalogue (REQ-008).
- `selectCoverage` in `src/domain` (REQ-009).
- The `CoverageSelectionStore` port, `selectNextCoverage`, both stores, the contract suite, and migration 0002 (REQ-010).

## Out of Scope
- Running a browser against a selection.
- Random exploration.
- Loading the catalogue from a remote source.

## Deferred
- Browser runs and evidence capture: row 4. Until then a selection has no run attached.
- Traffic-informed weights: brief stage 6. Blocks nothing here.
- Availability targets: row 8.
