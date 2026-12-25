import {
  FIX_PROPOSAL_PROMPT,
  checkChangeSet,
  countChangedLines,
  dedupBasis,
  decideRegressionProof,
  extractSignals,
  fixBranchName,
  normaliseRoute,
  normaliseSignal,
  renderPullRequest,
} from "@ravintio/domain";
import type { Catalogue, FindingState } from "@ravintio/domain";
import { acquireLease, releaseLease } from "./leases.ts";
import { callModel, SPEND_LIMIT_REASON } from "./model-call.ts";
import type { ModelGatewayConfig } from "./model-call.ts";
import { recordObservation } from "./observations.ts";
import type {
  ModelFailureCategory,
  CheckResult,
  CoverageSelection,
  Dependencies,
  FixWorkspace,
  PullRequestRef,
  WorkspaceSpec,
} from "./ports.ts";
import { runJourney } from "./telemetry.ts";
import { transitionFinding } from "./transition-finding.ts";

const FIXER_ROLE = "fixer";

export type FixFindingCommand = {
  readonly findingId: string;
  readonly actorId: string;
  readonly correlationId: string;
  readonly catalogue: Catalogue;
  readonly workspace: WorkspaceSpec;
  readonly contextPaths: readonly string[]; // repository files the model may read
  readonly model: ModelGatewayConfig;
  readonly leaseTtlSeconds: number;
  readonly journeyTimeoutMs: number;
};

export const TRANSIENT_MODEL_FAILURES = Object.freeze(["timeout", "rate-limited", "provider-error", "network"] as const);

// Only a failed call carries a category, so a null category is never transient.
function isTransient(category: ModelFailureCategory | null): category is ModelFailureCategory {
  return (TRANSIENT_MODEL_FAILURES as readonly (ModelFailureCategory | null)[]).includes(category);
}

export type FixStage = "workspace" | "host";
export type FixFindingOutcome =
  | { readonly kind: "pr-open"; readonly pullRequest: PullRequestRef; readonly reused: boolean }
  | { readonly kind: "blocked"; readonly reason: string }
  | { readonly kind: "spend-limited" }
  | { readonly kind: "model-unavailable"; readonly category: ModelFailureCategory }
  | { readonly kind: "lease-held"; readonly holder: string }
  | { readonly kind: "not-ready"; readonly state: FindingState }
  | { readonly kind: "not-found" }
  | { readonly kind: "error"; readonly stage: FixStage; readonly detail: string }
  | { readonly kind: "invalid-command"; readonly detail: string };

class StageError extends Error {
  readonly stage: FixStage;
  constructor(stage: FixStage, cause: unknown) {
    super(cause instanceof Error ? cause.message : String(cause));
    this.stage = stage;
  }
}

async function guarded<T>(stage: FixStage, call: () => Promise<T>): Promise<T> {
  try {
    return await call();
  } catch (error) {
    throw new StageError(stage, error);
  }
}

const blank = (value: string): boolean => value.trim() === "";
const text = (value: unknown): string => (typeof value === "string" ? value : "");

export async function fixFinding(deps: Dependencies, command: FixFindingCommand): Promise<FixFindingOutcome> {
  if (blank(command.findingId) || blank(command.actorId) || blank(command.correlationId)) {
    return { kind: "invalid-command", detail: "findingId, actorId and correlationId must be non-empty" };
  }
  const { findingId } = command;
  if ((await deps.store.get(findingId)) === undefined) return { kind: "not-found" };

  const lease = await acquireLease(deps, { findingId, holder: command.actorId, ttlSeconds: command.leaseTtlSeconds });
  if (lease.kind === "held") return { kind: "lease-held", holder: lease.holder };
  if (lease.kind !== "acquired") throw new Error(`fix: lease not acquired: ${lease.kind}`);

  let workspace: FixWorkspace | undefined;
  try {
    return await run(deps, command, (w) => {
      workspace = w;
    });
  } catch (error) {
    if (error instanceof StageError) return { kind: "error", stage: error.stage, detail: error.message };
    throw error;
  } finally {
    try {
      if (workspace !== undefined) await workspace.dispose();
    } finally {
      await releaseLease(deps, { findingId, token: lease.lease.token });
    }
  }
}

async function move(
  deps: Dependencies,
  command: FixFindingCommand,
  to: FindingState,
  idempotencyKey: string,
  reason: string,
  evidenceRefs: readonly string[],
): Promise<void> {
  const current = await deps.store.get(command.findingId);
  if (current === undefined) throw new Error(`fix: finding vanished: ${command.findingId}`);
  const outcome = await transitionFinding(deps, {
    idempotencyKey,
    findingId: command.findingId,
    expectedVersion: current.version,
    actorId: command.actorId,
    role: FIXER_ROLE,
    to,
    correlationId: command.correlationId,
    reason,
    evidenceRefs,
  });
  if (outcome.kind !== "committed") throw new Error(`fix: transition to ${to} failed: ${outcome.kind}`);
}

async function block(deps: Dependencies, command: FixFindingCommand, reason: string): Promise<FixFindingOutcome> {
  await move(deps, command, "Blocked", `fix:${command.findingId}:blocked`, reason, []);
  return { kind: "blocked", reason };
}

async function run(
  deps: Dependencies,
  command: FixFindingCommand,
  track: (workspace: FixWorkspace) => void,
): Promise<FixFindingOutcome> {
  const { findingId } = command;
  const finding = await deps.store.get(findingId);
  if (finding === undefined) return { kind: "not-found" };
  if (finding.state === "Ready") {
    await move(deps, command, "InProgress", `fix:${findingId}:start`, "fix started", []);
  } else if (finding.state !== "InProgress") {
    return { kind: "not-ready", state: finding.state };
  }

  const branch = fixBranchName(findingId);
  const existing = await guarded("host", () => deps.pullRequests.findOpen(branch));
  if (existing !== undefined) {
    await move(deps, command, "PrOpen", `fix:${findingId}:pr`, "pull request open", [`pr:${existing.url}`]);
    return { kind: "pr-open", pullRequest: existing, reused: true };
  }

  const signal = await deps.signals.get(findingId);
  const original = signal === undefined ? undefined : await deps.observations.get(signal.observationId);
  if (signal === undefined || original === undefined) return block(deps, command, "not-reproduced");
  const entry = command.catalogue.entries.find((e) => e.id === original.entryId);
  if (entry === undefined) return block(deps, command, "not-reproduced");

  const selection: CoverageSelection = {
    id: deps.ids.next(),
    entryId: original.entryId,
    viewport: original.viewport,
    browser: original.browser,
    catalogueVersion: original.catalogueVersion,
    rationale: { score: 0, priorityPoints: 0, stalenessHours: 0, neverRun: false, combinations: 1, skippedForReview: [] },
    correlationId: command.correlationId,
    selectedAt: deps.clock.now(),
  };
  const request = {
    entry,
    viewport: original.viewport,
    browser: original.browser,
    startUrl: original.startUrl,
    timeoutMs: command.journeyTimeoutMs,
  };
  const raw = await runJourney(deps, request, command.correlationId);
  const recorded = await recordObservation(deps, { selection, raw, correlationId: command.correlationId });
  if (recorded.kind !== "recorded") return { kind: "invalid-command", detail: recorded.detail };
  const reproduction = recorded.observation;
  const basis = dedupBasis(signal.entryId, normaliseSignal(signal));
  const { signals: found } = extractSignals({
    outcome: reproduction.outcome,
    evidence: reproduction.evidence,
    startUrl: reproduction.startUrl,
  });
  if (!found.some((s) => dedupBasis(signal.entryId, normaliseSignal(s)) === basis)) {
    return block(deps, command, "not-reproduced");
  }

  const workspace = await guarded("workspace", () => deps.workspaces.prepare(command.workspace));
  track(workspace);

  let untrusted = `${signal.category} on ${signal.url}: ${signal.message}\n`;
  for (const path of command.contextPaths) {
    const content = await guarded("workspace", () => workspace.read(path));
    if (content !== undefined) untrusted += `--- ${path}\n${content}\n`;
  }
  const called = await callModel(deps, {
    prompt: FIX_PROPOSAL_PROMPT,
    untrusted,
    actorId: command.actorId,
    role: FIXER_ROLE,
    correlationId: command.correlationId,
    config: command.model,
  });
  if (called.kind === "invalid-command") return { kind: "invalid-command", detail: called.detail };
  // A spend denial is not the finding's fault, so the finding stays InProgress for a later run.
  if (called.kind === "denied" && called.call.reason === SPEND_LIMIT_REASON) return { kind: "spend-limited" };
  // A transient provider failure is not the finding's fault either, so a later run retries.
  const category = called.call.failureCategory;
  if (isTransient(category)) return { kind: "model-unavailable", category };
  if (called.kind !== "accepted") return block(deps, command, `model-${called.kind}`);

  const out = called.output;
  const change = {
    sourcePath: text(out["sourcePath"]),
    sourceContent: text(out["sourceContent"]),
    testPath: text(out["testPath"]),
    testContent: text(out["testContent"]),
  };
  const originalSource = await guarded("workspace", () => workspace.read(change.sourcePath));
  const originalTest = await guarded("workspace", () => workspace.read(change.testPath));
  const problems = checkChangeSet(change, { source: originalSource, test: originalTest });
  const first = problems[0];
  if (first !== undefined) return block(deps, command, `policy-${first.code}`);

  const before: CheckResult = await guarded("workspace", async () => {
    await workspace.write(change.testPath, change.testContent);
    return workspace.runCheck();
  });
  const after: CheckResult = await guarded("workspace", async () => {
    await workspace.write(change.sourcePath, change.sourceContent);
    return workspace.runCheck();
  });
  const proof = decideRegressionProof(before, after);
  if (proof.kind === "not-proven") return block(deps, command, `proof-${proof.reason}`);

  await guarded("workspace", () => workspace.commitAndPush(branch, `Fix ${findingId}`));
  const rendered = renderPullRequest({
    findingId,
    entryId: signal.entryId,
    category: signal.category,
    route: normaliseRoute(original.startUrl),
    observationIds: [original.id, reproduction.id],
    diagnosis: text(out["diagnosis"]),
    sourcePath: change.sourcePath,
    testPath: change.testPath,
    changedLines:
      countChangedLines(originalSource ?? "", change.sourceContent) +
      countChangedLines(originalTest ?? "", change.testContent),
    checkCommand: command.workspace.checkCommand,
    before: { exitCode: before.exitCode, timedOut: before.timedOut },
    after: { exitCode: after.exitCode, timedOut: after.timedOut },
    risk: text(out["risk"]),
    uncertainty: text(out["uncertainty"]),
    confidence: typeof out["confidence"] === "number" ? out["confidence"] : 0,
  });
  const pullRequest = await guarded("host", () =>
    deps.pullRequests.open({ branch, base: command.workspace.baseBranch, title: rendered.title, body: rendered.body }),
  );
  await move(deps, command, "PrOpen", `fix:${findingId}:pr`, "pull request open", [`pr:${pullRequest.url}`]);
  return { kind: "pr-open", pullRequest, reused: false };
}
