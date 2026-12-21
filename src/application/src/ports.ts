import type {
  Browser,
  Catalogue,
  Finding,
  FindingState,
  Lease,
  LeaseRejectionReason,
  ModelMetadata,
  RejectionReason,
  Role,
  SelectionRationale,
  TransitionEvent,
  Viewport,
} from "@ravintio/domain";

export type Outcome =
  | { readonly kind: "committed"; readonly finding: Finding; readonly event: TransitionEvent }
  | { readonly kind: "rejected"; readonly reason: RejectionReason; readonly detail: string }
  | { readonly kind: "version-conflict"; readonly expectedVersion: number; readonly actualVersion: number }
  | { readonly kind: "not-found"; readonly findingId: string }
  | { readonly kind: "invalid-command"; readonly detail: string };

export type SecurityEvent = {
  readonly kind: "denied-transition";
  readonly occurredAt: string;
  readonly actorId: string;
  readonly role: Role;
  readonly findingId: string;
  readonly requestedState: FindingState;
  readonly correlationId: string;
  readonly reason: RejectionReason;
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
