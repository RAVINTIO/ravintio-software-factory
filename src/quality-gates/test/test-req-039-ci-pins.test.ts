// REGRESSION-CANDIDATE: covers the pinned gitleaks download and the weekly mutation workflow
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, test } from "vitest";

const root = fileURLToPath(new URL("../../../", import.meta.url));
const read = (path: string): string => readFileSync(join(root, path), "utf8");
const GITLEAKS_SHA256 = "551f6fc83ea457d62a0d98237cbad105af8d557003051f41f3e7ca7b3f2470eb";
const usesLines = (text: string): string[] => text.split("\n").filter((line) => /^\s*-?\s*uses:/.test(line));

describe("req-039 ci-pins: AC-1 CI checks the gitleaks archive", () => {
  const ci = read(".github/workflows/ci.yml");

  test("req-039 AC-1 pins the version and the SHA-256", () => {
    expect(ci).toContain('GITLEAKS_VERSION: "8.30.1"');
    expect(ci).toContain(`GITLEAKS_SHA256: "${GITLEAKS_SHA256}"`);
  });

  test("req-039 AC-1 downloads the linux_x64 archive from the gitleaks release", () => {
    expect(ci).toContain(
      "https://github.com/gitleaks/gitleaks/releases/download/v${GITLEAKS_VERSION}/gitleaks_${GITLEAKS_VERSION}_linux_x64.tar.gz",
    );
    expect(ci).toContain("$RUNNER_TEMP");
  });

  test("req-039 AC-1 checks the archive before it extracts the binary", () => {
    const check = ci.indexOf("sha256sum -c");
    expect(check).toBeGreaterThan(-1);
    expect(ci).toContain('echo "${GITLEAKS_SHA256}  ');
    expect(check).toBeLessThan(ci.indexOf("tar -xzf"));
    expect(ci.indexOf("curl ")).toBeLessThan(check);
  });

  test("req-039 AC-1 puts the binary on GITHUB_PATH before pnpm install", () => {
    const path = ci.indexOf("GITHUB_PATH");
    expect(path).toBeGreaterThan(ci.indexOf("tar -xzf"));
    expect(path).toBeLessThan(ci.indexOf("pnpm install"));
  });

  test("req-039 AC-1 runs no Go toolchain", () => {
    expect(ci).not.toContain("go install");
    expect(ci).not.toContain("go env");
    expect(ci).not.toContain("setup-go");
  });
});

describe("req-039 ci-pins: AC-2 the campaign runs weekly and on demand", () => {
  const path = ".github/workflows/mutation.yml";

  test("req-039 AC-2 the workflow file exists", () => {
    expect(existsSync(join(root, path))).toBe(true);
  });

  test("req-039 AC-2 runs on one weekly schedule and on workflow_dispatch", () => {
    const workflow = read(path);
    const crons = workflow.split("\n").filter((line) => line.includes("cron:"));
    expect(crons).toHaveLength(1);
    expect(crons[0]).toMatch(/^\s+- cron: "\d{1,2} \d{1,2} \* \* [0-6]"$/);
    expect(workflow).toMatch(/^\s+schedule:$/m);
    expect(workflow).toMatch(/^\s+workflow_dispatch:$/m);
    expect(workflow).not.toMatch(/^\s+pull_request:/m);
  });

  test("req-039 AC-2 reads contents only, with a 30-minute timeout", () => {
    const workflow = read(path);
    expect(workflow).toMatch(/^permissions:\n {2}contents: read\n\n/m);
    expect(workflow).toContain("timeout-minutes: 30");
    expect(workflow).toContain("runs-on: ubuntu-latest");
    expect(workflow).toContain("persist-credentials: false");
  });

  test("req-039 AC-2 installs from the lockfile and runs pnpm mutate", () => {
    const workflow = read(path);
    expect(workflow).toContain("run: pnpm install --frozen-lockfile");
    expect(workflow).toContain("run: pnpm mutate");
    expect(workflow.indexOf("pnpm install")).toBeLessThan(workflow.indexOf("pnpm mutate"));
    expect(workflow).toContain('node-version: "26"');
  });

  test("req-039 AC-2 sets up pnpm and Node with the same pinned actions as ci.yml", () => {
    const ci = usesLines(read(".github/workflows/ci.yml")).map((line) => line.trim());
    const campaign = usesLines(read(path)).map((line) => line.trim());
    expect(campaign).toEqual(ci);
  });
});

describe("req-039 ci-pins: AC-3 every action names a commit", () => {
  test.each([".github/workflows/ci.yml", ".github/workflows/mutation.yml"])(
    "req-039 AC-3 each uses line in %s pins a 40-character SHA",
    (path) => {
      const lines = usesLines(read(path));
      expect(lines.length).toBeGreaterThan(0);
      for (const line of lines) expect(line).toMatch(/uses: [\w.-]+\/[\w.-]+@[0-9a-f]{40} # v\d+\.\d+\.\d+$/);
    },
  );
});
