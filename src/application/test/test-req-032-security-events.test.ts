// REGRESSION-CANDIDATE: covers URL redaction of blocked-request security events at the recording point, tagged for human review
// req-032: no credential lands in the security event store.
import { describe, expect, it } from "vitest";
import { SECURITY_EVENT_KINDS } from "@ravintio/application";
import { fakeDependencies } from "@ravintio/test-support";
// recordSecurityEvent is internal, so it is imported from its module.
import { recordSecurityEvent } from "../src/telemetry.ts";

describe("req-032 security events", () => {
  it("req-032 AC-3 recordSecurityEvent stores a blocked-request URL with the token redacted", async () => {
    const deps = fakeDependencies();

    await recordSecurityEvent(deps, {
      kind: "blocked-request",
      occurredAt: deps.clock.now(),
      entryId: "entry-1",
      selectionId: "selection-1",
      method: "GET",
      url: "https://cdn.other.example/x.js?token=test-token",
      correlationId: "corr-1",
    });

    const [stored] = deps.security.events;
    if (stored?.kind !== "blocked-request") throw new Error("expected a blocked-request event");
    expect(stored.url).toContain("token=[REDACTED]");
    expect(stored.url).not.toContain("test-token");
  });

  it("req-032 SECURITY_EVENT_KINDS lists the six event kinds in order", () => {
    expect(SECURITY_EVENT_KINDS).toEqual([
      "denied-worker-control",
      "denied-transition",
      "blocked-request",
      "denied-model-call",
      "denied-checkpoint-prune",
      "denied-security-prune",
    ]);
  });
});
