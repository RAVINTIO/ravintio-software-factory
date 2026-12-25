import { execFile } from "node:child_process";
import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import type { CheckResult, FixWorkspace, FixWorkspaceFactory, WorkspaceSpec } from "@ravintio/application";
import { type CheckSandboxOptions, probeCheckSandbox, sandboxCommand } from "./check-sandbox.ts";

const OUTPUT_LIMIT = 20_000;
const MAX_BUFFER = 64 * 1024 * 1024;
const IDENTITY = "ravintio-fixer";

type ExecOutcome = { code: number | null; timedOut: boolean; stdout: string; stderr: string };

function run(
  file: string,
  args: readonly string[],
  options: { cwd?: string; env?: NodeJS.ProcessEnv; timeout?: number },
): Promise<ExecOutcome> {
  return new Promise((resolve) => {
    execFile(
      file,
      [...args],
      { ...options, killSignal: "SIGKILL", maxBuffer: MAX_BUFFER, encoding: "utf8" },
      (error, stdout, stderr) => {
        if (error === null) {
          resolve({ code: 0, timedOut: false, stdout, stderr });
          return;
        }
        const e = error as NodeJS.ErrnoException & { killed?: boolean };
        const code = typeof e.code === "number" ? e.code : null;
        resolve({ code, timedOut: e.killed === true && code === null, stdout, stderr });
      },
    );
  });
}

// The clone may belong to the run-as user, so git trusts it by name (ADR-0040).
async function git(cwd: string | undefined, args: readonly string[]): Promise<void> {
  const out = await run("git", cwd === undefined ? args : ["-c", `safe.directory=${cwd}`, ...args], cwd === undefined ? {} : { cwd });
  if (out.code !== 0) {
    throw new Error(`git ${args[0] ?? ""} failed with exit code ${out.code ?? "none"}`);
  }
}

class GitFixWorkspace implements FixWorkspace {
  private readonly root: string;
  private readonly spec: WorkspaceSpec;
  private readonly sandbox: CheckSandboxOptions;
  // Each written path and its text. The push restores this text, so a check cannot change what ships.
  private readonly written = new Map<string, string>();

  constructor(root: string, spec: WorkspaceSpec, sandbox: CheckSandboxOptions) {
    this.root = root;
    this.spec = spec;
    this.sandbox = sandbox;
  }

  private resolve(file: string): string {
    const full = path.resolve(this.root, file);
    const rel = path.relative(this.root, full);
    if (rel === "" || rel.startsWith("..") || path.isAbsolute(rel)) {
      throw new Error("path is outside the workspace");
    }
    if (rel.split(path.sep)[0] === ".git") {
      throw new Error("path is inside .git");
    }
    return full;
  }

  /** Rejects a path that reaches outside the clone through a symbolic link. */
  private async contained(file: string): Promise<string> {
    const full = this.resolve(file);
    const root = await fs.realpath(this.root);
    let probe = full;
    for (;;) {
      try {
        const real = await fs.realpath(probe);
        const rel = path.relative(root, real);
        if (rel.startsWith("..") || path.isAbsolute(rel) || rel.split(path.sep)[0] === ".git") {
          throw new Error("path leaves the workspace through a link");
        }
        return full;
      } catch (e) {
        if ((e as NodeJS.ErrnoException).code !== "ENOENT") throw e;
        const parent = path.dirname(probe);
        if (parent === probe) throw e;
        probe = parent;
      }
    }
  }

  async read(file: string): Promise<string | undefined> {
    const full = await this.contained(file);
    try {
      return await fs.readFile(full, "utf8");
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code === "ENOENT") return undefined;
      throw e;
    }
  }

  async write(file: string, text: string): Promise<void> {
    const full = await this.contained(file);
    await fs.mkdir(path.dirname(full), { recursive: true });
    await fs.writeFile(full, text, "utf8");
    this.written.set(path.relative(this.root, full), text);
  }

  async runCheck(): Promise<CheckResult> {
    const [command, ...args] = this.spec.checkCommand;
    if (command === undefined) throw new Error("check command is empty");
    const uid = process.getuid?.() ?? 0;
    const sandboxed = sandboxCommand(command, args, { timeoutMs: this.spec.checkTimeoutMs, uid, options: this.sandbox });
    // A sandbox that cannot start must give a check error, never a failed check (ADR-0039).
    const probe = await probeCheckSandbox(this.sandbox);
    if (probe.kind === "unavailable") throw new Error(`check sandbox unavailable: ${probe.reason}`);
    const runAs = this.sandbox.runAs;
    if (uid === 0 && runAs !== undefined) await chownTree(this.root, runAs.uid, runAs.gid);
    const out = await run(sandboxed.file, sandboxed.args, {
      cwd: this.root,
      env: { PATH: process.env["PATH"] ?? "", HOME: this.root, CI: "1" },
      timeout: this.spec.checkTimeoutMs,
    });
    return {
      exitCode: out.code,
      timedOut: out.timedOut,
      output: (out.stdout + out.stderr).slice(0, OUTPUT_LIMIT),
    };
  }

  async commitAndPush(branch: string, message: string): Promise<void> {
    const paths = [...this.written.keys()];
    for (const [rel, text] of this.written) {
      // Check the parent, not the file: the check may have swapped the file for a link, and the rm drops it.
      const dir = path.dirname(rel);
      const parent = dir === "." ? this.root : await this.contained(dir);
      await fs.mkdir(parent, { recursive: true });
      const full = path.join(parent, path.basename(rel));
      // Remove first, then create with O_EXCL, so a link that the check left is never followed.
      await fs.rm(full, { recursive: true, force: true });
      await fs.writeFile(full, text, { encoding: "utf8", flag: "wx" });
    }
    await git(this.root, ["checkout", "-B", branch]);
    await git(this.root, ["add", "--", ...paths]);
    await git(this.root, ["commit", "-m", message]);
    await git(this.root, ["push", "--force", "origin", branch]);
  }

  async dispose(): Promise<void> {
    await fs.rm(this.root, { recursive: true, force: true });
  }
}

// Gives every path under root to one user, links included, without following a link.
// The top-level .git stays with the worker, so the check user cannot change it on the host.
async function chownTree(root: string, uid: number, gid: number, top = true): Promise<void> {
  await fs.lchown(root, uid, gid);
  for (const entry of await fs.readdir(root, { withFileTypes: true })) {
    if (top && entry.name === ".git") continue;
    const full = path.join(root, entry.name);
    if (entry.isDirectory()) await chownTree(full, uid, gid, false);
    else await fs.lchown(full, uid, gid);
  }
}

export type GitFixWorkspaceFactoryOptions = { readonly workRoot?: string; readonly sandbox?: CheckSandboxOptions };

export class GitFixWorkspaceFactory implements FixWorkspaceFactory {
  private readonly workRoot: string;
  private readonly sandbox: CheckSandboxOptions;

  constructor(options: GitFixWorkspaceFactoryOptions = {}) {
    this.workRoot = options.workRoot ?? os.tmpdir();
    this.sandbox = options.sandbox ?? {};
  }

  async prepare(spec: WorkspaceSpec): Promise<FixWorkspace> {
    const base = await fs.mkdtemp(path.join(this.workRoot, "fix-"));
    const dir = base;
    try {
      await git(undefined, ["clone", "--depth", "1", "--branch", spec.baseBranch, "--", spec.remoteUrl, dir]);
      await git(dir, ["config", "user.name", IDENTITY]);
      await git(dir, ["config", "user.email", IDENTITY]);
    } catch (e) {
      await fs.rm(base, { recursive: true, force: true });
      throw e;
    }
    return new GitFixWorkspace(dir, spec, this.sandbox);
  }
}
