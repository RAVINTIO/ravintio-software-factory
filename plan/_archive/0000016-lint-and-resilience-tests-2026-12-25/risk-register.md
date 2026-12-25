---
title: "Risk Register - lint and resilience tests"
summary: "Technical, operational, and security risks with their mitigations."
status: "active"
version: "0.12.0"
---
# Risk Register - lint and resilience tests

**Feature:** 0000016-lint-and-resilience-tests
**Version:** 0.12.0
**Overall Risk Level:** low

## Risks

| ID | Category | Description | Likelihood | Impact | Mitigation | Status |
|----|----------|------------|------------|--------|-----------|--------|
| R-053 | technical | `oxlint-tsgolint` falls out of step with a later TypeScript 7 release | medium | medium | Both pins are exact. A later bump runs the lint before it merges | open |
| R-054 | technical | A type-aware rule reports a false positive on new code | medium | low | The code holds no disable comment, and a test checks for one | open |
| R-055 | technical | A fault helper fires in the wrong place and hides a real fault | low | medium | Each case asserts the call count of the wrapped method | open |
| R-056 | operational | Repeated transient failures keep a finding InProgress with no end | medium | low | Each run stores a `failed` `ModelCall`. Row 15 adds an alert on failure counts | open |
| R-057 | security | A hostile-input string trips gitleaks as a real secret | low | medium | Every credential string uses `test-` values, as ADR-0027 sets | open |
| R-058 | security | The security suite asserts too little and passes a real bypass | low | high | Each case compares the run with a plain-input run, and mutation runs on the code it covers | open |
| R-059 | technical | The oxlint binaries miss a platform that a developer uses | low | low | The packages ship binaries for Linux, macOS, and Windows on x64 and arm64 | open |

## Assumptions

| ID | Assumption | Likelihood wrong | Impact if wrong |
|----|-----------|------------------|-----------------|
| A-010 | `oxlint-tsgolint` 7.1.2000 reads TypeScript 7.1 projects | medium | The lint fails to start until a bump |
