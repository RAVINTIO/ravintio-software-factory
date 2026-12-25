---
title: "Risk Register - hardening"
summary: "Technical, operational, and security risks with their mitigations."
status: "active"
version: "0.9.0"
---
# Risk Register - hardening

**Feature:** 0000009-hardening-and-runbooks
**Version:** 0.9.0
**Overall Risk Level:** medium

## Risks

| ID | Category | Description | Likelihood | Impact | Mitigation | Status |
|----|----------|------------|------------|--------|-----------|--------|
| R-030 | security | A secret reaches a commit because no check runs before the push | medium | high | `pnpm check` and CI run gitleaks over the whole history | open |
| R-031 | security | A path allowlist hides a real secret in a test file | low | high | `.gitleaks.toml` holds no allowlist. Fixtures use `test-` values | open |
| R-032 | security | A checkpoint stores a token from a catalogue route or a check command | medium | high | The gate runs `hasCredential` on the whole step command and refuses a match | open |
| R-033 | operational | The credential check refuses a valid route with a query name such as `promo_code` | medium | low | The check matches the redaction rules, which strip that value from evidence anyway | open |
| R-034 | operational | Pruning breaks a replay link | low | medium | The store keeps every checkpoint that a kept checkpoint names, through the chain | open |
| R-035 | compliance | Denied actions vanish at a restart | high | medium | `PostgresSecurityEventStore` keeps each event | open |
| R-036 | technical | A developer without gitleaks cannot run `pnpm check` | high | low | The README names the install command | open |
| R-037 | technical | Assumption: the default gitleaks rules match the credential kinds this project handles | medium | medium | `hasCredential` and the redaction rules cover the same kinds inside the product | open |
