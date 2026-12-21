---
title: "Risk Register - triage-and-deduplication"
summary: "Technical, operational, and security risks with their mitigations."
status: "active"
version: "0.5.0"
---
# Risk Register - triage-and-deduplication

**Feature:** 0000005-triage-and-deduplication
**Version:** 0.5.0
**Overall Risk Level:** medium

## Risks

| ID | Category | Description | Likelihood | Impact | Mitigation | Status |
|----|----------|------------|------------|--------|-----------|--------|
| R-001 | technical | Normalisation merges two distinct defects | medium | medium | The key keeps the entry, the category, the route, and the status code. Tests pin each rule | open |
| R-002 | technical | Normalisation splits one defect into many keys | medium | medium | Ids, numbers, hex runs, quoted strings, and query strings leave the key. Tests feed two runs of one defect | open |
| R-003 | technical | Two workers register one key at once and both claim primary | medium | high | The key insert ignores a conflict and reads the stored primary back in one transaction | open |
| R-004 | security | A worker acts outside its role | low | high | Each use case fixes its role in code. The domain transition table refuses other moves | open |
| R-005 | operational | A noisy page creates many Candidates | medium | medium | At most 20 signals per observation, and resource-load echoes drop out | open |
| R-006 | compliance | A signal carries a secret into a finding | low | high | Signals copy only redacted observation text (ADR-0014) | open |
| R-007 | technical | Assumption: one entry id is a fair owner boundary | medium | low | A later row can drop the entry from the key with a new key version | open |
