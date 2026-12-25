// REGRESSION-CANDIDATE: covers oxlint with type-aware rules in the check
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, test } from "vitest";

const root = fileURLToPath(new URL("../../../", import.meta.url));
const readJson = (path: string): Record<string, unknown> =>
  JSON.parse(readFileSync(join(root, path), "utf8")) as Record<string, unknown>;
const oxlint = join(root, "node_modules", ".bin", "oxlint");
const RULES = [
  "typescript/no-floating-promises",
  "typescript/no-misused-promises",
  "typescript/await-thenable",
  "typescript/require-array-sort-compare",
  "typescript/unbound-method",
  "unicorn/no-new-array",
];

function lint(args: readonly string[]): { status: number | null; output: string } {
  const run = spawnSync(oxlint, ["--type-aware", "--deny-warnings", "-c", join(root, ".oxlintrc.json"), ...args], {
    cwd: root,
    encoding: "utf8",
  });
  return { status: run.status, output: `${run.stdout}${run.stderr}` };
}

describe("req-040 lint-in-check: AC-1 the check runs the linter", () => {
  const pkg = readJson("package.json");
  const scripts = pkg["scripts"] as Record<string, string>;
  const dev = pkg["devDependencies"] as Record<string, string>;

  test("req-040 AC-1 check runs pnpm lint after the secret scan and before the typecheck", () => {
    expect(scripts["check"]).toBe("pnpm secrets && pnpm lint && pnpm typecheck && pnpm test && pnpm mutate");
  });

  test("req-040 AC-1 lint runs oxlint with type-aware rules and fails on warnings", () => {
    expect(scripts["lint"]).toBe("oxlint --type-aware --deny-warnings src");
  });

  test("req-040 AC-1 pins oxlint and oxlint-tsgolint at exact versions", () => {
    expect(dev["oxlint"]).toBe("1.99.0");
    expect(dev["oxlint-tsgolint"]).toBe("7.1.2000");
  });
});

describe("req-040 lint-in-check: AC-2 the config turns on the rules", () => {
  const config = readJson(".oxlintrc.json");

  test("req-040 AC-2 lists the four plugins", () => {
    expect(config["plugins"]).toEqual(["typescript", "unicorn", "oxc", "import"]);
  });

  test("req-040 AC-2 sets the correctness category to error", () => {
    expect(config["categories"]).toEqual({ correctness: "error" });
  });

  test.each(RULES)("req-040 AC-2 sets %s to error", (rule) => {
    expect((config["rules"] as Record<string, unknown>)[rule]).toBe("error");
  });

  test("req-040 AC-2 ignores node_modules, the Stryker sandbox, and reports", () => {
    expect(config["ignorePatterns"]).toEqual(["**/node_modules/**", "**/.stryker-tmp/**", "**/reports/**"]);
  });
});

describe("req-040 lint-in-check: AC-3 the code passes and a floating promise fails", () => {
  test("req-040 AC-3 src exits 0", () => {
    const run = lint(["src"]);
    expect(run.output).not.toMatch(/\b(error|warning)\b.*\(/);
    expect(run.status).toBe(0);
  });

  test("req-040 AC-3 a floating promise outside the repository fails with no-floating-promises", async () => {
    const folder = await mkdtemp(join(tmpdir(), "req-040-"));
    try {
      await writeFile(
        join(folder, "tsconfig.json"),
        JSON.stringify({ compilerOptions: { strict: true, module: "nodenext", target: "esnext", noEmit: true }, include: ["*.ts"] }),
      );
      await writeFile(join(folder, "bad.ts"), "async function save(): Promise<void> {}\nsave();\n");
      const run = lint([join(folder, "bad.ts")]);
      expect(run.status).not.toBe(0);
      expect(run.output).toContain("no-floating-promises");
    } finally {
      await rm(folder, { recursive: true, force: true });
    }
  });

  test("req-040 AC-3 the code holds no lint disable comment", () => {
    const grep = spawnSync("git", ["grep", "-n", "-I", "-e", "oxlint-disable", "-e", "eslint-disable", "--", "src", ":!src/quality-gates/test/test-req-040-lint.test.ts"], {
      cwd: root,
      encoding: "utf8",
    });
    expect(grep.stdout).toBe("");
  });
});
