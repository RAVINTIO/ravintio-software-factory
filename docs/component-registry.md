# Component Registry

> This doc lists each component under `src/`. Its manifest in `docs/manifest/` fixes its scope.

## Components

| Component | Path | Manifest | Status | Purpose doc | Holds |
|-----------|------|----------|--------|-------------|-------|
| domain | `src/domain/` | [component.yml](../src/domain/component.yml) | active | [purpose](../src/domain/docs/purpose.md) | State machine, catalogue and directory parsers, selection rule, redaction, signals, triage policy, model checks, spend limit, change policy, regression proof, and pull request text |
| application | `src/application/` | [component.yml](../src/application/component.yml) | active | [purpose](../src/application/docs/purpose.md) | Use cases, ports, discovery, triage, `callModel`, `fixFinding`, the security event limit and prune, the demo, and `catalogue:check` |
| test-support | `src/test-support/` | [component.yml](../src/test-support/component.yml) | active | [purpose](../src/test-support/docs/purpose.md) | Fakes, the fake journey runner, the scripted model provider, the fake fix workspace and pull request host, contract suites, and the example catalogue |
| adapters | `src/adapters/` | [component.yml](../src/adapters/component.yml) | active | [purpose](../src/adapters/docs/purpose.md) | PostgreSQL stores, the file evidence store, the operator directory loader, and migrations |
| browser | `src/browser/` | [component.yml](../src/browser/component.yml) | active | [purpose](../src/browser/docs/purpose.md) | Playwright Chromium journey runner |
| model-gateway | `src/model-gateway/` | [component.yml](../src/model-gateway/component.yml) | active | [purpose](../src/model-gateway/docs/purpose.md) | Claude model provider behind the `ModelProvider` port |
| repository | `src/repository/` | [component.yml](../src/repository/component.yml) | active | [purpose](../src/repository/docs/purpose.md) | Git fix workspace with a check sandbox, and GitHub pull request host |
| observability | `src/observability/` | [component.yml](../src/observability/component.yml) | active | [purpose](../src/observability/docs/purpose.md) | OpenTelemetry adapter behind the `Telemetry` port |
| quality-gates | `src/quality-gates/` | [component.yml](../src/quality-gates/component.yml) | active | [purpose](../src/quality-gates/docs/purpose.md) | Tests for the gitleaks secret scan, the lint, the CI archive check, and the weekly mutation workflow |
