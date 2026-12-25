import { readFile } from "node:fs/promises";
import type { OperatorDirectory } from "@ravintio/application";
import { parseOperatorDirectory } from "@ravintio/domain";

export async function loadOperatorDirectory(path: string): Promise<OperatorDirectory> {
  const parsed = parseOperatorDirectory(await readFile(path, "utf8"));
  if (parsed.kind === "invalid") {
    const problems = parsed.problems.map((problem) => `${problem.code}: ${problem.detail}`);
    throw new Error(`invalid operator directory: ${problems.join("; ")}`);
  }
  const operators = new Set(parsed.operators);
  return { isOperator: async (actorId) => operators.has(actorId) };
}
