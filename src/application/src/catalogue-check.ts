import { readFileSync } from "node:fs";
import { parseCatalogue, type CatalogueError } from "@ravintio/domain";

export interface CatalogueCheck {
  readonly exitCode: 0 | 1;
  readonly lines: string[];
}

export function checkCatalogueText(text: string): CatalogueCheck {
  const parsed = readJson(text);
  if (parsed === undefined) {
    return { exitCode: 1, lines: ["invalid-json: the file is not valid JSON"] };
  }
  const result = parseCatalogue(parsed.value);
  if (result.kind === "invalid") {
    return { exitCode: 1, lines: result.errors.map(formatError) };
  }
  const { version, entries } = result.catalogue;
  return { exitCode: 0, lines: [`ok: catalogue version ${version} with ${entries.length} entries`] };
}

function readJson(text: string): { readonly value: unknown } | undefined {
  try {
    return { value: JSON.parse(text) };
  } catch {
    return undefined;
  }
}

function formatError(error: CatalogueError): string {
  return `${error.code}: ${error.path}`;
}

function readText(file: string): string | undefined {
  try {
    return readFileSync(file, "utf8");
  } catch {
    return undefined;
  }
}

function main(args: readonly string[]): void {
  const file = args[0];
  if (file === undefined) {
    console.log("usage: catalogue:check {file}");
    process.exitCode = 1;
    return;
  }
  const text = readText(file);
  if (text === undefined) {
    console.log("unreadable: the file cannot be read");
    process.exitCode = 1;
    return;
  }
  const result = checkCatalogueText(text);
  for (const line of result.lines) {
    console.log(line);
  }
  process.exitCode = result.exitCode;
}

if (import.meta.main) {
  main(process.argv.slice(2));
}
