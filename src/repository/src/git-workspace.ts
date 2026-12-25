import { execFile } from "node:child_process";
import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import type { CheckResult, FixWorkspace, FixWorkspaceFactory, WorkspaceSpec } from "@ravintio/application";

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

async function git(cwd: string | undefined, args: readonly string[]): Promise<void> {
  const out = await run("git", args, cwd === undefined ? {} : { cwd });
  if (out.code !== 0) {
    throw new Error(`git ${args[0] ?? ""} failed with exit code ${out.code ?? "none"}`);
  }
}

class GitFixWorkspace implements FixWorkspace {
  private readonly root: string;
  private readonly spec: WorkspaceSpec;
  private readonly written = new Set<string>();

  constructor(root: string, spec: WorkspaceSpec) {
    this.root = root;
    this.spec = spec;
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
    this.written.add(path.relative(this.root, full));
  }

  async runCheck(): Promise<CheckResult> {
    const [command, ...args] = this.spec.checkCommand;
    if (command === undefined) throw new Error("check command is empty");
    const out = await run(command, args, {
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
    const paths = [...this.written];
    await git(this.root, ["checkout", "-B", branch]);
    await git(this.root, ["add", "--", ...paths]);
    await git(this.root, ["commit", "-m", message]);
    await git(this.root, ["push", "--force", "origin", branch]);
  }

  async dispose(): Promise<void> {
    await fs.rm(this.root, { recursive: true, force: true });
  }
}

export type GitFixWorkspaceFactoryOptions = { readonly workRoot?: string };

export class GitFixWorkspaceFactory implements FixWorkspaceFactory {
  private readonly workRoot: string;

  constructor(options: GitFixWorkspaceFactoryOptions = {}) {
    this.workRoot = options.workRoot ?? os.tmpdir();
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
    return new GitFixWorkspace(dir, spec);
  }
}
