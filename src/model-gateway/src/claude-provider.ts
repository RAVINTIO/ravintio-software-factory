import Anthropic, {
  APIConnectionError,
  APIConnectionTimeoutError,
  APIError,
  AuthenticationError,
  BadRequestError,
  PermissionDeniedError,
  RateLimitError,
} from "@anthropic-ai/sdk";
import type { ModelFailureCategory, ModelProvider, ModelRequest, ModelResponse } from "@ravintio/application";

export type ClaudeModelProviderOptions = {
  readonly apiKey: string;
  readonly baseURL?: string;
};

function failed(category: ModelFailureCategory, detail: string): ModelResponse {
  return { kind: "failed", category, detail };
}

function mapError(error: unknown): ModelResponse {
  if (!(error instanceof APIError)) {
    const name = error instanceof Error ? error.constructor.name : typeof error;
    return failed("provider-error", name);
  }
  const name = error.constructor.name;
  const status = error.status;
  const detail = status === undefined ? name : `${name} ${status}`;
  if (error instanceof APIConnectionTimeoutError) return failed("timeout", detail);
  if (error instanceof APIConnectionError) return failed("network", detail);
  if (error instanceof RateLimitError) return failed("rate-limited", detail);
  if (error instanceof AuthenticationError || error instanceof PermissionDeniedError) return failed("auth", detail);
  if (error instanceof BadRequestError) return failed("invalid-request", detail);
  if (status !== undefined && status >= 400 && status < 500) return failed("invalid-request", detail);
  return failed("provider-error", detail);
}

export class ClaudeModelProvider implements ModelProvider {
  readonly name = "claude";
  private readonly client: Anthropic;

  constructor(options: ClaudeModelProviderOptions) {
    this.client = new Anthropic({
      maxRetries: 0,
      apiKey: options.apiKey,
      ...(options.baseURL === undefined ? {} : { baseURL: options.baseURL }),
    });
  }

  async complete(request: ModelRequest): Promise<ModelResponse> {
    try {
      const message = await this.client.messages.create(
        {
          model: request.modelId,
          max_tokens: request.maxOutputTokens,
          system: request.instructions,
          messages: [{ role: "user", content: request.untrusted }],
        },
        { timeout: request.timeoutMs },
      );
      if (message.stop_reason === "refusal") return failed("refusal", "stop_reason refusal");
      if (message.stop_reason === "max_tokens") return failed("truncated", "stop_reason max_tokens");
      const text = message.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("");
      return {
        kind: "completed",
        text,
        inputTokens: message.usage.input_tokens,
        outputTokens: message.usage.output_tokens,
      };
    } catch (error) {
      return mapError(error);
    }
  }
}
