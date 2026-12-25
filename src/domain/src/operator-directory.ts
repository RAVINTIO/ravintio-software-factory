export const OPERATOR_ID_PATTERN = /^[a-z0-9][a-z0-9._-]{0,63}$/;
export const MAX_OPERATORS = 1000;

export type OperatorDirectoryProblem = {
  readonly code: "bad-json" | "bad-version" | "no-operators" | "too-many" | "bad-id" | "repeated-id";
  readonly detail: string;
};

export type ParsedOperatorDirectory =
  | { readonly kind: "ok"; readonly operators: readonly string[] }
  | { readonly kind: "invalid"; readonly problems: readonly OperatorDirectoryProblem[] };

export function parseOperatorDirectory(text: string): ParsedOperatorDirectory {
  const value = parseObject(text);
  if (value === undefined) {
    return { kind: "invalid", problems: [{ code: "bad-json", detail: "the text is not a JSON object" }] };
  }
  const problems: OperatorDirectoryProblem[] = [];
  if (value["version"] !== 1) {
    problems.push({ code: "bad-version", detail: "version must be the number 1" });
  }
  const entries = value["operators"];
  const operators: string[] = [];
  if (!Array.isArray(entries) || entries.length === 0) {
    problems.push({ code: "no-operators", detail: "operators must be a non-empty array" });
  } else {
    if (entries.length > MAX_OPERATORS) {
      problems.push({ code: "too-many", detail: `operators holds more than ${MAX_OPERATORS} entries` });
    }
    const seen = new Set<string>();
    entries.forEach((entry: unknown, index) => {
      if (typeof entry !== "string" || !OPERATOR_ID_PATTERN.test(entry)) {
        problems.push({ code: "bad-id", detail: `operators[${index}] is not a valid operator id` });
      } else if (seen.has(entry)) {
        problems.push({ code: "repeated-id", detail: `operators[${index}] repeats an earlier id` });
      } else {
        seen.add(entry);
        operators.push(entry);
      }
    });
  }
  return problems.length === 0 ? { kind: "ok", operators } : { kind: "invalid", problems };
}

function parseObject(text: string): Record<string, unknown> | undefined {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    return undefined;
  }
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : undefined;
}
