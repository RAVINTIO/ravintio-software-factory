import type { ModelProvider, ModelRequest, ModelResponse } from "@ravintio/application";

export class ScriptedModelProvider implements ModelProvider {
  readonly name = "scripted";
  readonly requests: ModelRequest[] = [];
  private readonly responses: ModelResponse[] = [];

  queue(response: ModelResponse): void {
    this.responses.push(response);
  }

  async complete(request: ModelRequest): Promise<ModelResponse> {
    this.requests.push(structuredClone(request));
    return (
      this.responses.shift() ?? { kind: "failed", category: "provider-error", detail: "no scripted response queued" }
    );
  }
}
