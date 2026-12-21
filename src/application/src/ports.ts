import type {
  Browser,
  Catalogue,
  CoverageEntry,
  DroppedCounts,
  Evidence,
  Finding,
  FindingState,
  JourneyOutcome,
  Lease,
  LeaseRejectionReason,
  ModelMetadata,
  RawEvidence,
  RejectionReason,
  Role,
  SelectionRationale,
  SignalCategory,
  TransitionEvent,
  Viewport,
} from "@ravintio/domain";

export type Outcome =
  | { readonly kind: "committed"; readonly finding: Finding; readonly event: TransitionEvent }
  | { readonly kind: "rejected"; readonly reason: RejectionReason; readonly detail: string }
  | { readonly kind: "version-conflict"; readonly expectedVersion: number; readonly actualVersion: number }
  | { readonly kind: "not-found"; readonly findingId: string }
  | { readonly kind: "invalid-command"; readonly detail: string };

export type SecurityEvent =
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
  record(event: SecurityEvent): Promise<void>;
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
