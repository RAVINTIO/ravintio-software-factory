import type { Role } from "./states.ts";

/** Schema for one output field. */
export type FieldSchema =
  | { readonly type: "string"; readonly maxLength?: number; readonly enum?: readonly string[] }
  | { readonly type: "number" | "integer"; readonly minimum?: number; readonly maximum?: number }
  | { readonly type: "boolean" }
  | { readonly type: "string-array"; readonly maxItems?: number; readonly maxLength?: number };

export type OutputSchema = {
  readonly properties: Readonly<Record<string, FieldSchema>>;
  readonly required: readonly string[];
};

export type PromptLimits = {
  readonly maxInputChars: number;
  readonly maxOutputTokens: number;
  readonly timeoutMs: number;
};

export type PromptDefinition = {
  readonly id: string;
  readonly version: string;
  readonly instructions: string;
  readonly roles: readonly Role[];
  readonly output: OutputSchema;
  readonly refusalField: string;
  readonly confidence?: { readonly field: string; readonly max: number };
  readonly limits: PromptLimits;
};

export const OUTPUT_ERROR_CODES = Object.freeze([
  "not-json",
  "not-object",
  "missing-field",
  "extra-field",
  "wrong-type",
  "too-long",
  "not-in-enum",
  "below-minimum",
  "above-maximum",
  "too-many-items",
] as const);
export type OutputErrorCode = (typeof OUTPUT_ERROR_CODES)[number];
export type OutputError = { readonly code: OutputErrorCode; readonly path: string };
export type OutputValue = Readonly<Record<string, string | number | boolean | readonly string[]>>;

export type OutputCheck =
  | { readonly kind: "valid"; readonly value: OutputValue }
  | { readonly kind: "invalid"; readonly errors: readonly OutputError[] };

export type OutputRejection = "malformed" | "incomplete" | "overconfident";
export type OutputVerdict =
  | { readonly kind: "accepted"; readonly value: OutputValue }
  | { readonly kind: "refused" }
  | { readonly kind: "rejected"; readonly reason: OutputRejection; readonly errors: readonly OutputError[] };

type FieldValue = string | number | boolean | readonly string[];

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Check one field. Returns its errors and, when clean, the value to keep. */
function checkField(
  name: string,
  schema: FieldSchema,
  value: unknown,
): { readonly errors: OutputError[]; readonly kept?: FieldValue } {
  const errors: OutputError[] = [];
  switch (schema.type) {
    case "string": {
      if (typeof value !== "string") return { errors: [{ code: "wrong-type", path: name }] };
      if (schema.maxLength !== undefined && value.length > schema.maxLength) {
        errors.push({ code: "too-long", path: name });
      }
      if (schema.enum !== undefined && !schema.enum.includes(value)) {
        errors.push({ code: "not-in-enum", path: name });
      }
      return errors.length === 0 ? { errors, kept: value } : { errors };
    }
    case "number":
    case "integer": {
      if (typeof value !== "number" || !Number.isFinite(value)) {
        return { errors: [{ code: "wrong-type", path: name }] };
      }
      if (schema.type === "integer" && !Number.isInteger(value)) {
        return { errors: [{ code: "wrong-type", path: name }] };
      }
      if (schema.minimum !== undefined && value < schema.minimum) {
        errors.push({ code: "below-minimum", path: name });
      }
      if (schema.maximum !== undefined && value > schema.maximum) {
        errors.push({ code: "above-maximum", path: name });
      }
      return errors.length === 0 ? { errors, kept: value } : { errors };
    }
    case "boolean": {
      if (typeof value !== "boolean") return { errors: [{ code: "wrong-type", path: name }] };
      return { errors, kept: value };
    }
    case "string-array": {
      if (!Array.isArray(value)) return { errors: [{ code: "wrong-type", path: name }] };
      const items: unknown[] = value;
      if (schema.maxItems !== undefined && items.length > schema.maxItems) {
        errors.push({ code: "too-many-items", path: name });
      }
      const kept: string[] = [];
      items.forEach((item, index) => {
        if (typeof item !== "string") {
          errors.push({ code: "wrong-type", path: `${name}[${index}]` });
          return;
        }
        if (schema.maxLength !== undefined && item.length > schema.maxLength) {
          errors.push({ code: "too-long", path: `${name}[${index}]` });
          return;
        }
        kept.push(item);
      });
      return errors.length === 0 ? { errors, kept: Object.freeze(kept) } : { errors };
    }
  }
}

/** Check model output text against a schema. Names every error with its path. */
export function checkOutput(schema: OutputSchema, text: string): OutputCheck {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { kind: "invalid", errors: [{ code: "not-json", path: "" }] };
  }
  if (!isPlainObject(parsed)) {
    return { kind: "invalid", errors: [{ code: "not-object", path: "" }] };
  }
  const errors: OutputError[] = [];
  for (const name of schema.required) {
    if (!Object.hasOwn(parsed, name)) errors.push({ code: "missing-field", path: name });
  }
  const copy: Record<string, FieldValue> = {};
  for (const key of Object.keys(parsed)) {
    const field = Object.hasOwn(schema.properties, key) ? schema.properties[key] : undefined;
    if (field === undefined) {
      errors.push({ code: "extra-field", path: key });
      continue;
    }
    const result = checkField(key, field, parsed[key]);
    errors.push(...result.errors);
    if (result.kept !== undefined) copy[key] = result.kept;
  }
  if (errors.length > 0) return { kind: "invalid", errors };
  return { kind: "valid", value: Object.freeze(copy) };
}

/** Turn a checked output into one policy outcome for a prompt. */
export function checkOutputPolicy(prompt: PromptDefinition, text: string): OutputVerdict {
  const check = checkOutput(prompt.output, text);
  if (check.kind === "invalid") {
    const incomplete = check.errors.every((error) => error.code === "missing-field");
    return { kind: "rejected", reason: incomplete ? "incomplete" : "malformed", errors: check.errors };
  }
  if (check.value[prompt.refusalField] === true) return { kind: "refused" };
  if (prompt.confidence !== undefined) {
    const confidence = check.value[prompt.confidence.field];
    if (typeof confidence === "number" && confidence > prompt.confidence.max) {
      return { kind: "rejected", reason: "overconfident", errors: [] };
    }
  }
  return { kind: "accepted", value: check.value };
}
