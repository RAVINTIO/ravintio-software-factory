import type { OperatorDirectory } from "@ravintio/application";

export class InMemoryOperatorDirectory implements OperatorDirectory {
  private readonly ids: ReadonlySet<string>;

  constructor(ids: readonly string[]) {
    this.ids = new Set(ids);
  }

  async isOperator(actorId: string): Promise<boolean> {
    return this.ids.has(actorId);
  }
}
