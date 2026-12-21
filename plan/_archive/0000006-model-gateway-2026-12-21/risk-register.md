---
title: "Risk Register - model-gateway"
summary: "Technical, operational, and security risks with their mitigations."
status: "active"
version: "0.6.0"
---
# Risk Register - model-gateway

**Feature:** 0000006-model-gateway
**Version:** 0.6.0
**Overall Risk Level:** medium

## Risks

| ID | Category | Description | Likelihood | Impact | Mitigation | Status |
|----|----------|------------|------------|--------|-----------|--------|
| R-008 | security | Model output carries an instruction that a later worker obeys | medium | high | The schema refuses extra fields. Only `accepted` output reaches a caller, and it moves no finding | open |
| R-009 | security | A secret in page text reaches the provider | low | high | The guard redacts before the call. The store keeps only a digest of the sent text | open |
| R-010 | security | A worker calls a prompt outside its role | low | high | Each prompt lists its roles. Application refuses others and records a security event | open |
| R-011 | operational | A provider fault or slow reply stalls a worker | medium | medium | Each prompt sets a timeout. The adapter maps each fault to a failure category, and the SDK retries none | open |
| R-012 | operational | Output token use runs past the expected cost | medium | medium | Each prompt caps output tokens. Each record holds the estimated cost | open |
| R-013 | technical | A schema subset too small for a later prompt | medium | low | The subset grows by ADR with the prompt that needs it | open |
| R-014 | technical | Assumption: a fake Messages API server is a fair adapter test | medium | medium | The fake answers in the documented shape. A later live check runs when a credential exists | open |
