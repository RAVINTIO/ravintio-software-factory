# Component Registry

> This doc lists each component under `src/`. Its manifest in `docs/manifest/` fixes its scope.

## Components

| Component | Path | Manifest | Status | Purpose doc | Holds |
|-----------|------|----------|--------|-------------|-------|
| domain | `src/domain/` | [component.yml](../src/domain/component.yml) | active | [purpose](../src/domain/docs/purpose.md) | State machine, lease rule, catalogue parser, and selection rule |
| application | `src/application/` | [component.yml](../src/application/component.yml) | active | [purpose](../src/application/docs/purpose.md) | Use cases, ports, the demo, and `catalogue:check` |
| test-support | `src/test-support/` | [component.yml](../src/test-support/component.yml) | active | [purpose](../src/test-support/docs/purpose.md) | Fakes, contract suites, and the example catalogue |
| adapters | `src/adapters/` | [component.yml](../src/adapters/component.yml) | active | [purpose](../src/adapters/docs/purpose.md) | PostgreSQL stores and migrations |
