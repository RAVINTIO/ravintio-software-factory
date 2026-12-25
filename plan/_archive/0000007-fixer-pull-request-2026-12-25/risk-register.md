---
title: "Risk Register - fixer-pull-request"
summary: "Technical, operational, and security risks with their mitigations."
status: "active"
version: "0.7.0"
---
# Risk Register - fixer-pull-request

**Feature:** 0000007-fixer-pull-request
**Version:** 0.7.0
**Overall Risk Level:** medium

## Risks

| ID | Category | Description | Likelihood | Impact | Mitigation | Status |
|----|----------|------------|------------|--------|-----------|--------|
| R-015 | security | Model-written test code runs on the worker and reads secrets or calls out | medium | high | The check runs from an argument list in a temporary clone. Its environment holds only `PATH`, `HOME`, and `CI`. A timeout stops it. Row 9 adds network isolation | open |
| R-016 | security | A proposal writes outside the repository or changes CI, dependencies, or secrets | medium | high | `checkChangeSet` refuses bad and blocked paths. The workspace resolves each path inside the clone before a write | open |
| R-017 | security | Model text in a pull request body pings people or leaks a secret | medium | medium | `renderPullRequest` redacts each model text and breaks each `@` mention | open |
| R-018 | operational | A crash between push and open, or a retry, opens a second pull request | low | medium | One branch per finding. The host check runs before any new work | open |
| R-019 | technical | A flaky check passes or fails at random and fakes the proof | medium | medium | The proof needs a fail and then a pass. A timeout never counts as a fail | open |
| R-020 | operational | The host token holds more than branch and pull request rights | medium | high | The adapter calls only the list and create pull request endpoints. The runbook in row 9 names the token scope | open |
| R-021 | technical | Assumption: a local bare repository and a local REST server test the adapters fairly | medium | medium | The fakes follow the documented GitHub REST shapes. A live check runs when a credential exists | open |
