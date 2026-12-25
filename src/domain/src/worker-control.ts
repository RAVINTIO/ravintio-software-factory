// req-026: pure worker control policy (pause, resume, drain, revoke) and step-start rule
export const WORKER_STATES = ["running", "paused", "draining", "revoked"] as const;
export type WorkerState = (typeof WORKER_STATES)[number];

export const WORKER_COMMANDS = ["pause", "resume", "drain", "revoke"] as const;
export type WorkerCommand = (typeof WORKER_COMMANDS)[number];

export const WORKER_CONTROL_REFUSALS = [
  "already-running",
  "already-paused",
  "already-draining",
  "draining",
  "revoked",
] as const;
export type WorkerControlRefusal = (typeof WORKER_CONTROL_REFUSALS)[number];

export type WorkerControlDecision =
  | { readonly kind: "applied"; readonly from: WorkerState; readonly to: WorkerState }
  | { readonly kind: "refused"; readonly reason: WorkerControlRefusal };

type TableCell = { readonly to: WorkerState } | { readonly refuse: WorkerControlRefusal };

const TABLE: Readonly<Record<WorkerState, Readonly<Record<WorkerCommand, TableCell>>>> = {
  running: {
    pause: { to: "paused" },
    resume: { refuse: "already-running" },
    drain: { to: "draining" },
    revoke: { to: "revoked" },
  },
  paused: {
    pause: { refuse: "already-paused" },
    resume: { to: "running" },
    drain: { to: "draining" },
    revoke: { to: "revoked" },
  },
  draining: {
    pause: { refuse: "draining" },
    resume: { to: "running" },
    drain: { refuse: "already-draining" },
    revoke: { to: "revoked" },
  },
  revoked: {
    pause: { refuse: "revoked" },
    resume: { refuse: "revoked" },
    drain: { refuse: "revoked" },
    revoke: { refuse: "revoked" },
  },
};

export function decideWorkerControl(state: WorkerState, command: WorkerCommand): WorkerControlDecision {
  const cell = TABLE[state][command];
  if ("refuse" in cell) {
    return { kind: "refused", reason: cell.refuse };
  }
  return { kind: "applied", from: state, to: cell.to };
}

export function mayStartStep(state: WorkerState): boolean {
  return state === "running";
}

export function isWorkerState(value: unknown): value is WorkerState {
  return typeof value === "string" && (WORKER_STATES as readonly string[]).includes(value);
}

export function isWorkerCommand(value: unknown): value is WorkerCommand {
  return typeof value === "string" && (WORKER_COMMANDS as readonly string[]).includes(value);
}
