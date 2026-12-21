// REGRESSION-CANDIDATE: covers the Claude adapter mapping replies and every SDK fault to the model provider port without leaking the key, tagged for human review
// req-021-claude-adapter: ClaudeModelProvider maps replies and faults to the ModelProvider port.
import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { ModelRequest } from "@ravintio/application";
import { ClaudeModelProvider } from "../src/index.ts";

type Seen = {
  readonly method: string | undefined;
  readonly path: string | undefined;
  readonly headers: IncomingMessage["headers"];
  readonly body: Record<string, unknown>;
};
type Handler = (res: ServerResponse) => void;

const request: ModelRequest = {
  modelId: "test-model",
  instructions: "system text",
  untrusted: "user text",
  maxOutputTokens: 100,
  timeoutMs: 2000,
};

let server: Server;
let port = 0;
let seen: Seen[] = [];
let handler: Handler = () => undefined;
const timers = new Set<NodeJS.Timeout>();

function messageBody(over: Record<string, unknown> = {}): string {
  return JSON.stringify({
    id: "msg_test",
    type: "message",
    role: "assistant",
    model: "test-model",
    content: [{ type: "text", text: "ok" }],
    stop_reason: "end_turn",
    stop_sequence: null,
    usage: { input_tokens: 1, output_tokens: 2 },
    ...over,
  });
}

function reply(status: number, body: string, headers: Record<string, string> = {}): Handler {
  return (res) => {
    res.writeHead(status, { "content-type": "application/json", ...headers });
    res.end(body);
  };
}

function errorBody(type: string, message = "problem"): string {
  return JSON.stringify({ type: "error", error: { type, message } });
}

function provider(baseURL = `http://127.0.0.1:${port}`): ClaudeModelProvider {
  return new ClaudeModelProvider({ apiKey: "test-key", baseURL });
}

beforeAll(async () => {
  server = createServer((req, res) => {
    const chunks: Buffer[] = [];
    req.on("data", (c: Buffer) => chunks.push(c));
    req.on("end", () => {
      const text = Buffer.concat(chunks).toString("utf8");
      seen.push({
        method: req.method,
        path: req.url,
        headers: req.headers,
        body: text === "" ? {} : (JSON.parse(text) as Record<string, unknown>),
      });
      handler(res);
    });
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  port = (server.address() as AddressInfo).port;
});

afterAll(async () => {
  for (const t of timers) clearTimeout(t);
  server.closeAllConnections();
  await new Promise<void>((resolve) => server.close(() => resolve()));
});

beforeEach(() => {
  seen = [];
  handler = () => undefined;
});

describe("req-021-claude-adapter: AC-1 a reply maps to the port", () => {
  it("returns completed with the joined text and tokens, and sends the mapped request", async () => {
    handler = reply(
      200,
      messageBody({
        content: [
          { type: "text", text: "Hello, " },
          { type: "text", text: "world" },
        ],
        usage: { input_tokens: 12, output_tokens: 34 },
      }),
    );
    const claude = provider();
    expect(claude.name).toBe("claude");

    const result = await claude.complete(request);

    expect(result).toEqual({ kind: "completed", text: "Hello, world", inputTokens: 12, outputTokens: 34 });
    expect(seen).toHaveLength(1);
    const call = seen[0];
    expect(call?.method).toBe("POST");
    expect(call?.path).toBe("/v1/messages");
    expect(call?.body["model"]).toBe("test-model");
    expect(call?.body["max_tokens"]).toBe(100);
    expect(call?.body["system"]).toBe("system text");
    expect(call?.body["messages"]).toEqual([{ role: "user", content: "user text" }]);
    for (const field of ["temperature", "top_p", "top_k", "thinking"]) {
      expect(call?.body).not.toHaveProperty(field);
    }
    // SDK 1.23.0 sends the apiKey as a bearer token (client.js apiKeyAuth), not as x-api-key.
    expect(call?.headers["authorization"]).toBe("Bearer test-key");
  });
});

describe("req-021-claude-adapter: AC-2 each fault maps to a category", () => {
  const statusCases: ReadonlyArray<readonly [number, string, string]> = [
    [429, "rate_limit_error", "rate-limited"],
    [401, "authentication_error", "auth"],
    [403, "permission_error", "auth"],
    [400, "invalid_request_error", "invalid-request"],
    [422, "invalid_request_error", "invalid-request"],
    [404, "not_found_error", "invalid-request"],
    [500, "api_error", "provider-error"],
  ];

  it.each(statusCases)("maps HTTP %i to %s without retrying", async (status, errType, category) => {
    handler = reply(status, errorBody(errType));

    const result = await provider().complete(request);

    expect(result.kind).toBe("failed");
    if (result.kind === "failed") expect(result.category).toBe(category);
    expect(seen).toHaveLength(1);
  });

  it("maps stop_reason refusal to refusal", async () => {
    handler = reply(200, messageBody({ stop_reason: "refusal", content: [] }));

    const result = await provider().complete(request);

    expect(result.kind).toBe("failed");
    if (result.kind === "failed") expect(result.category).toBe("refusal");
  });

  it("maps stop_reason max_tokens to truncated", async () => {
    handler = reply(200, messageBody({ stop_reason: "max_tokens" }));

    const result = await provider().complete(request);

    expect(result.kind).toBe("failed");
    if (result.kind === "failed") expect(result.category).toBe("truncated");
  });

  it("maps a reply slower than timeoutMs to timeout", async () => {
    handler = (res) => {
      const t = setTimeout(() => {
        if (!res.destroyed) reply(200, messageBody())(res);
      }, 1000);
      timers.add(t);
    };

    const result = await provider().complete({ ...request, timeoutMs: 200 });

    expect(result.kind).toBe("failed");
    if (result.kind === "failed") expect(result.category).toBe("timeout");
    expect(seen).toHaveLength(1);
  });

  it("maps a refused connection to network", async () => {
    const closed = createServer();
    await new Promise<void>((resolve) => closed.listen(0, "127.0.0.1", resolve));
    const closedPort = (closed.address() as AddressInfo).port;
    await new Promise<void>((resolve) => closed.close(() => resolve()));

    const result = await provider(`http://127.0.0.1:${closedPort}`).complete(request);

    expect(result.kind).toBe("failed");
    if (result.kind === "failed") expect(result.category).toBe("network");
  });
});

describe("req-021-claude-adapter: AC-3 no secret leaves in the detail", () => {
  it("holds the class name and status, and neither the key nor the body", async () => {
    handler = reply(401, errorBody("authentication_error", "bad key test-key rejected"), {
      "x-echo-credential": "test-key",
    });

    const result = await provider().complete(request);

    expect(result.kind).toBe("failed");
    if (result.kind === "failed") {
      expect(result.category).toBe("auth");
      expect(result.detail).toContain("AuthenticationError");
      expect(result.detail).toContain("401");
      expect(result.detail).not.toContain("test-key");
      expect(result.detail).not.toContain("bad key");
      expect(result.detail).not.toContain("authentication_error");
    }
  });
});
