# Repository - tech debt

- ESLint is not in the check command. typescript-eslint does not yet declare TypeScript 7 support. Roadmap row 10 adds it.
- The check command runs as the worker user with a reduced environment, not in a container. Roadmap row 11 adds a sandbox.
