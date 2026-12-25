// REGRESSION-CANDIDATE: covers the CI job that requires the check sandbox
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, test } from "vitest";

const root = fileURLToPath(new URL("../../../", import.meta.url));
const ci = readFileSync(join(root, ".github/workflows/ci.yml"), "utf8");
const KEY = "/proc/sys/kernel/apparmor_restrict_unprivileged_userns";

describe("req-046 sandbox-in-ci: AC-1 the job requires the sandbox", () => {
  test("req-046 AC-1 the check job sets REQUIRE_SANDBOX beside REQUIRE_GITLEAKS", () => {
    expect(ci).toMatch(/\n {6}REQUIRE_GITLEAKS: "1"\n {6}REQUIRE_SANDBOX: "1"\n/);
  });
});

describe("req-046 sandbox-in-ci: AC-2 the job allows user namespaces before the check", () => {
  const start = ci.indexOf("- name: Allow user namespaces");
  const step = ci.slice(start, ci.indexOf("\n      - ", start + 1));

  test("req-046 AC-2 the step sets the AppArmor key to 0 only when the key exists", () => {
    expect(start).toBeGreaterThan(-1);
    expect(step).toContain(`if [ -e ${KEY} ]; then`);
    expect(step).toContain("sudo sysctl -w kernel.apparmor_restrict_unprivileged_userns=0");
    expect(step.indexOf(`if [ -e ${KEY} ]`)).toBeLessThan(step.indexOf("sudo sysctl"));
  });

  test("req-046 AC-2 the step comes before pnpm check", () => {
    expect(start).toBeGreaterThan(-1);
    expect(start).toBeLessThan(ci.indexOf("- run: pnpm check"));
  });

  test("req-046 AC-2 the step uses no third-party action", () => {
    expect(step).not.toContain("uses:");
  });
});
