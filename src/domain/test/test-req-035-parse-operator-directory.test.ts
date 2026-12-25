import { describe, expect, it } from "vitest";
import { MAX_OPERATORS, OPERATOR_ID_PATTERN, parseOperatorDirectory } from "../src/index.ts";

const directory = (operators: unknown, version: unknown = 1): string =>
  JSON.stringify({ version, operators });

const distinctIds = (count: number): string[] =>
  Array.from({ length: count }, (_unused, index) => `operator-${index}`);

function problemsOf(text: string): readonly { readonly code: string; readonly detail: string }[] {
  const parsed = parseOperatorDirectory(text);
  if (parsed.kind !== "invalid") {
    throw new Error(`expected invalid, got ${parsed.kind}`);
  }
  return parsed.problems;
}

const codesOf = (text: string): string[] => problemsOf(text).map((problem) => problem.code).sort();

describe("req-035-operator-directory-file: AC-1 a valid directory parses", () => {
  it("req-035 returns ok with both ids in order", () => {
    expect(parseOperatorDirectory('{"version":1,"operators":["operator-1","op.two_3"]}')).toEqual({
      kind: "ok",
      operators: ["operator-1", "op.two_3"],
    });
  });

  it("req-035 keeps the file order and does not sort", () => {
    expect(parseOperatorDirectory(directory(["zed", "alpha", "mid"]))).toEqual({
      kind: "ok",
      operators: ["zed", "alpha", "mid"],
    });
  });

  it.each([
    ["one character", "a"],
    ["a leading digit", "7"],
    ["64 characters", "a".repeat(64)],
    ["every allowed punctuation mark", "a.b_c-d"],
  ])("req-035 accepts an id of %s", (_label, id) => {
    expect(parseOperatorDirectory(directory([id]))).toEqual({ kind: "ok", operators: [id] });
  });

  it("req-035 accepts exactly 1000 operators", () => {
    const ids = distinctIds(1000);

    expect(MAX_OPERATORS).toBe(1000);
    expect(parseOperatorDirectory(directory(ids))).toEqual({ kind: "ok", operators: ids });
  });

  it("req-035 the id pattern is the documented one", () => {
    expect(OPERATOR_ID_PATTERN.source).toBe("^[a-z0-9][a-z0-9._-]{0,63}$");
    expect(OPERATOR_ID_PATTERN.flags).toBe("");
  });
});

describe("req-035-operator-directory-file: AC-2 the parser lists each problem", () => {
  it.each([
    ["text that does not parse", "{not json"],
    ["an empty string", ""],
    ["an array", "[]"],
    ["null", "null"],
    ["a number", "1"],
    ["a string", '"operators"'],
    ["a boolean", "true"],
  ])("req-035 %s gives only bad-json", (_label, text) => {
    expect(codesOf(text)).toEqual(["bad-json"]);
    expect(problemsOf(text)[0]?.detail).not.toBe("");
  });

  it.each([
    ["the number 2", directory(["operator-1"], 2)],
    ["the string 1", directory(["operator-1"], "1")],
    ["missing", JSON.stringify({ operators: ["operator-1"] })],
  ])("req-035 a version that is %s gives bad-version", (_label, text) => {
    expect(codesOf(text)).toEqual(["bad-version"]);
    expect(problemsOf(text)[0]?.detail).not.toBe("");
  });

  it.each([
    ["missing", JSON.stringify({ version: 1 })],
    ["null", directory(null)],
    ["a string", directory("operator-1")],
    ["an object", directory({ length: 1, 0: "operator-1" })],
    ["empty", directory([])],
  ])("req-035 an operators value that is %s gives no-operators", (_label, text) => {
    expect(codesOf(text)).toEqual(["no-operators"]);
    expect(problemsOf(text)[0]?.detail).not.toBe("");
  });

  it("req-035 1001 operators give only too-many", () => {
    const text = directory(distinctIds(1001));

    expect(codesOf(text)).toEqual(["too-many"]);
    expect(problemsOf(text)[0]?.detail).not.toBe("");
  });

  it.each([
    ["has a capital letter", "Operator"],
    ["has a capital letter inside", "opErator"],
    ["is 65 characters", "a".repeat(65)],
    ["starts with a dot", ".operator"],
    ["starts with a hyphen", "-operator"],
    ["starts with an underscore", "_operator"],
    ["holds a space", "op erator"],
    ["is empty", ""],
    ["is a number", 5],
    ["is null", null],
    ["is an array that prints as a valid id", ["operator"]],
  ])("req-035 an id that %s gives bad-id", (_label, id) => {
    expect(codesOf(directory([id]))).toEqual(["bad-id"]);
  });

  it("req-035 each bad id is its own problem and names its index", () => {
    const problems = problemsOf(directory(["alpha", "Bravo", "charlie", "Delta"]));

    expect(problems.map((problem) => problem.code)).toEqual(["bad-id", "bad-id"]);
    expect(problems[0]?.detail).toMatch(/\b1\b/);
    expect(problems[1]?.detail).toMatch(/\b3\b/);
  });

  it("req-035 each use of an id after the first is a repeated-id that names its index", () => {
    const problems = problemsOf(directory(["alpha", "bravo", "alpha", "charlie", "alpha"]));

    expect(problems.map((problem) => problem.code)).toEqual(["repeated-id", "repeated-id"]);
    expect(problems[0]?.detail).toMatch(/\b2\b/);
    expect(problems[1]?.detail).toMatch(/\b4\b/);
  });

  it("req-035 one call lists a bad version, a bad id and a repeated id together", () => {
    const text = directory(["alpha", "Bravo", "alpha"], 2);

    expect(codesOf(text)).toEqual(["bad-id", "bad-version", "repeated-id"]);
  });

  it("req-035 one call lists a bad version with no operators", () => {
    expect(codesOf(directory([], 2))).toEqual(["bad-version", "no-operators"]);
  });

  it("req-035 too-many does not hide a bad id or a repeated id", () => {
    const text = directory([...distinctIds(999), "Bravo", "operator-0"]);

    expect(codesOf(text)).toEqual(["bad-id", "repeated-id", "too-many"]);
  });
});
