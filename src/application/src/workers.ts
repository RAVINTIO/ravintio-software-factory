// req-027: human worker controls, the step gate with checkpoints, and checkpoint replay.
import {
  decideWorkerControl,
  hasCredential,
  isWorkerCommand,
  mayStartStep,
  type Role,
  type WorkerCommand,
  type WorkerControlRefusal,
  type WorkerState,
} from "@ravintio/domain";
import { runDiscovery, type RunDiscoveryOutcome } from "./discovery.ts";
import { fixFinding, type FixFindingOutcome } from "./fix-finding.ts";
import type { DenialReason, Dependencies, SpanHandle, WorkerControlEvent, WorkerStep, WorkerStepKind } from "./ports.ts";
import { recordSecurityEvent, telemetryAttributes } from "./telemetry.ts";
import { triageFinding, type TriageFindingOutcome } from "./triage.ts";

export type ControlWorkerCommand = {
  readonly workerId: string;
  readonly command: WorkerCommand;
  readonly actorId: string;
  readonly role: Role;
  readonly reason: string;
  readonly correlationId: string;
};

export type ControlWorkerOutcome =
  | { readonly kind: "applied"; readonly event: WorkerControlEvent }
  | { readonly kind: "refused"; readonly reason: WorkerControlRefusal }
  | { readonly kind: "denied" }
  | { readonly kind: "conflict" }
  | { readonly kind: "invalid-command"; readonly detail: string };

export type RunWorkerStepCommand = {
  readonly workerId: string;
  readonly step: WorkerStep;
  readonly correlationId: string;
  readonly replayOf?: string;
};

export type WorkerStepOutcome = RunDiscoveryOutcome | TriageFindingOutcome | FixFindingOutcome;

export type RunWorkerStepOutcome =
  | { readonly kind: "ran"; readonly checkpointId: string; readonly outcome: WorkerStepOutcome }
  | { readonly kind: "held"; readonly state: WorkerState }
  | { readonly kind: "invalid-command"; readonly detail: string };

export type ReplayCheckpointCommand = {
  readonly checkpointId: string;
  readonly actorId: string;
  readonly role: Role;
  readonly correlationId: string;
};

export type ReplayCheckpointOutcome =
  | RunWorkerStepOutcome
  | { readonly kind: "denied" }
  | { readonly kind: "not-found" };

const blankField = (fields: Readonly<Record<string, string>>): string | undefined =>
  Object.keys(fields).find((name) => fields[name]?.trim() === "");

const invalid = (detail: string) => ({ kind: "invalid-command", detail }) as const;

async function deny(
  deps: Dependencies,
  who: { readonly actorId: string; readonly role: Role; readonly correlationId: string },
  workerId: string,
  action: WorkerCommand | "replay",
  reason: DenialReason,
): Promise<{ readonly kind: "denied" }> {
  await recordSecurityEvent(deps, {
    kind: "denied-worker-control",
    occurredAt: deps.clock.now(),
    actorId: who.actorId,
    role: who.role,
    workerId,
    action,
    reason,
    correlationId: who.correlationId,
  });
  return { kind: "denied" };
}

async function decideAndApply(deps: Dependencies, command: ControlWorkerCommand): Promise<ControlWorkerOutcome> {
  const { workerId, actorId, role, reason, correlationId } = command;
  const blank = blankField({ workerId, actorId, reason, correlationId });
  if (blank !== undefined) return invalid(`${blank} must not be blank`);
  if (!isWorkerCommand(command.command)) return invalid("unknown worker command");
  if (role !== "human") return deny(deps, command, workerId, command.command, "role");
  if (!(await deps.operators.isOperator(actorId))) {
    return deny(deps, command, workerId, command.command, "unregistered-operator");
  }

  const control = await deps.workers.getControl(workerId);
  const decision = decideWorkerControl(control?.state ?? "running", command.command);
  if (decision.kind === "refused") return decision;

  const event: WorkerControlEvent = {
    id: deps.ids.next(),
    workerId,
    command: command.command,
    from: decision.from,
    to: decision.to,
    actorId,
    role,
    reason,
    correlationId,
    occurredAt: deps.clock.now(),
  };
  const applied = await deps.workers.applyControl(event, control?.version ?? 0);
  return applied.kind === "ok" ? { kind: "applied", event } : { kind: "conflict" };
}

export async function controlWorker(deps: Dependencies, command: ControlWorkerCommand): Promise<ControlWorkerOutcome> {
  const attributes = {
    "worker.id": command.workerId,
    "worker.command": command.command,
    "actor.role": command.role,
    "correlation.id": command.correlationId,
  };
  return deps.telemetry.span("worker.control", telemetryAttributes(attributes), async (span) => {
    const result = await decideAndApply(deps, command);
    span.set(telemetryAttributes({ outcome: result.kind }));
    deps.telemetry.count("ravintio.worker.controls", 1, telemetryAttributes({ ...attributes, outcome: result.kind }));
    return result;
  });
}

// A remote URL with a user name or password would put a credential into the checkpoint.
function carriesCredential(step: WorkerStep): boolean {
  if (step.kind !== "fix") return false;
  const { remoteUrl } = step.command.workspace;
  if (!URL.canParse(remoteUrl)) return false;
  const url = new URL(remoteUrl);
  return url.username !== "" || url.password !== "";
}

function perform(deps: Dependencies, step: WorkerStep): Promise<WorkerStepOutcome> {
  switch (step.kind) {
    case "discovery":
      return runDiscovery(deps, step.command);
    case "triage":
      return triageFinding(deps, step.command);
    case "fix":
      return fixFinding(deps, step.command);
  }
}

// Returns a function that emits the step signals once and returns the end time.
function stepEnder(deps: Dependencies, span: SpanHandle, stepKind: WorkerStepKind, startedAt: string) {
  return (outcome: string): string => {
    const finishedAt = deps.clock.now();
    const counted = telemetryAttributes({ "worker.step": stepKind, outcome });
    span.set(telemetryAttributes({ outcome }));
    deps.telemetry.count("ravintio.worker.steps", 1, counted);
    deps.telemetry.record("ravintio.worker.step.duration", Date.parse(finishedAt) - Date.parse(startedAt), counted);
    return finishedAt;
  };
}

async function startCheckpoint(deps: Dependencies, command: RunWorkerStepCommand, startedAt: string): Promise<string> {
  const id = deps.ids.next();
  await deps.workers.startCheckpoint({
    id,
    workerId: command.workerId,
    step: command.step,
    replayOf: command.replayOf ?? null,
    correlationId: command.correlationId,
    startedAt,
    finishedAt: null,
    status: "started",
    outcomeKind: null,
    errorType: null,
  });
  return id;
}

async function runGatedStep(deps: Dependencies, command: RunWorkerStepCommand, span: SpanHandle): Promise<RunWorkerStepOutcome> {
  const { workerId, step } = command;
  const startedAt = deps.clock.now();
  const end = stepEnder(deps, span, step.kind, startedAt);

  let checkpointId: string | undefined;
  let outcome: WorkerStepOutcome;
  try {
    const state = (await deps.workers.getControl(workerId))?.state ?? "running";
    if (!mayStartStep(state)) {
      end("held");
      return { kind: "held", state };
    }
    checkpointId = await startCheckpoint(deps, command, startedAt);
    span.set(telemetryAttributes({ "checkpoint.id": checkpointId }));
    outcome = await perform(deps, step);
  } catch (error) {
    const finishedAt = end("failed");
    if (checkpointId !== undefined) {
      const errorType = error instanceof Error ? error.constructor.name : "Error";
      // A failing write must not mask the error that stopped the step.
      await deps.workers
        .finishCheckpoint(checkpointId, { status: "failed", finishedAt, outcomeKind: null, errorType })
        .catch(() => undefined);
    }
    throw error;
  }
  const finishedAt = end(outcome.kind);
  await deps.workers.finishCheckpoint(checkpointId, {
    status: "finished",
    finishedAt,
    outcomeKind: outcome.kind,
    errorType: null,
  });
  return { kind: "ran", checkpointId, outcome };
}

export async function runWorkerStep(deps: Dependencies, command: RunWorkerStepCommand): Promise<RunWorkerStepOutcome> {
  const { workerId, step, correlationId, replayOf } = command;
  const blank = blankField({ workerId, correlationId, ...(replayOf === undefined ? {} : { replayOf }) });
  if (blank !== undefined) return invalid(`${blank} must not be blank`);
  if (carriesCredential(step)) return invalid("workspace.remoteUrl must not carry a user name or password");
  if (hasCredential(JSON.stringify(step.command))) return invalid("the step command holds a credential");

  const attributes = {
    "worker.id": workerId,
    "worker.step": step.kind,
    "correlation.id": correlationId,
    "replay.of": replayOf,
  };
  return deps.telemetry.span("worker.step", telemetryAttributes(attributes), (span) => runGatedStep(deps, command, span));
}

export async function replayCheckpoint(
  deps: Dependencies,
  command: ReplayCheckpointCommand,
): Promise<ReplayCheckpointOutcome> {
  const { checkpointId, actorId, role, correlationId } = command;
  const blank = blankField({ checkpointId, actorId, correlationId });
  if (blank !== undefined) return invalid(`${blank} must not be blank`);

  const checkpoint = await deps.workers.getCheckpoint(checkpointId);
  const workerId = checkpoint?.workerId ?? "unknown";
  if (role !== "human") return deny(deps, command, workerId, "replay", "role");
  if (!(await deps.operators.isOperator(actorId))) return deny(deps, command, workerId, "replay", "unregistered-operator");
  if (checkpoint === undefined) return { kind: "not-found" };

  return runWorkerStep(deps, {
    workerId: checkpoint.workerId,
    step: checkpoint.step,
    correlationId,
    replayOf: checkpoint.id,
  });
}

export type PruneCheckpointsCommand = {
  readonly olderThanDays: number;
  readonly actorId: string;
  readonly role: Role;
  readonly correlationId: string;
};

export type PruneCheckpointsOutcome =
  | { readonly kind: "pruned"; readonly removed: number; readonly before: string }
  | { readonly kind: "denied" }
  | { readonly kind: "invalid-command"; readonly detail: string };

const MAX_RETENTION_DAYS = 3650;
const DAY_MS = 86_400_000;

async function denyPrune(
  deps: Dependencies,
  { actorId, role, correlationId }: PruneCheckpointsCommand,
  reason: DenialReason,
): Promise<{ readonly kind: "denied" }> {
  await recordSecurityEvent(deps, {
    kind: "denied-checkpoint-prune",
    occurredAt: deps.clock.now(),
    actorId,
    role,
    reason,
    correlationId,
  });
  return { kind: "denied" };
}

async function checkAndPrune(deps: Dependencies, command: PruneCheckpointsCommand): Promise<PruneCheckpointsOutcome> {
  const { olderThanDays, actorId, role, correlationId } = command;
  const blank = blankField({ actorId, correlationId });
  if (blank !== undefined) return invalid(`${blank} must not be blank`);
  if (!Number.isInteger(olderThanDays) || olderThanDays < 1 || olderThanDays > MAX_RETENTION_DAYS) {
    return invalid(`olderThanDays must be a whole number from 1 to ${MAX_RETENTION_DAYS}`);
  }
  if (role !== "human") return denyPrune(deps, command, "role");
  if (!(await deps.operators.isOperator(actorId))) return denyPrune(deps, command, "unregistered-operator");

  const before = new Date(Date.parse(deps.clock.now()) - olderThanDays * DAY_MS).toISOString();
  const removed = await deps.workers.pruneCheckpoints(before);
  deps.telemetry.count("ravintio.worker.checkpoints.pruned", removed, telemetryAttributes({ "correlation.id": correlationId }));
  return { kind: "pruned", removed, before };
}

export async function pruneCheckpoints(deps: Dependencies, command: PruneCheckpointsCommand): Promise<PruneCheckpointsOutcome> {
  const attributes = { "actor.role": command.role, "correlation.id": command.correlationId };
  return deps.telemetry.span("worker.prune", telemetryAttributes(attributes), async (span) => {
    const result = await checkAndPrune(deps, command);
    span.set(telemetryAttributes({ outcome: result.kind }));
    return result;
  });
}
