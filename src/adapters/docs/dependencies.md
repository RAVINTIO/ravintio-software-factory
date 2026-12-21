# Adapters - dependencies

- Runtime: `@ravintio/application` for port types, `@ravintio/domain` for entity types, and `pg` 8.23.1.
- Dev: `@ravintio/test-support` for the contract suites, and `@types/pg` 8.23.1.
- Service: PostgreSQL. CI runs `postgres:19`, pinned by digest.
