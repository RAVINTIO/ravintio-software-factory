// req-035: loadOperatorDirectory reads the operator directory file and never writes it.
import { mkdtemp, readFile, rm, stat, utimes, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { parseOperatorDirectory } from "@ravintio/domain";
import { loadOperatorDirectory } from "../src/index.ts";

// A fixed past time, so that any later write moves the modified time.
const PAST = new Date("2020-01-01T00:00:00Z");

describe("req-035-operator-directory-file: AC-3 the file loads and stays unchanged", () => {
  let folder: string;

  beforeEach(async () => {
    folder = await mkdtemp(join(tmpdir(), "operator-directory-"));
  });

  afterEach(async () => {
    await rm(folder, { recursive: true, force: true });
  });

  const writeDirectory = async (content: string): Promise<string> => {
    const path = join(folder, "operators.json");
    await writeFile(path, content, "utf8");
    await utimes(path, PAST, PAST);
    return path;
  };

  const snapshot = async (path: string) => ({
    bytes: await readFile(path),
    mtimeMs: (await stat(path)).mtimeMs,
  });

  it("req-035 a valid file answers isOperator for listed and unlisted ids", async () => {
    const path = await writeDirectory('{"version":1,"operators":["operator-1","op.two_3"]}\n');
    const before = await snapshot(path);

    const directory = await loadOperatorDirectory(path);

    expect(await directory.isOperator("operator-1")).toBe(true);
    expect(await directory.isOperator("op.two_3")).toBe(true);
    expect(await directory.isOperator("operator-2")).toBe(false);
    expect(await directory.isOperator("OPERATOR-1")).toBe(false);
    expect(await directory.isOperator("")).toBe(false);
    expect(await snapshot(path)).toEqual(before);
  });

  it("req-035 an invalid file rejects with each problem and stays unchanged", async () => {
    const path = await writeDirectory('{"version":2,"operators":["alpha","Bravo","alpha"]}\n');
    const before = await snapshot(path);

    const error: unknown = await loadOperatorDirectory(path).then(
      () => undefined,
      (reason: unknown) => reason,
    );

    expect(error).toBeInstanceOf(Error);
    const { message } = error as Error;
    expect(message.startsWith("invalid operator directory:")).toBe(true);
    expect(message).toContain("bad-version");
    expect(message).toContain("bad-id");
    expect(message).toContain("repeated-id");
    const parsed = parseOperatorDirectory(before.bytes.toString("utf8"));
    if (parsed.kind !== "invalid") {
      throw new Error("expected the fixture to be invalid");
    }
    for (const problem of parsed.problems) {
      expect(message).toContain(problem.detail);
    }
    expect(await snapshot(path)).toEqual(before);
  });

  it("req-035 a missing path rejects with the readFile error and creates no file", async () => {
    const path = join(folder, "missing.json");

    await expect(loadOperatorDirectory(path)).rejects.toMatchObject({ code: "ENOENT" });
    await expect(stat(path)).rejects.toMatchObject({ code: "ENOENT" });
  });
});
