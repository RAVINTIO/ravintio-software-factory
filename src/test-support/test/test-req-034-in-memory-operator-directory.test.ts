import { describe, expect, it } from "vitest";
import { InMemoryOperatorDirectory, fakeDependencies } from "../src/index.ts";

describe("req-034-operator-directory-check: InMemoryOperatorDirectory", () => {
  it("lists the ids it was built from and no other id", async () => {
    const directory = new InMemoryOperatorDirectory(["operator-1", "operator-2"]);

    await expect(directory.isOperator("operator-1")).resolves.toBe(true);
    await expect(directory.isOperator("operator-2")).resolves.toBe(true);
    await expect(directory.isOperator("operator-3")).resolves.toBe(false);
  });

  it.each([" operator-1", "operator-1 ", "Operator-1", "OPERATOR-1", ""])("matches exactly, so %j is unlisted", async (id) => {
    const directory = new InMemoryOperatorDirectory(["operator-1"]);

    await expect(directory.isOperator(id)).resolves.toBe(false);
  });

  it("lists operator-1 only in the default fake dependencies", async () => {
    const { operators } = fakeDependencies();

    await expect(operators.isOperator("operator-1")).resolves.toBe(true);
    await expect(operators.isOperator("operator-2")).resolves.toBe(false);
  });
});
