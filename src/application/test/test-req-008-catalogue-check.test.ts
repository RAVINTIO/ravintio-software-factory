// REGRESSION-CANDIDATE: covers the catalogue:check command, its output lines, and exit codes
import { spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { checkCatalogueText } from "@ravintio/application";
import { EXAMPLE_CATALOGUE_PATH, exampleCatalogueText } from "@ravintio/test-support";

const packageRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const fixture = EXAMPLE_CATALOGUE_PATH;

describe("req-008-catalogue-check: checkCatalogueText", () => {
  it("returns exit code 0 and one ok line for the example catalogue", () => {
    const result = checkCatalogueText(exampleCatalogueText());
    expect(result).toEqual({ exitCode: 0, lines: ["ok: catalogue version 1 with 3 entries"] });
  });

  it("returns exit code 1 and one line per error for a broken catalogue", () => {
    const result = checkCatalogueText(JSON.stringify({ version: 0, entries: "none" }));
    expect(result.exitCode).toBe(1);
    expect(result.lines).toEqual(["invalid-version: version", "invalid-list: entries"]);
  });

  it("returns exit code 1 with a parse line for text that is not JSON", () => {
    const result = checkCatalogueText("{ not json");
    expect(result).toEqual({ exitCode: 1, lines: ["invalid-json: the file is not valid JSON"] });
  });
});

describe("req-008-catalogue-check: command", () => {
  const run = (...args: string[]) =>
    spawnSync(process.execPath, ["src/catalogue-check.ts", ...args], { cwd: packageRoot, encoding: "utf8" });

  it("exits 0 for the example catalogue", () => {
    const result = run(fixture);
    expect(result.status).toBe(0);
    expect(result.stdout.trim()).toBe("ok: catalogue version 1 with 3 entries");
  });

  it("exits 1 for a broken catalogue file", () => {
    const dir = mkdtempSync(join(tmpdir(), "catalogue-"));
    const file = join(dir, "broken.json");
    writeFileSync(file, JSON.stringify({ version: 1, entries: [{}] }));
    const result = run(file);
    expect(result.status).toBe(1);
    expect(result.stdout).toContain("missing-field: entries[0].id");
  });

  it("exits 1 with a usage line when no file is given", () => {
    const result = run();
    expect(result.status).toBe(1);
    expect(result.stdout.trim()).toBe("usage: catalogue:check {file}");
  });

  it("exits 1 when the file does not exist", () => {
    const result = run(join(tmpdir(), "no-such-catalogue.json"));
    expect(result.status).toBe(1);
    expect(result.stdout.trim()).toBe("unreadable: the file cannot be read");
  });
});
