import type {
  Browser,
  CheckRun,
  Catalogue,
  Confidence,
  CoverageEntry,
  DroppedCounts,
  Evidence,
  Finding,
  FindingState,
  JourneyOutcome,
  Level,
  Lease,
  LeaseRejectionReason,
  ModelMetadata,
  OutputValue,
  RawEvidence,
  RejectionReason,
  Reproducibility,
  Role,
  SelectionRationale,
  Severity,
  SignalCategory,
  TransitionEvent,
  Viewport,
  WorkerCommand,
  WorkerState,
} from "@ravintio/domain";
import type { RunDiscoveryCommand } from "./discovery.ts";
import type { FixFindingCommand } from "./fix-finding.ts";
import type { TriageFindingCommand } from "./triage.ts";
import type { CounterName, HistogramName, SpanName } from "./telemetry.ts";

export type TelemetryValue = string | number | boolean;
export type TelemetryAttributes = Readonly<Record<string, TelemetryValue>>;
export type SpanHandle = { set(attributes: TelemetryAttributes): void };
export type Telemetry = {
  // Runs `run` inside a span. A thrown error marks the span as an error with the class name only, then rethrows.
  span<T>(name: SpanName, attributes: TelemetryAttributes, run: (span: SpanHandle) => Promise<T>): Promise<T>;
  count(name: CounterName, value: number, attributes: TelemetryAttributes): void;
  record(name: HistogramName, value: number, attributes: TelemetryAttributes): void;
};

export type Outcome =
  | { readonly kind: "committed"; readonly finding: Finding; readonly event: TransitionEvent }
  | { readonly kind: "rejected"; readonly reason: RejectionReason; readonly detail: string }
  | { readonly kind: "version-conflict"; readonly expectedVersion: number; readonly actualVersion: number }
  | { readonly kind: "not-found"; readonly findingId: string }
  | { readonly kind: "invalid-command"; readonly detail: string };

export const SECURITY_EVENT_KINDS = [
  "denied-worker-control", "denied-transition", "blocked-request", "denied-model-call", "denied-checkpoint-prune",
  "denied-security-prune",
] as const;

export const DENIAL_REASONS = ["role", "unregistered-operator"] as const;
export type DenialReason = (typeof DENIAL_REASONS)[number];

export type OperatorDirectory = {
  // True when the directory lists this exact actor id.
  isOperator(actorId: string): Promise<boolean>;
};

export type SecurityEvent =
  | {
      readonly kind: "denied-worker-control";
      readonly occurredAt: string;
      readonly actorId: string;
      readonly role: Role;
      readonly workerId: string;
      readonly action: WorkerCommand | "replay";
      readonly reason: DenialReason;
      readonly correlationId: string;
    }
  | {
      readonly kind: "denied-transition";
      readonly occurredAt: string;
      readonly actorId: string;
      readonly role: Role;
      readonly findingId: string;
      readonly requestedState: FindingState;
      readonly correlationId: string;
      readonly reason: RejectionReason;
    }
  | {
      readonly kind: "blocked-request";
      readonly occurredAt: string;
      readonly entryId: string;
      readonly selectionId: string;
      readonly method: string;
      readonly url: string;
      readonly correlationId: string;
    }
  | {
      readonly kind: "denied-model-call";
      readonly occurredAt: string;
      readonly actorId: string;
      readonly role: Role;
      readonly promptId: string;
      readonly correlationId: string;
    }
  | {
      readonly kind: "denied-checkpoint-prune" | "denied-security-prune";
      readonly occurredAt: string;
      readonly actorId: string;
      readonly role: Role;
      readonly reason: DenialReason;
      readonly correlationId: string;
    };

export type CommitInput = {
  readonly finding: Finding;
  readonly event: TransitionEvent;
  readonly expectedVersion: number;
  readonly idempotencyKey: string;
  readonly outcome: Outcome;
};

export type CommitResult =
  | { readonly kind: "ok" }
  | { readonly kind: "version-conflict"; readonly actualVersion: number };

export type FindingStore = {
  commit(input: CommitInput): Promise<CommitResult>;
  get(findingId: string): Promise<Finding | undefined>;
  events(findingId: string): Promise<readonly TransitionEvent[]>;
  outcomeFor(idempotencyKey: string): Promise<Outcome | undefined>;
};

export type Clock = {
  now(): string;
};

export type IdGenerator = {
  next(): string;
};

export type SecurityEventSink = {
  record(event: SecurityEvent, subject: string): Promise<void>;
  // Events with this subject whose occurredAt is at or after `since`.
  countSince(subject: string, since: string): Promise<number>;
  // Removes events whose occurredAt is before `before`. Returns the count removed.
  pruneBefore(before: string): Promise<number>;
};

export type SecurityEventStore = SecurityEventSink & {
  // Newest first by insertion order, at most limit.
  recent(limit: number): Promise<readonly SecurityEvent[]>;
};

export type LeasePutResult = { readonly kind: "ok" } | { readonly kind: "conflict" };

export type LeaseStore = {
  get(findingId: string): Promise<Lease | undefined>;
  put(lease: Lease, expectedToken: string | null): Promise<LeasePutResult>;
  remove(findingId: string, token: string): Promise<boolean>;
};

export type AcquireLeaseCommand = {
  readonly findingId: string;
  readonly holder: string;
  readonly ttlSeconds: number;
};

export type ReleaseLeaseCommand = {
  readonly findingId: string;
  readonly token: string;
};

export type LeaseOutcome =
  | { readonly kind: "acquired"; readonly lease: Lease }
  | { readonly kind: "held"; readonly holder: string; readonly expiresAt: string }
  | { readonly kind: "rejected"; readonly reason: LeaseRejectionReason }
  | { readonly kind: "conflict" }
  | { readonly kind: "not-found"; readonly findingId: string };

export type ReleaseOutcome = { readonly kind: "released" } | { readonly kind: "not-holder" };

export type CoverageSelection = {
  readonly id: string;
  readonly entryId: string;
  readonly viewport: Viewport;
  readonly browser: Browser;
  readonly catalogueVersion: number;
  readonly rationale: SelectionRationale;
  readonly correlationId: string;
  readonly selectedAt: string;
};

export type CoverageSelectionStore = {
  latest(): Promise<readonly CoverageSelection[]>;
  record(selection: CoverageSelection): Promise<void>;
};

export type SelectNextCoverageCommand = {
  readonly catalogue: Catalogue;
  readonly correlationId: string;
};

export type SelectNextCoverageOutcome =
  | { readonly kind: "selected"; readonly selection: CoverageSelection }
  | { readonly kind: "none"; readonly reason: "no-live-entries" }
  | { readonly kind: "invalid-command"; readonly detail: string };

export type Dependencies = {
  readonly store: FindingStore;
  readonly clock: Clock;
  readonly ids: IdGenerator;
  readonly security: SecurityEventSink;
  readonly leases: LeaseStore;
  readonly coverage: CoverageSelectionStore;
  readonly evidence: EvidenceStore;
  readonly observations: ObservationStore;
  readonly journeys: JourneyRunner;
  readonly signals: FindingSignalStore;
  readonly triage: TriageStore;
  readonly models: ModelProvider;
  readonly modelCalls: ModelCallStore;
  readonly workspaces: FixWorkspaceFactory;
  readonly pullRequests: PullRequestHost;
  readonly telemetry: Telemetry;
  readonly workers: WorkerStore;
  readonly operators: OperatorDirectory;
};

export type RecordCandidateCommand = {
  readonly idempotencyKey: string;
  readonly actorId: string;
  readonly role: Role;
  readonly correlationId: string;
  readonly reason: string;
  readonly evidenceRefs: readonly string[];
  readonly model?: ModelMetadata;
};

export type TransitionFindingCommand = {
  readonly idempotencyKey: string;
  readonly findingId: string;
  readonly expectedVersion: number;
  readonly actorId: string;
  readonly role: Role;
  readonly to: FindingState;
  readonly correlationId: string;
  readonly reason: string;
  readonly evidenceRefs: readonly string[];
  readonly model?: ModelMetadata;
};

// req-012: evidence bytes are stored by digest; the digest is the lowercase hex SHA-256 of the bytes.
export type EvidencePutResult = { readonly sha256: string; readonly bytes: number };

export type EvidenceStore = {
  put(bytes: Uint8Array, mediaType: string): Promise<EvidencePutResult>;
  // Rejects with Error("invalid-digest") unless the digest matches /^[0-9a-f]{64}$/.
  get(sha256: string): Promise<Uint8Array | undefined>;
};

export type StoredArtefact = {
  readonly kind: "screenshot";
  readonly sha256: string;
  readonly bytes: number;
  readonly mediaType: string;
};

export type ObservationEnvironment = {
  readonly browserName: string;
  readonly browserVersion: string;
  readonly viewport: { readonly width: number; readonly height: number };
  readonly locale: string;
};

export type Observation = {
  readonly id: string;
  readonly selectionId: string;
  readonly entryId: string;
  readonly viewport: Viewport;
  readonly browser: Browser;
  readonly catalogueVersion: number;
  readonly startUrl: string;
  readonly outcome: JourneyOutcome;
  readonly startedAt: string;
  readonly finishedAt: string;
  readonly environment: ObservationEnvironment;
  readonly evidence: Evidence;
  readonly artefacts: readonly StoredArtefact[];
  readonly redactions: number;
  readonly dropped: DroppedCounts;
  readonly correlationId: string;
};

export type ObservationStore = {
  // Rejects when an observation with the same id is already stored.
  record(observation: Observation): Promise<void>;
  get(id: string): Promise<Observation | undefined>;
  // Newest startedAt first, ties by id descending, at most limit.
  recent(limit: number): Promise<readonly Observation[]>;
};

// req-016: one signal per Candidate finding, with the observation it came from.
export type FindingSignal = {
  readonly findingId: string;
  readonly observationId: string;
  readonly entryId: string;
  readonly viewport: Viewport;
  readonly browser: Browser;
  readonly category: SignalCategory;
  readonly message: string;
  readonly url: string;
  readonly recordedAt: string;
};

export type FindingSignalStore = {
  // Rejects when a signal for the same findingId is already stored.
  record(signal: FindingSignal): Promise<void>;
  get(findingId: string): Promise<FindingSignal | undefined>;
};

export type RawJourney = RawEvidence & {
  readonly outcome: JourneyOutcome;
  readonly startUrl: string;
  readonly startedAt: string;
  readonly finishedAt: string;
  readonly environment: ObservationEnvironment;
};

export type RecordObservationCommand = {
  readonly selection: CoverageSelection;
  readonly raw: RawJourney;
  readonly correlationId: string;
};

export type RecordObservationOutcome =
  | { readonly kind: "recorded"; readonly observation: Observation }
  | { readonly kind: "invalid-command"; readonly detail: string };

export type JourneyRequest = {
  readonly entry: CoverageEntry;
  readonly viewport: Viewport;
  readonly browser: Browser;
  readonly startUrl: string;
  readonly timeoutMs: number;
};

export type JourneyRunner = { run(request: JourneyRequest): Promise<RawJourney> };

// req-017: triage decisions and the dedup registry.
export type TriageDecisionRecordKind = "promoted" | "deferred" | "merged" | "rejected";

export type TriageDecision = {
  readonly id: string;
  readonly findingId: string;
  readonly primaryFindingId: string | null;
  readonly observationId: string;
  readonly dedupKey: string;
  readonly decision: TriageDecisionRecordKind;
  readonly reason: string;
  readonly policyVersion: string;
  readonly severity: Severity;
  readonly confidence: Confidence;
  readonly reproducibility: Reproducibility;
  readonly customerImpact: Level | null;
  readonly owner: string | null;
  readonly sightings: number;
  readonly actorId: string;
  readonly correlationId: string;
  readonly decidedAt: string;
};

export type TriageRegistration = { readonly primaryFindingId: string; readonly sightings: number };

export type TriageStore = {
  // First call for a key sets the primary. Repeat (key, observationId) pairs do not add a sighting.
  register(dedupKey: string, findingId: string, observationId: string, at: string): Promise<TriageRegistration>;
  record(decision: TriageDecision): Promise<void>;
  // Record order.
  decisions(findingId: string): Promise<readonly TriageDecision[]>;
};

// req-020: the model gateway ports.
export const MODEL_FAILURE_CATEGORIES = Object.freeze([
  "timeout", "rate-limited", "auth", "invalid-request", "provider-error", "network", "refusal", "truncated",
] as const);
export type ModelFailureCategory = (typeof MODEL_FAILURE_CATEGORIES)[number];

export type ModelRequest = {
  readonly modelId: string;
  readonly instructions: string;
  readonly untrusted: string;
  readonly maxOutputTokens: number;
  readonly timeoutMs: number;
};

export type ModelResponse =
  | { readonly kind: "completed"; readonly text: string; readonly inputTokens: number; readonly outputTokens: number }
  | { readonly kind: "failed"; readonly category: ModelFailureCategory; readonly detail: string };

export type ModelProvider = {
  readonly name: string;
  complete(request: ModelRequest): Promise<ModelResponse>;
};

export type ModelCallOutcome = "accepted" | "refused" | "rejected" | "failed" | "denied";

export type ModelCall = {
  readonly id: string;
  readonly promptId: string;
  readonly promptVersion: string;
  readonly provider: string;
  readonly modelId: string;
  readonly actorId: string;
  readonly role: Role;
  readonly correlationId: string;
  readonly startedAt: string;
  readonly latencyMs: number;
  readonly inputDigest: string;
  readonly redactions: number;
  readonly inputTokens: number;
  readonly outputTokens: number;
  readonly estimatedCostUsd: number;
  readonly outcome: ModelCallOutcome;
  readonly reason: string | null;
  readonly failureCategory: ModelFailureCategory | null;
  readonly output: OutputValue | null;
};

export type ModelCallStore = {
  // Rejects a second call with the same id.
  record(call: ModelCall): Promise<void>;
  get(id: string): Promise<ModelCall | undefined>;
  // startedAt ascending, ties by id.
  forCorrelation(correlationId: string): Promise<readonly ModelCall[]>;
  // Sum of estimatedCostUsd for calls whose startedAt is at or after `since`, rounded to 6 decimal places.
  spentSince(since: string): Promise<number>;
};

export type WorkspaceSpec = {
  readonly remoteUrl: string;
  readonly baseBranch: string;
  readonly checkCommand: readonly string[]; // argument list, no shell
  readonly checkTimeoutMs: number;
};

export type CheckResult = CheckRun & { readonly output: string }; // output cut at 20,000 characters

export type FixWorkspace = {
  read(path: string): Promise<string | undefined>; // undefined for a missing file
  write(path: string, text: string): Promise<void>;
  runCheck(): Promise<CheckResult>;
  commitAndPush(branch: string, message: string): Promise<void>; // commits only written paths, replaces the remote branch
  dispose(): Promise<void>;
};

export type FixWorkspaceFactory = { prepare(spec: WorkspaceSpec): Promise<FixWorkspace> };

export type PullRequestRef = { readonly number: number; readonly url: string };
export type OpenPullRequest = {
  readonly branch: string;
  readonly base: string;
  readonly title: string;
  readonly body: string;
};
export type PullRequestHost = {
  findOpen(branch: string): Promise<PullRequestRef | undefined>;
  open(request: OpenPullRequest): Promise<PullRequestRef>;
};

// req-027: worker controls and checkpoints.
export type WorkerStepKind = "discovery" | "triage" | "fix";
export type WorkerStep =
  | { readonly kind: "discovery"; readonly command: RunDiscoveryCommand }
  | { readonly kind: "triage"; readonly command: TriageFindingCommand }
  | { readonly kind: "fix"; readonly command: FixFindingCommand };

export type WorkerControl = {
  readonly workerId: string;
  readonly state: WorkerState;
  readonly version: number;
  readonly updatedAt: string;
};

export type WorkerControlEvent = {
  readonly id: string;
  readonly workerId: string;
  readonly command: WorkerCommand;
  readonly from: WorkerState;
  readonly to: WorkerState;
  readonly actorId: string;
  readonly role: Role;
  readonly reason: string;
  readonly correlationId: string;
  readonly occurredAt: string;
};

export type CheckpointStatus = "started" | "finished" | "failed";

export type Checkpoint = {
  readonly id: string;
  readonly workerId: string;
  readonly step: WorkerStep;
  readonly replayOf: string | null;
  readonly correlationId: string;
  readonly startedAt: string;
  readonly finishedAt: string | null;
  readonly status: CheckpointStatus;
  readonly outcomeKind: string | null;
  readonly errorType: string | null;
};

export type CheckpointResult = {
  readonly status: "finished" | "failed";
  readonly finishedAt: string;
  readonly outcomeKind: string | null;
  readonly errorType: string | null;
};

export type ApplyControlResult = { readonly kind: "ok" } | { readonly kind: "conflict" };

export type WorkerStore = {
  getControl(workerId: string): Promise<WorkerControl | undefined>;
  // Writes the new state and the event in one transaction. expectedVersion 0 means no stored control.
  applyControl(event: WorkerControlEvent, expectedVersion: number): Promise<ApplyControlResult>;
  // Oldest first.
  controlEvents(workerId: string): Promise<readonly WorkerControlEvent[]>;
  startCheckpoint(checkpoint: Checkpoint): Promise<void>;
  finishCheckpoint(id: string, result: CheckpointResult): Promise<void>;
  getCheckpoint(id: string): Promise<Checkpoint | undefined>;
  // Newest first, at most limit.
  checkpoints(workerId: string, limit: number): Promise<readonly Checkpoint[]>;
  // Removes finished and failed checkpoints whose finishedAt is before `before`.
  // Keeps any checkpoint that a kept checkpoint names in replayOf, through the whole chain.
  // Never removes a started checkpoint or a control event. Returns the removed count.
  pruneCheckpoints(before: string): Promise<number>;
};
