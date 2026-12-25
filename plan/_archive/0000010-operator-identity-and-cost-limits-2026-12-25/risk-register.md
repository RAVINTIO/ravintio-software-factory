---
title: "Risk Register - operator identity and cost limits"
summary: "Technical, operational, and security risks with their mitigations."
status: "active"
version: "0.10.0"
---
# Risk Register - operator identity and cost limits

**Feature:** 0000010-operator-identity-and-cost-limits
**Version:** 0.10.0
**Overall Risk Level:** medium

## Risks

| ID | Category | Description | Likelihood | Impact | Mitigation | Status |
|----|----------|------------|------------|--------|-----------|--------|
| R-038 | security | A caller claims the human role and acts on workers | high | high | Human-only actions also need an id that the operator directory lists | open |
| R-039 | security | A caller claims a listed operator id | medium | medium | Row 14 binds the id to the operator's CLI session. The directory keeps unknown ids out until then | open |
| R-040 | security | The system grants itself a permission by writing the directory | low | high | No component writes the file. A test checks its bytes and modified time after a load | open |
| R-041 | operational | A malformed directory file leaves no operator able to act | medium | medium | The load fails with each problem, so the worker never starts with a partial directory | open |
| R-042 | operational | Concurrent model calls pass the spend check together and overshoot the limit | medium | low | Each prompt caps its output tokens, so each call in flight adds at most one call's cost | open |
| R-043 | technical | The spend sum drifts from the stored estimates through float rounding | low | medium | Both stores round the sum to 6 decimal places. PostgreSQL sums a `numeric` column | open |
| R-044 | technical | Assumption: one spend window over all model calls is enough for now | medium | low | The window counts every call. A limit for each role waits for a real need | open |
