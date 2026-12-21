import type { CheckResult, FixWorkspace, FixWorkspaceFactory, WorkspaceSpec } from "@ravintio/application";

export type FakeWorkspaceShared = {
  readonly checks: CheckResult[];
  failRunCheck: boolean;
};

export class FakeFixWorkspace implements FixWorkspace {
  readonly writes: { path: string; text: string }[] = [];
  readonly pushes: { branch: string; message: string }[] = [];
  checks = 0;
  disposed = false;
  private readonly files: Map<string, string>;
  private readonly shared: FakeWorkspaceShared;

  constructor(files: Record<string, string>, shared: FakeWorkspaceShared) {
    this.files = new Map(Object.entries(files));
    this.shared = shared;
  }

  async read(path: string): Promise<string | undefined> {
    return this.files.get(path);
  }

  async write(path: string, text: string): Promise<void> {
    this.writes.push({ path, text });
    this.files.set(path, text);
  }

  async runCheck(): Promise<CheckResult> {
    this.checks += 1;
    if (this.shared.failRunCheck) {
      this.shared.failRunCheck = false;
      throw new Error("fake workspace: runCheck failed");
    }
    return this.shared.checks.shift() ?? { exitCode: 0, timedOut: false, output: "" };
  }

  async commitAndPush(branch: string, message: string): Promise<void> {
    this.pushes.push({ branch, message });
  }

  async dispose(): Promise<void> {
    this.disposed = true;
  }
}

export class FakeFixWorkspaceFactory implements FixWorkspaceFactory {
  readonly prepared: WorkspaceSpec[] = [];
  readonly created: FakeFixWorkspace[] = [];
  private files: Record<string, string> = {};
  private failPrepare = false;
  private readonly shared: FakeWorkspaceShared = { checks: [], failRunCheck: false };

  setFiles(files: Record<string, string>): void {
    this.files = { ...files };
  }

  queueCheck(result: CheckResult): void {
    this.shared.checks.push(result);
  }

  failNext(call: "prepare" | "runCheck"): void {
    if (call === "prepare") this.failPrepare = true;
    else this.shared.failRunCheck = true;
  }

  async prepare(spec: WorkspaceSpec): Promise<FakeFixWorkspace> {
    this.prepared.push(spec);
    if (this.failPrepare) {
      this.failPrepare = false;
      throw new Error("fake workspace: prepare failed");
    }
    const workspace = new FakeFixWorkspace(this.files, this.shared);
    this.created.push(workspace);
    return workspace;
  }
}
