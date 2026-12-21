---
title: "Discovery - 0000005-triage-and-deduplication"
summary: "Raw discovery-pass findings: what the orchestrator knew before coaching began."
---
# Discovery - 0000005-triage-and-deduplication

## Header (all modes)

| Field | Value |
|-------|-------|
| Adoption mode detected | `standard-iterative` |
| Detection signal | `plan/_archive/0000004-browser-evidence-capture-2026-12-21/ exists` |
| Git pre-flight | `branch claude/quirky-heisenberg-5v65x3 reset to origin/main 49b0d0b after PR #4 merged` |
| Skills inbox | `empty` |
| Track | `full` |

## Mode Findings

### Standard Iterative

- Current version (`product.yml`): `0.4.0`. Next minor: `0.5.0`.
- Prior features: rows 1 to 4 shipped the finding state machine, PostgreSQL stores, leases, the coverage catalogue, and redacted browser observations.
- Constraining ADRs: ADR-0004 application owns workflow data, ADR-0006 plain SQL migrations, ADR-0007 adapters component, ADR-0014 redaction before storage.
- The transition table lets only the discovery role create a Candidate. Only the triage role moves a Candidate to Triaging, then to Duplicate, Rejected, or Ready.
- Ready needs at least one evidence reference.
- Brief 5.3 asks triage to reject incomplete observations, normalise, compute a deterministic key, link repeats, classify, promote by explicit thresholds, and record each reason.
- Brief 11 asks for a normalised finding, a deduplication key, a triage decision, and a policy version.
- Brief 12 sets a mutation score of 90 for deduplication and promotion logic.
- Chromium logs a `Failed to load resource` console error for each failed request. A 0000004 verification run showed it.
- The domain imports nothing, so the domain cannot call `node:crypto`.
