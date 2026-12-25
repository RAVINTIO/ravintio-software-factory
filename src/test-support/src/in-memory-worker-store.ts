import type {
  ApplyControlResult,
  Checkpoint,
  CheckpointResult,
  WorkerControl,
  WorkerControlEvent,
  WorkerStore,
} from "@ravintio/application";

const copy = <T>(value: T): T => structuredClone(value);

export class InMemoryWorkerStore implements WorkerStore {
  private readonly controls = new Map<string, WorkerControl>();
  private readonly events: WorkerControlEvent[] = [];
  private readonly records = new Map<string, Checkpoint>();

  async getControl(workerId: string): Promise<WorkerControl | undefined> {
    const control = this.controls.get(workerId);
    return control === undefined ? undefined : copy(control);
  }

  async applyControl(event: WorkerControlEvent, expectedVersion: number): Promise<ApplyControlResult> {
    if ((this.controls.get(event.workerId)?.version ?? 0) !== expectedVersion) return { kind: "conflict" };
    this.controls.set(event.workerId, {
      workerId: event.workerId,
      state: event.to,
      version: expectedVersion + 1,
      updatedAt: event.occurredAt,
    });
    this.events.push(copy(event));
    return { kind: "ok" };
  }

  async controlEvents(workerId: string): Promise<readonly WorkerControlEvent[]> {
    return this.events.filter((event) => event.workerId === workerId).map(copy);
  }

  async startCheckpoint(checkpoint: Checkpoint): Promise<void> {
    if (this.records.has(checkpoint.id)) throw new Error(`duplicate checkpoint id: ${checkpoint.id}`);
    this.records.set(checkpoint.id, copy(checkpoint));
  }

  async finishCheckpoint(id: string, result: CheckpointResult): Promise<void> {
    const checkpoint = this.records.get(id);
    if (checkpoint !== undefined) this.records.set(id, { ...checkpoint, ...copy(result) });
  }

  async getCheckpoint(id: string): Promise<Checkpoint | undefined> {
    const checkpoint = this.records.get(id);
    return checkpoint === undefined ? undefined : copy(checkpoint);
  }

  async checkpoints(workerId: string, limit: number): Promise<readonly Checkpoint[]> {
    return [...this.records.values()]
      .filter((checkpoint) => checkpoint.workerId === workerId)
      .reverse()
      .slice(0, limit)
      .map(copy);
  }

  async pruneCheckpoints(before: string): Promise<number> {
    const cutoff = Date.parse(before);
    const kept = new Set<string>();
    for (const checkpoint of this.records.values()) {
      if (checkpoint.finishedAt !== null && Date.parse(checkpoint.finishedAt) < cutoff) continue;
      let next: Checkpoint | undefined = checkpoint;
      while (next !== undefined && !kept.has(next.id)) {
        kept.add(next.id);
        next = next.replayOf === null ? undefined : this.records.get(next.replayOf);
      }
    }
    const removed = [...this.records.keys()].filter((id) => !kept.has(id));
    for (const id of removed) this.records.delete(id);
    return removed.length;
  }
}
