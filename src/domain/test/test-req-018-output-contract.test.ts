// REGRESSION-CANDIDATE: covers the pure output check naming every error with its path, the error order, frozen valid values, and the output policy outcomes accepted, refused, malformed, incomplete and overconfident, tagged for human review
import { describe, expect, it } from "vitest";
import {
  OUTPUT_ERROR_CODES,
  checkOutput,
  checkOutputPolicy,
  type OutputSchema,
  type PromptDefinition,
} from "../src/index.ts";

const SCHEMA: OutputSchema = {
  properties: {
    summary: { type: "string", maxLength: 10 },
    refused: { type: "boolean" },
    files: { type: "integer", minimum: 0, maximum: 5 },
  },
  required: ["summary", "refused", "files"],
};

const PROMPT_SCHEMA: OutputSchema = {
  properties: {
    summary: { type: "string", maxLength: 10 },
    refused: { type: "boolean" },
    confidence: { type: "number", minimum: 0, maximum: 1 },
  },
  required: ["summary", "refused", "confidence"],
};

const PROMPT: PromptDefinition = {
  id: "test-prompt",
  version: "1",
  instructions: "test-model instructions",
  roles: ["triage"],
  output: PROMPT_SCHEMA,
  refusalField: "refused",
  confidence: { field: "confidence", max: 0.9 },
  limits: { maxInputChars: 1000, maxOutputTokens: 100, timeoutMs: 1000 },
};

describe("req-018 output-contract", () => {
  describe("AC-1: bad output names each error", () => {
    it("names missing, too-long, above-maximum and extra-field errors in order", () => {
      const result = checkOutput(SCHEMA, '{"summary":"far too long a text","files":9,"extra":1}');
      expect(result).toEqual({
        kind: "invalid",
        errors: [
          { code: "missing-field", path: "refused" },
          { code: "too-long", path: "summary" },
          { code: "above-maximum", path: "files" },
          { code: "extra-field", path: "extra" },
        ],
      });
    });

    it("exports the error code list", () => {
      expect(OUTPUT_ERROR_CODES).toEqual([
        "not-json", "not-object", "missing-field", "extra-field", "wrong-type",
        "too-long", "not-in-enum", "below-minimum", "above-maximum", "too-many-items",
      ]);
      expect(Object.isFrozen(OUTPUT_ERROR_CODES)).toBe(true);
    });

    it("orders missing fields in required order, then keys in text order", () => {
      const result = checkOutput(SCHEMA, '{"zeta":1,"alpha":2}');
      expect(result).toEqual({
        kind: "invalid",
        errors: [
          { code: "missing-field", path: "summary" },
          { code: "missing-field", path: "refused" },
          { code: "missing-field", path: "files" },
          { code: "extra-field", path: "zeta" },
          { code: "extra-field", path: "alpha" },
        ],
      });
    });

    it("names wrong-type, not-in-enum, below-minimum and non-integer values", () => {
      const schema: OutputSchema = {
        properties: {
          kind: { type: "string", enum: ["a", "b"] },
          score: { type: "number", minimum: 1 },
          count: { type: "integer" },
          flag: { type: "boolean" },
          name: { type: "string" },
        },
        required: [],
      };
      const result = checkOutput(schema, '{"kind":"c","score":0,"count":1.5,"flag":"yes","name":3}');
      expect(result).toEqual({
        kind: "invalid",
        errors: [
          { code: "not-in-enum", path: "kind" },
          { code: "below-minimum", path: "score" },
          { code: "wrong-type", path: "count" },
          { code: "wrong-type", path: "flag" },
          { code: "wrong-type", path: "name" },
        ],
      });
    });

    it("checks string-array size, item types and item lengths with indexed paths", () => {
      const schema: OutputSchema = {
        properties: { tags: { type: "string-array", maxItems: 2, maxLength: 3 }, other: { type: "string-array" } },
        required: [],
      };
      const result = checkOutput(schema, '{"tags":["ok",5,"toolong"],"other":"x"}');
      expect(result).toEqual({
        kind: "invalid",
        errors: [
          { code: "too-many-items", path: "tags" },
          { code: "wrong-type", path: "tags[1]" },
          { code: "too-long", path: "tags[2]" },
          { code: "wrong-type", path: "other" },
        ],
      });
    });

    it("returns a frozen copy with frozen arrays for a valid object", () => {
      const schema: OutputSchema = {
        properties: { tags: { type: "string-array" }, n: { type: "number" } },
        required: ["tags"],
      };
      const result = checkOutput(schema, '{"tags":["a","b"],"n":1.5}');
      expect(result.kind).toBe("valid");
      if (result.kind !== "valid") return;
      expect(result.value).toEqual({ tags: ["a", "b"], n: 1.5 });
      expect(Object.isFrozen(result.value)).toBe(true);
      expect(Object.isFrozen(result.value["tags"])).toBe(true);
    });
  });

  describe("AC-2: text that is not one object fails", () => {
    it("gives not-json for text that is not JSON", () => {
      expect(checkOutput(SCHEMA, "not json")).toEqual({
        kind: "invalid",
        errors: [{ code: "not-json", path: "" }],
      });
    });

    it("gives not-object for an array and for null", () => {
      expect(checkOutput(SCHEMA, "[1]")).toEqual({
        kind: "invalid",
        errors: [{ code: "not-object", path: "" }],
      });
      expect(checkOutput(SCHEMA, "null")).toEqual({
        kind: "invalid",
        errors: [{ code: "not-object", path: "" }],
      });
    });

    it("gives not-json for a fenced code block holding a valid object", () => {
      const fenced = '```json\n{"summary":"ok","refused":false,"files":1}\n```';
      expect(checkOutput(SCHEMA, fenced)).toEqual({
        kind: "invalid",
        errors: [{ code: "not-json", path: "" }],
      });
    });
  });

  describe("AC-3: the policy names each outcome", () => {
    it("accepts a valid object", () => {
      const verdict = checkOutputPolicy(PROMPT, '{"summary":"ok","refused":false,"confidence":0.5}');
      expect(verdict).toEqual({
        kind: "accepted",
        value: { summary: "ok", refused: false, confidence: 0.5 },
      });
    });

    it("gives refused when the refusal field is true", () => {
      expect(checkOutputPolicy(PROMPT, '{"summary":"no","refused":true,"confidence":0.5}')).toEqual({
        kind: "refused",
      });
    });

    it("rejects confidence above the cap as overconfident with no errors", () => {
      expect(checkOutputPolicy(PROMPT, '{"summary":"ok","refused":false,"confidence":0.95}')).toEqual({
        kind: "rejected",
        reason: "overconfident",
        errors: [],
      });
    });

    it("accepts confidence equal to the cap", () => {
      expect(checkOutputPolicy(PROMPT, '{"summary":"ok","refused":false,"confidence":0.9}').kind).toBe("accepted");
    });

    it("rejects an object missing a field as incomplete", () => {
      expect(checkOutputPolicy(PROMPT, '{"summary":"ok","refused":false}')).toEqual({
        kind: "rejected",
        reason: "incomplete",
        errors: [{ code: "missing-field", path: "confidence" }],
      });
    });

    it("rejects any other invalid check as malformed", () => {
      expect(checkOutputPolicy(PROMPT, "not json")).toEqual({
        kind: "rejected",
        reason: "malformed",
        errors: [{ code: "not-json", path: "" }],
      });
      expect(checkOutputPolicy(PROMPT, '{"summary":"ok","refused":false,"confidence":0.5,"x":1}')).toEqual({
        kind: "rejected",
        reason: "malformed",
        errors: [{ code: "extra-field", path: "x" }],
      });
    });
  });

  describe("boundaries and kinds", () => {
    const strict = (properties: OutputSchema["properties"]): OutputSchema => ({
      properties,
      required: Object.keys(properties),
    });

    it("accepts a string of exactly maxLength", () => {
      const result = checkOutput(strict({ s: { type: "string", maxLength: 3 } }), '{"s":"abc"}');
      expect(result).toEqual({ kind: "valid", value: { s: "abc" } });
    });

    it("accepts numbers exactly at minimum and maximum", () => {
      const schema = strict({ n: { type: "number", minimum: 1, maximum: 5 } });
      expect(checkOutput(schema, '{"n":1}').kind).toBe("valid");
      expect(checkOutput(schema, '{"n":5}').kind).toBe("valid");
    });

    it("names below-minimum for a value under the minimum", () => {
      const schema = strict({ n: { type: "number", minimum: 1 } });
      expect(checkOutput(schema, '{"n":0}')).toEqual({
        kind: "invalid",
        errors: [{ code: "below-minimum", path: "n" }],
      });
    });

    it("names wrong-type for a non-number or non-finite value in an unbounded number field", () => {
      const schema = strict({ n: { type: "number" } });
      const wrong = { kind: "invalid", errors: [{ code: "wrong-type", path: "n" }] };
      expect(checkOutput(schema, '{"n":"abc"}')).toEqual(wrong);
      expect(checkOutput(schema, '{"n":1e999}')).toEqual(wrong);
    });

    it("names wrong-type for a non-integer in an integer field", () => {
      const schema = strict({ n: { type: "integer" } });
      expect(checkOutput(schema, '{"n":1.5}')).toEqual({
        kind: "invalid",
        errors: [{ code: "wrong-type", path: "n" }],
      });
    });

    it("accepts an array of exactly maxItems and one under it", () => {
      const schema = strict({ a: { type: "string-array", maxItems: 2 } });
      expect(checkOutput(schema, '{"a":["x","y"]}').kind).toBe("valid");
      expect(checkOutput(schema, '{"a":["x"]}').kind).toBe("valid");
    });

    it("names too-many-items for an array over maxItems", () => {
      const schema = strict({ a: { type: "string-array", maxItems: 2 } });
      expect(checkOutput(schema, '{"a":["x","y","z"]}')).toEqual({
        kind: "invalid",
        errors: [{ code: "too-many-items", path: "a" }],
      });
    });

    it("accepts an array item of exactly maxLength", () => {
      const schema = strict({ a: { type: "string-array", maxLength: 2 } });
      expect(checkOutput(schema, '{"a":["ab"]}')).toEqual({ kind: "valid", value: { a: ["ab"] } });
    });

    it("names text that is a JSON scalar as not-object", () => {
      const schema: OutputSchema = { properties: {}, required: [] };
      for (const text of ["5", '"s"', "true"]) {
        expect(checkOutput(schema, text)).toEqual({
          kind: "invalid",
          errors: [{ code: "not-object", path: "" }],
        });
      }
    });

    it("policy: missing plus another error is malformed, not incomplete", () => {
      const verdict = checkOutputPolicy(PROMPT, '{"summary":"ok","confidence":0.5,"x":1}');
      expect(verdict).toEqual({
        kind: "rejected",
        reason: "malformed",
        errors: [
          { code: "missing-field", path: "refused" },
          { code: "extra-field", path: "x" },
        ],
      });
    });

    it("policy: a prompt without a confidence rule accepts any confidence value", () => {
      const { confidence: _omit, ...noConfidence } = PROMPT;
      const verdict = checkOutputPolicy(noConfidence, '{"summary":"ok","refused":false,"confidence":0.95}');
      expect(verdict).toEqual({ kind: "accepted", value: { summary: "ok", refused: false, confidence: 0.95 } });
    });

    it("policy: a confidence field that is not a number is never overconfident", () => {
      const prompt: PromptDefinition = {
        ...PROMPT,
        output: {
          properties: { refused: { type: "boolean" }, confidence: { type: "string" } },
          required: ["refused", "confidence"],
        },
      };
      expect(checkOutputPolicy(prompt, '{"refused":false,"confidence":"1"}').kind).toBe("accepted");
    });

    it("policy: confidence exactly at the max is accepted", () => {
      expect(checkOutputPolicy(PROMPT, '{"summary":"ok","refused":false,"confidence":0.9}').kind).toBe("accepted");
    });
  });
});
