---
title: "Requirement: REQ-035 - operator-directory-file"
summary: "The domain parses a versioned JSON list of operator ids, and adapters load it from a file that no component writes."
status: "active"
version: "0.10.0"
---
# Requirement: REQ-035 - operator-directory-file

**Feature:** 0000010-operator-identity-and-cost-limits
**Source:** US-034
**Priority:** must-have

## User Story

As an operator, I list operator ids in a JSON file that the system never writes, so that it cannot change its own permissions.

## Functional Requirements

`src/domain/src/operator-directory.ts` exports, through the domain index:

```ts
export const OPERATOR_ID_PATTERN = /^[a-z0-9][a-z0-9._-]{0,63}$/;
export const MAX_OPERATORS = 1000;
export type OperatorDirectoryProblem = {
  readonly code: "bad-json" | "bad-version" | "no-operators" | "too-many" | "bad-id" | "repeated-id";
  readonly detail: string;
};
export type ParsedOperatorDirectory =
  | { readonly kind: "ok"; readonly operators: readonly string[] }
  | { readonly kind: "invalid"; readonly problems: readonly OperatorDirectoryProblem[] };
export function parseOperatorDirectory(text: string): ParsedOperatorDirectory;
```

- The text must parse as a JSON object with `version` equal to 1 and an `operators` array.
- Text that does not parse, or a value that is not an object, gives one `bad-json` problem and nothing else.
- Each other rule adds its own problems, so one call lists every one:
  - `bad-version` when `version` is not the number 1.
  - `no-operators` when `operators` is missing, not an array, or empty.
  - `too-many` when it holds more than 1000 entries.
  - `bad-id` for each entry that is not a string matching `OPERATOR_ID_PATTERN`. The detail names the index.
  - `repeated-id` for each id after its first use. The detail names the index.
- `operators` in an `ok` result keeps the file order.

`src/adapters/src/operator-directory-file.ts` exports, through the adapters index:

```ts
export function loadOperatorDirectory(path: string): Promise<OperatorDirectory>;
```

- It reads the file once with `readFile` as UTF-8 and opens it for reading only.
- An invalid file rejects with an `Error` whose message starts `invalid operator directory:` and lists each problem code and detail.
- A missing file rejects with the `readFile` error.
- The returned directory answers `isOperator` from a set of the parsed ids.

## Acceptance Criteria

- [ ] AC-1: a valid directory parses
  - Given `{"version":1,"operators":["operator-1","op.two_3"]}`
  - When `parseOperatorDirectory` runs
  - Then it returns `ok` with both ids in order
- [ ] AC-2: the parser lists each problem
  - Given bad JSON, a version of 2, an empty list, 1001 ids, an id with a capital letter, and a repeated id
  - When `parseOperatorDirectory` runs on each
  - Then each gives `invalid` with the matching problem codes, and bad JSON gives only `bad-json`
- [ ] AC-3: the file loads and stays unchanged
  - Given a valid file, an invalid file, and a missing path
  - When `loadOperatorDirectory` runs on each
  - Then the valid one answers `isOperator` for listed and unlisted ids, the others reject, and the file bytes and modified time stay the same
