# Application - dependencies

- Runtime: `@ravintio/domain`. `src/catalogue-check.ts` also reads its file through `node:fs`.
- Dev: `@ravintio/test-support` for tests and `src/demo.ts`. Production code does not import it.
- Consumers: `adapters`, which implements the store ports, and worker apps in later roadmap rows.
