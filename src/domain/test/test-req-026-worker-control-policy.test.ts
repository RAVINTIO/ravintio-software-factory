// REGRESSION-CANDIDATE: covers the worker control transition table, the refusal reasons, the mayStartStep rule, and the state and command guards, tagged for human review
import { describe, expect, it } from "vitest";
import {
  WORKER_COMMANDS,
  WORKER_CONTROL_REFUSALS,
  WORKER_STATES,
  decideWorkerControl,
  isWorkerCommand,
  isWorkerState,
  mayStartStep,
} from "../src/index.ts";

describe("req-026-worker-control-policy: worker control policy", () => {
  describe("exported constants", () => {
    it("WORKER_STATES lists the four states in order", () => {
      expect(WORKER_STATES).toStrictEqual(["running", "paused", "draining", "revoked"]);
    });

    it("WORKER_COMMANDS lists the four commands in order", () => {
      expect(WORKER_COMMANDS).toStrictEqual(["pause", "resume", "drain", "revoke"]);
    });

    it("WORKER_CONTROL_REFUSALS lists the five refusal reasons in order", () => {
      expect(WORKER_CONTROL_REFUSALS).toStrictEqual([
        "already-running",
        "already-paused",
        "already-draining",
        "draining",
        "revoked",
      ]);
    });
  });

  describe("decideWorkerControl: every cell of the state and command table", () => {
    it.each([
      // from running
      ["running", "pause", { kind: "applied", from: "running", to: "paused" }],
      ["running", "resume", { kind: "refused", reason: "already-running" }],
      ["running", "drain", { kind: "applied", from: "running", to: "draining" }],
      ["running", "revoke", { kind: "applied", from: "running", to: "revoked" }],
      // from paused
      ["paused", "pause", { kind: "refused", reason: "already-paused" }],
      ["paused", "resume", { kind: "applied", from: "paused", to: "running" }],
      ["paused", "drain", { kind: "applied", from: "paused", to: "draining" }],
      ["paused", "revoke", { kind: "applied", from: "paused", to: "revoked" }],
      // from draining
      ["draining", "pause", { kind: "refused", reason: "draining" }],
      ["draining", "resume", { kind: "applied", from: "draining", to: "running" }],
      ["draining", "drain", { kind: "refused", reason: "already-draining" }],
      ["draining", "revoke", { kind: "applied", from: "draining", to: "revoked" }],
      // from revoked
      ["revoked", "pause", { kind: "refused", reason: "revoked" }],
      ["revoked", "resume", { kind: "refused", reason: "revoked" }],
      ["revoked", "drain", { kind: "refused", reason: "revoked" }],
      ["revoked", "revoke", { kind: "refused", reason: "revoked" }],
    ] as const)("%s + %s returns the table result", (state, command, expected) => {
      expect(decideWorkerControl(state, command)).toStrictEqual(expected);
    });
  });

  describe("mayStartStep: only running starts a step", () => {
    it.each([
      ["running", true],
      ["paused", false],
      ["draining", false],
      ["revoked", false],
    ] as const)("mayStartStep(%s) returns %s", (state, expected) => {
      expect(mayStartStep(state)).toBe(expected);
    });
  });

  describe("isWorkerState: guard accepts only the listed state names", () => {
    it.each(["running", "paused", "draining", "revoked"])("accepts the state name %s", (value) => {
      expect(isWorkerState(value)).toBe(true);
    });

    it.each([
      "stopped",
      "",
      "Running",
      "RUNNING",
      "pause",
      "toString",
      "__proto__",
      0,
      1,
      -1,
      NaN,
      undefined,
      null,
      true,
      {},
      ["running"],
      { value: "running" },
    ])("rejects the value %p", (value) => {
      expect(isWorkerState(value)).toBe(false);
    });
  });

  describe("isWorkerCommand: guard accepts only the listed command names", () => {
    it.each(["pause", "resume", "drain", "revoke"])("accepts the command name %s", (value) => {
      expect(isWorkerCommand(value)).toBe(true);
    });

    it.each([
      "start",
      "",
      "Pause",
      "PAUSE",
      "running",
      "revoked",
      "toString",
      "__proto__",
      0,
      1,
      -1,
      NaN,
      undefined,
      null,
      true,
      {},
      ["pause"],
      { value: "pause" },
    ])("rejects the value %p", (value) => {
      expect(isWorkerCommand(value)).toBe(false);
    });
  });
});
