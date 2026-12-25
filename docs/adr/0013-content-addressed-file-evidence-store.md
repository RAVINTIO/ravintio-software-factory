---
title: "ADR 0013: Store artefacts by SHA-256 digest behind an EvidenceStore port"
summary: "Artefacts go to a content-addressed store. A file adapter serves now, and an S3 adapter waits for row 8."
status: "accepted"
component: "adapters"
version: "0.4.0"
---
# ADR-0013 - Store artefacts by SHA-256 digest behind an EvidenceStore port

**Feature:** 0000004-browser-evidence-capture
**Component:** adapters
**Decided by:** agent
**Date:** 2026-12-21T09:58:45Z

## Context

Brief section 7 names S3-compatible storage for artefacts. Section 11 asks for content hashes. No object store runs in this container or in CI.

## Decision

- The `EvidenceStore` port stores bytes under their SHA-256 hex digest and returns the digest.
- `FileEvidenceStore` writes each artefact once, as a file named by its digest. It writes a temp file first and renames it, so a cut-off write leaves no partial file.
- `get` rejects any input other than a 64-character lowercase hex digest, so no input can name another path.
- An S3-compatible adapter joins in row 8 behind the same port.

## Alternatives Considered

| Alternative | Pros | Cons | Why Rejected |
|-------------|------|------|-------------|
| S3 now through a local emulator | Matches production | A new service in CI | The port hides the choice, so the swap stays cheap |
| Artefacts in PostgreSQL | One store | Large rows and backups | Brief section 7 keeps artefacts in object storage |

## Consequences

**Positive:**
- Equal bytes store once, and the digest proves the bytes match the observation.

**Negative:**
- Local files need a retention rule, which row 8 adds.

## Revision

- 2026-12-25T13:50:56Z, feature 0000011-fix-check-sandbox: row 8 shipped with no S3 adapter and no evidence retention rule. Backlog 0000019 now holds both.
