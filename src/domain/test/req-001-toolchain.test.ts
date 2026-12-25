import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const root = new URL("../../../", import.meta.url);
const readJson = (path: string): Record<string, unknown> =>
  JSON.parse(readFileSync(new URL(path, root), "utf8")) as Record<string, unknown>;

describe("req-001-workspace-and-ci: toolchain guard", () => {
  it("pins Node 26 and pnpm 12 at the root", () => {
    const pkg = readJson("package.json");
    expect(pkg["engines"]).toEqual({ node: ">=26.0.0 <27" });
    expect(String(pkg["packageManager"])).toMatch(/^pnpm@12\./);
  });

  it("runs the secret scan, lint, typecheck, test, and mutate in order from one check script", () => {
    const scripts = readJson("package.json")["scripts"] as Record<string, string>;
    expect(scripts["check"]).toBe("pnpm secrets && pnpm lint && pnpm typecheck && pnpm test && pnpm mutate");
  });

  it("enables strict compiler options", () => {
    const options = readJson("tsconfig.json")["compilerOptions"] as Record<string, unknown>;
    for (const flag of ["strict", "noUncheckedIndexedAccess", "exactOptionalPropertyTypes", "erasableSyntaxOnly", "noEmit"]) {
      expect(options[flag], flag).toBe(true);
    }
  });

  it.each([
    ["src/domain/stryker.config.json", 90],
    ["src/application/stryker.config.json", 80],
  ])("sets the mutation break threshold in %s to %i", (path, threshold) => {
    const thresholds = readJson(path)["thresholds"] as Record<string, number>;
    expect(thresholds["break"]).toBe(threshold);
  });

  it("runs the check job on pull requests with a frozen lockfile", () => {
    const workflow = readFileSync(new URL(".github/workflows/ci.yml", root), "utf8");
    expect(workflow).toMatch(/pull_request:/);
    expect(workflow).toContain("pnpm install --frozen-lockfile");
    expect(workflow).toContain("pnpm check");
    expect(workflow).toMatch(/node-version: "?26/);
    expect(workflow).toMatch(/image: postgres:19@sha256:[0-9a-f]{64}/);
    expect(workflow).toContain("REQUIRE_DATABASE: \"1\"");
  });

  it("installs Chromium for the browser tests before pnpm check", () => {
    const workflow = readFileSync(new URL(".github/workflows/ci.yml", root), "utf8");
    const install = workflow.indexOf("playwright install --with-deps chromium");
    expect(install).toBeGreaterThanOrEqual(0);
    expect(install).toBeGreaterThan(workflow.indexOf("pnpm install --frozen-lockfile"));
    expect(install).toBeLessThan(workflow.indexOf("pnpm check"));
  });
});
