import type { Dependencies, OperatorDirectory } from "@ravintio/application";
import { FakeJourneyRunner } from "./fake-journey-runner.ts";
import { FakeFixWorkspaceFactory } from "./fake-fix-workspace.ts";
import { FakePullRequestHost } from "./fake-pull-request-host.ts";
import { FixedClock } from "./fixed-clock.ts";
import { InMemoryCoverageSelectionStore } from "./in-memory-coverage-selection-store.ts";
import { InMemoryEvidenceStore } from "./in-memory-evidence-store.ts";
import { InMemoryFindingSignalStore } from "./in-memory-finding-signal-store.ts";
import { InMemoryFindingStore } from "./in-memory-finding-store.ts";
import { InMemoryLeaseStore } from "./in-memory-lease-store.ts";
import { InMemoryModelCallStore } from "./in-memory-model-call-store.ts";
import { InMemoryObservationStore } from "./in-memory-observation-store.ts";
import { InMemoryOperatorDirectory } from "./in-memory-operator-directory.ts";
import { InMemoryTriageStore } from "./in-memory-triage-store.ts";
import { InMemoryWorkerStore } from "./in-memory-worker-store.ts";
import { RecordingSecuritySink } from "./recording-security-sink.ts";
import { RecordingTelemetry } from "./recording-telemetry.ts";
import { ScriptedModelProvider } from "./scripted-model-provider.ts";
import { SequentialIds } from "./sequential-ids.ts";

export const FIXED_TIME = "2026-01-01T00:00:00.000Z";

export function fakeDependencies(overrides: { operators?: OperatorDirectory } = {}): Dependencies & {
  store: InMemoryFindingStore;
  ids: SequentialIds;
  security: RecordingSecuritySink;
  leases: InMemoryLeaseStore;
  coverage: InMemoryCoverageSelectionStore;
  evidence: InMemoryEvidenceStore;
  observations: InMemoryObservationStore;
  journeys: FakeJourneyRunner;
  signals: InMemoryFindingSignalStore;
  triage: InMemoryTriageStore;
  models: ScriptedModelProvider;
  modelCalls: InMemoryModelCallStore;
  workspaces: FakeFixWorkspaceFactory;
  pullRequests: FakePullRequestHost;
  telemetry: RecordingTelemetry;
  workers: InMemoryWorkerStore;
} {
  return {
    store: new InMemoryFindingStore(),
    clock: new FixedClock(FIXED_TIME),
    ids: new SequentialIds("finding"),
    security: new RecordingSecuritySink(),
    leases: new InMemoryLeaseStore(),
    coverage: new InMemoryCoverageSelectionStore(),
    evidence: new InMemoryEvidenceStore(),
    observations: new InMemoryObservationStore(),
    journeys: new FakeJourneyRunner(),
    signals: new InMemoryFindingSignalStore(),
    triage: new InMemoryTriageStore(),
    models: new ScriptedModelProvider(),
    modelCalls: new InMemoryModelCallStore(),
    workspaces: new FakeFixWorkspaceFactory(),
    pullRequests: new FakePullRequestHost(),
    telemetry: new RecordingTelemetry(),
    workers: new InMemoryWorkerStore(),
    operators: overrides.operators ?? new InMemoryOperatorDirectory(["operator-1"]),
  };
}
