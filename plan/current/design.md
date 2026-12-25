# Design - 0000011-fix-check-sandbox

## Feature
- Problem: the fix check runs as the worker's own user with full network access and no resource limit. A hostile test could reach internal hosts or exhaust the host. Operators and security reviewers carry the gap.
- Adoption mode: standard-iterative (signal: `plan/_archive/0000016-lint-and-resilience-tests-2026-12-25/` exists)
- Feature ID: 0000011-fix-check-sandbox
- Version: 0.13.0 (minor bump from 0.12.0)
- Discovery: see `plan/current/discovery.md`

## Product Layer
- User stories:
  - US-043: As a security reviewer, I rely on a fix check with no network and with resource limits, so a hostile test stays contained
  - US-044: As an operator, I rely on a check that never runs as root, so a worker started as root still confines the check
  - US-045: As a maintainer, I rely on CI to run the sandbox tests, so a host that cannot sandbox fails the build
  - US-046: As an operator, I rely on a runbook for the sandbox, so I can set up a host and read a sandbox failure
- Acceptance criteria confirmed: 3 (see `plan/current/feature-brief.md`)
- Constraints: the sandbox fails closed. No option runs the check outside it.
- Integrations: none new

## Architecture Layer
- Latency target: the sandbox adds under 500 ms to a check
- Availability target: a host that cannot sandbox leaves the finding InProgress and the lease free
- Scalability target: not applicable. One check runs at a time in each workspace
- Security:
  - Auth strategy: unchanged.
  - The check gets new user, network, PID, IPC, and UTS namespaces. No interface is up, so no address answers.
  - The PID namespace ends every child process when the timeout stops the check.
  - The check never runs as root. A root worker drops to `runAs` through `setpriv` with no capabilities and no extra groups.
  - Data class: internal.
- Data privacy: no change
- Observability: the existing `workspace` stage error carries the sandbox reason. No new names
- Cost boundary: CPU seconds stay at or below the timeout in whole seconds

## Engineering Layer
- Stack: TypeScript 7 strict on Node.js 26 LTS, pnpm 12, Vitest 5, StrykerJS 10, and util-linux `setpriv`, `unshare`, and `prlimit`. Build target: local.
- Components: repository, quality-gates, and the docs of adapters, application, and model-gateway.

### Sandbox
- New file `src/repository/src/check-sandbox.ts`.
- `CheckSandboxOptions`: `runAs?: { uid, gid }`, and `limits?: Partial<CheckLimits>`.
- `CheckLimits` defaults:
  - `cpuSeconds`: the check timeout rounded up to whole seconds.
  - `processes`: 256.
  - `fileSizeBytes`: 104,857,600.
  - `openFiles`: 1,024.
  - `addressSpaceBytes`: no default.
- `sandboxCommand(command, args, context)` is pure. It returns an argument list in this order:
  1. `setpriv`, for a root worker.
  2. `unshare --user --map-root-user --mount --mount-proc --net --pid --fork --kill-child --ipc --uts`.
  3. A `sh` step that covers the socket folders and `.git` with empty tmpfs mounts, and puts the clone back.
  4. `setpriv` with no capabilities.
  5. `prlimit` with the limits, then the check.
- A root worker with no `runAs` throws `check sandbox refuses to run as root without runAs`.
- `probeCheckSandbox(options)` runs `true` in a scratch folder and returns `{ kind: "ready" }` or `{ kind: "unavailable", reason }`.

### Workspace
- `GitFixWorkspaceFactoryOptions` gains `sandbox?: CheckSandboxOptions`.
- `runCheck` builds the command with `sandboxCommand`. A missing tool or a refused namespace gives an error, so `fixFinding` returns `error` at stage `workspace`.
- With `runAs`, `runCheck` gives the clone to that user before each check. Each git command passes `-c safe.directory={clone}`.
- The check still gets only `PATH`, `HOME`, and `CI`, and output stays cut at 20,000 characters.

### CI
- `ci.yml` sets `kernel.apparmor_restrict_unprivileged_userns=0` when the key exists, and sets `REQUIRE_SANDBOX=1`.
- A sandbox test fails when `REQUIRE_SANDBOX=1` and the probe reports `unavailable`. Otherwise that test skips with the reason.

### Docs
- `docs/runbooks/fix-check-sandbox.md` and its manifest `docs/manifest/runbooks.yml`.
- Backlog 0000017: each row 8 deferral in component docs points at a current row or reads as shipped.

## Component Paths
- src/repository/
- src/quality-gates/
- src/adapters/
- src/application/
- src/model-gateway/
- src/domain/
- src/test-support/
- src/browser/
- src/observability/
- .github/workflows/ci.yml
- package.json
- pnpm-lock.yaml
- product.yml
- README.md
- docs/
- plan/

## Scope
- In:
  - The namespace sandbox and limits for the check, with `probeCheckSandbox`.
  - The `runAs` user for a root worker.
  - CI with `REQUIRE_SANDBOX=1`.
  - The sandbox runbook and its manifest.
  - Backlog 0000017.
- Out: a container runtime, a network allowlist for installs, and a cgroup memory limit.
- Deferred:
  - The probe at worker start, row 14.
  - The rest of the runbooks and the alert rules, row 15.

## Assumptions
- The CI runner allows user namespaces once the AppArmor key is 0 - impact if wrong: the sandbox tests fail in CI.

## Risks
- A target repository check needs the network to install packages. Likelihood high, impact medium. Mitigation: the runbook tells the operator to pre-install dependencies or use an offline store.
- The process limit counts every process of the user, so a busy CI user hits it early. Likelihood medium, impact low. Mitigation: the limit is an option, and CI runs the real check.
- A root worker's `runAs` user can read world-readable host files. Likelihood medium, impact medium. Mitigation: the runbook asks for a dedicated host, and row 14 adds the worker runtime.

## Dependencies
- Upstream: rows 1 to 12
- Downstream: rows 14 and 15
- Approved dependencies: none new. util-linux ships with the Linux host

## Active Skills
None

## Skill Map
| Requirement | Best-fit Skill | Rationale |
|-------------|----------------|-----------|
| REQ-044 - check-sandbox | ravintio-implement | A pure command builder and adapter change suit the TDD loop |
| REQ-045 - unprivileged-check-user | ravintio-implement | An adapter change suits the TDD loop |
| REQ-046 - sandbox-in-ci | ravintio-implement | A workflow test suits the TDD loop |
| REQ-047 - sandbox-runbook | ravintio-implement | A docs test suits an inline unit |

## Repo Instructions
None

Agent confirmed against plan/north-star.md: yes // Date and Time confirmed: 25 Dec 2026 @ 01:39 PM UTC
