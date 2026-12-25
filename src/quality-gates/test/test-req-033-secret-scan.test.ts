// REGRESSION-CANDIDATE: covers the repository secret scan, tagged for human review
import { execFileSync, spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, test } from "vitest";

const root = fileURLToPath(new URL("../../../", import.meta.url));
const required = process.env.REQUIRE_GITLEAKS === "1";

function hasGitleaks(): boolean {
  try {
    execFileSync("gitleaks", ["version"], { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
}

const present = hasGitleaks();

const folders: string[] = [];

afterEach(async () => {
  for (const folder of folders.splice(0)) {
    await rm(folder, { recursive: true, force: true });
  }
});

async function scratch(): Promise<string> {
  const folder = await mkdtemp(join(tmpdir(), "req-033-"));
  folders.push(folder);
  return folder;
}

async function scan(file: string, content: string) {
  const repo = await scratch();
  const report = join(await scratch(), "r.json");
  const git = (...args: string[]) =>
    execFileSync("git", ["-C", repo, ...args], { stdio: "ignore" });
  git("init");
  git("config", "user.name", "test");
  git("config", "user.email", "test@example.invalid");
  git("config", "commit.gpgsign", "false");
  git("config", "core.hooksPath", "/dev/null");
  await writeFile(join(repo, file), content);
  git("add", file);
  git("commit", "-m", "add file");
  const run = spawnSync(
    "gitleaks",
    [
      "git",
      "--no-banner",
      "--redact",
      "--config",
      join(root, ".gitleaks.toml"),
      "--report-format",
      "json",
      "--report-path",
      report,
      repo,
    ],
    { encoding: "utf8" },
  );
  const findings: { RuleID: string }[] = existsSync(report)
    ? JSON.parse(readFileSync(report, "utf8"))
    : [];
  return { status: run.status, rules: findings.map((f) => f.RuleID) };
}

// Letters and digits alternate, so no rule stopword can occur by chance.
function plantedValue(): string {
  const letters = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ";
  const digits = "0123456789";
  return Array.from(randomBytes(32), (byte, i) => {
    const alphabet = i % 2 === 0 ? letters : digits;
    return alphabet[byte % alphabet.length];
  }).join("");
}

describe.runIf(!present && required)("req-033-secret-scan: gitleaks", () => {
  test("is on PATH when REQUIRE_GITLEAKS is 1", () => {
    expect.fail("gitleaks is not on PATH and REQUIRE_GITLEAKS=1");
  });
});

describe.skipIf(!present)("req-033-secret-scan: scan", () => {
  test("AC-1: a planted key fails the scan", async () => {
    const result = await scan(
      "config.js",
      `const api_key = "${plantedValue()}";\n`,
    );

    expect(result).toEqual({ status: 1, rules: ["generic-api-key"] });
  });

  test("AC-2: a clean file passes", async () => {
    const result = await scan("main.js", "export const port = 8080;\n");

    expect(result).toEqual({ status: 0, rules: [] });
  });

  test("AC-2: test fixtures pass", async () => {
    const result = await scan(
      "fixture.js",
      'const apiKey = "test-key";\nconst token = "test-token";\n',
    );

    expect(result).toEqual({ status: 0, rules: [] });
  });
});

describe("req-033-secret-scan: check and CI", () => {
  const read = (path: string) => readFileSync(join(root, path), "utf8");

  test("AC-3: check runs the secrets script first", () => {
    const { scripts } = JSON.parse(read("package.json"));

    expect(scripts.secrets).toBe(
      "gitleaks git --no-banner --redact --config .gitleaks.toml",
    );
    expect(scripts.check).toMatch(/^pnpm secrets && /);
  });

  test("AC-3: CI installs gitleaks and scans the full history", () => {
    const ci = read(".github/workflows/ci.yml");

    expect(ci).toContain("fetch-depth: 0");
    expect(ci).toContain("go install github.com/zricethezav/gitleaks/v8@v8.30.1");
    expect(ci).toContain("GITHUB_PATH");
    expect(ci).toContain('REQUIRE_GITLEAKS: "1"');
    expect(ci.indexOf("gitleaks/v8@v8.30.1")).toBeLessThan(
      ci.indexOf("pnpm install"),
    );
  });
});
