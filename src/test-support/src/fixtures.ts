import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

// Absolute path, so tests in a mutation sandbox still find the file.
export const EXAMPLE_CATALOGUE_PATH = fileURLToPath(
  new URL("../fixtures/coverage-catalogue.example.json", import.meta.url),
);

export function exampleCatalogueText(): string {
  return readFileSync(EXAMPLE_CATALOGUE_PATH, "utf8");
}
