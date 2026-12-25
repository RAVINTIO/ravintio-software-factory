# Quality gates - risk

| Risk | Mitigation |
|------|-----------|
| A developer without gitleaks cannot run `pnpm check` | The README and the dependencies doc name the install command |
| A provider key with no default rule passes the scan | `hasCredential` and the redaction rules cover the kinds the product handles |
| The test passes because gitleaks is absent | The suite skips only when `REQUIRE_GITLEAKS` is unset. CI sets it, so a missing binary fails CI |
