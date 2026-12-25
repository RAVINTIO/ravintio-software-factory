// REGRESSION-CANDIDATE: covers the run-as user of a root worker and the root refusal
import { execFileSync } from "node:child_process";
import { promises as fs, readdirSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { WorkspaceSpec } from "@ravintio/application";
import { GitFixWorkspaceFactory, ROOT_REFUSAL, sandboxCommand } from "../src/index.ts";
import { hostProbe, hostSandbox, isRoot, RUN_AS_TEST_USER, sandboxNode } from "./sandbox-host.ts";

const SETPRIV = ["--reuid=65534", "--regid=65534", "--clear-groups", "--inh-caps=-all", "--", "unshare"];
const sandboxUid = (file: string) => fs.stat(file).then((s) => s.uid);

describe("req-045 unprivileged-check-user: AC-1 a root worker drops to runAs", () => {
  it("req-045 AC-1 uid 0 with runAs starts with setpriv, then unshare", () => {
    const built = sandboxCommand("pnpm", ["test"], { timeoutMs: 1000, uid: 0, options: { runAs: RUN_AS_TEST_USER } });
    expect(built.file).toBe("setpriv");
    expect(built.args.slice(0, SETPRIV.length)).toEqual(SETPRIV);
    expect(built.args.slice(-3)).toEqual(["--", "pnpm", "test"]);
  });

  it("req-045 AC-1 a setpriv tool path replaces the bare name", () => {
    const built = sandboxCommand("t", [], { timeoutMs: 1000, uid: 0, options: { runAs: RUN_AS_TEST_USER, tools: { setpriv: "/opt/s" } } });
    expect(built.file).toBe("/opt/s");
  });

  it("req-045 AC-1 a non-root worker ignores runAs", () => {
    const built = sandboxCommand("t", [], { timeoutMs: 1000, uid: 1000, options: { runAs: RUN_AS_TEST_USER } });
    expect(built.file).toBe("unshare");
    expect(built.args).not.toContain("--reuid=65534");
  });

  it.each([
    [{ uid: 0, gid: 65534 }, "invalid runAs uid"],
    [{ uid: 65534, gid: 0 }, "invalid runAs gid"],
    [{ uid: -1, gid: 65534 }, "invalid runAs uid"],
    [{ uid: 65534, gid: 1.5 }, "invalid runAs gid"],
  ])("req-045 AC-1 runAs %j throws %s", (runAs, message) => {
    expect(() => sandboxCommand("t", [], { timeoutMs: 1000, uid: 0, options: { runAs } })).toThrow(message);
  });
});

describe("req-045 unprivileged-check-user: AC-2 a root worker with no runAs gets no check", () => {
  it("req-045 AC-2 uid 0 with no runAs throws the refusal", () => {
    expect(() => sandboxCommand("t", [], { timeoutMs: 1000, uid: 0, options: {} })).toThrow(ROOT_REFUSAL);
    expect(ROOT_REFUSAL).toBe("check sandbox refuses to run as root without runAs");
  });
});

describe("req-045 unprivileged-check-user: the workspace on this host", () => {
  let root = "";
  let bare = "";
  let ready = false;

  function git(cwd: string, args: readonly string[]): string {
    return execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", ...args], { cwd, encoding: "utf8" });
  }

  function spec(checkCommand: readonly string[]): WorkspaceSpec {
    return { remoteUrl: bare, baseBranch: "main", checkCommand, checkTimeoutMs: 20_000 };
  }

  beforeAll(async () => {
    ready = (await hostProbe()).kind === "ready";
    root = await fs.mkdtemp(path.join(os.tmpdir(), "req045-"));
    await fs.chmod(root, 0o755);
    bare = path.join(root, "remote.git");
    const seed = path.join(root, "seed");
    await fs.mkdir(path.join(root, "work"));
    await fs.mkdir(path.join(seed, "src"), { recursive: true });
    git(root, ["init", "--bare", "-b", "main", bare]);
    git(seed, ["init", "-b", "main"]);
    await fs.writeFile(path.join(seed, "src", "a.ts"), "one\n");
    git(seed, ["add", "."]);
    git(seed, ["commit", "-m", "seed"]);
    git(seed, ["push", bare, "main"]);
  });

  afterAll(async () => {
    await fs.rm(root, { recursive: true, force: true });
  });

  // The one clone folder under work while a test holds its workspace open.
  function cloneRoot(): string {
    const [name] = readdirSync(path.join(root, "work"));
    if (name === undefined) throw new Error("no clone");
    return path.join(root, "work", name);
  }

  it("req-045 AC-2 a root worker with no runAs throws, and the check never starts", async (ctx) => {
    if (!isRoot) ctx.skip();
    const marker = path.join(root, "started");
    const ws = await new GitFixWorkspaceFactory({ workRoot: path.join(root, "work") }).prepare(
      spec(["sh", "-c", `touch ${marker}`]),
    );
    try {
      await expect(ws.runCheck()).rejects.toThrow(ROOT_REFUSAL);
      await expect(fs.access(marker)).rejects.toThrow();
    } finally {
      await ws.dispose();
    }
  });

  it("req-045 AC-2 a sandbox that cannot start throws, so the check never runs outside it", async () => {
    const marker = path.join(root, "started-missing-tool");
    const ws = await new GitFixWorkspaceFactory({
      workRoot: path.join(root, "work"),
      sandbox: hostSandbox({ tools: { unshare: "/nonexistent/unshare" } }),
    }).prepare(spec(["sh", "-c", `touch ${marker}`]));
    try {
      await expect(ws.runCheck()).rejects.toThrow(/^check sandbox unavailable: .*\/nonexistent\/unshare/);
      await expect(fs.access(marker)).rejects.toThrow();
    } finally {
      await ws.dispose();
    }
  });

  it("req-045 AC-3 the check runs as a non-root user, writes in the clone, and the push still works", async (ctx) => {
    if (!ready) ctx.skip();
    const script = 'require("node:fs").writeFileSync("out.txt","x")';
    const ws = await new GitFixWorkspaceFactory({ workRoot: path.join(root, "work"), sandbox: hostSandbox() }).prepare(
      spec([sandboxNode(), "-e", script]),
    );
    try {
      await ws.write("src/a.ts", "two\n");
      const result = await ws.runCheck();
      expect(result.exitCode).toBe(0);
      const uid = await sandboxUid(path.join(cloneRoot(), "out.txt"));
      expect(uid).not.toBe(0);
      if (isRoot) expect(uid).toBe(RUN_AS_TEST_USER.uid);
      expect(await ws.read("out.txt")).toBe("x");
      await ws.commitAndPush("fix/f-045", "Fix f-045");
      expect(git(bare, ["show", "fix/f-045:src/a.ts"])).toBe("two\n");
      expect(git(bare, ["diff", "--name-only", "main", "fix/f-045"]).trim()).toBe("src/a.ts");
    } finally {
      await ws.dispose();
    }
  });

  it("req-045 AC-3 a root worker gives every path of the clone but .git to runAs before the check", async (ctx) => {
    if (!isRoot || !ready) ctx.skip();
    const ws = await new GitFixWorkspaceFactory({ workRoot: path.join(root, "work"), sandbox: hostSandbox() }).prepare(spec(["true"]));
    try {
      await ws.write("src/new/b.ts", "b\n");
      const result = await ws.runCheck();
      expect(result.exitCode).toBe(0);
      const clone = cloneRoot();
      for (const rel of ["", "src", "src/a.ts", "src/new", "src/new/b.ts"]) {
        expect(await sandboxUid(path.join(clone, rel))).toBe(RUN_AS_TEST_USER.uid);
      }
      expect(await sandboxUid(path.join(clone, ".git"))).toBe(0);
      expect(await sandboxUid(path.join(clone, ".git", "config"))).toBe(0);
    } finally {
      await ws.dispose();
    }
  });

  it("req-045 AC-3 a check that swaps a top-level written file for a link cannot change what the push holds", async (ctx) => {
    if (!ready) ctx.skip();
    const ws = await new GitFixWorkspaceFactory({ workRoot: path.join(root, "work"), sandbox: hostSandbox() }).prepare(
      spec(["sh", "-c", "ln -sf /etc/hostname top.ts"]),
    );
    try {
      await ws.write("top.ts", "checked\n");
      expect((await ws.runCheck()).exitCode).toBe(0);
      await ws.commitAndPush("fix/f-link", "Fix f-link");
      expect(git(bare, ["show", "fix/f-link:top.ts"])).toBe("checked\n");
      expect(git(bare, ["ls-tree", "fix/f-link", "top.ts"]).split(" ")[0]).toBe("100644");
    } finally {
      await ws.dispose();
    }
  });

  it("req-045 AC-3 a check that rewrites a written file cannot change what the push holds", async (ctx) => {
    if (!ready) ctx.skip();
    const ws = await new GitFixWorkspaceFactory({ workRoot: path.join(root, "work"), sandbox: hostSandbox() }).prepare(
      spec(["sh", "-c", "echo tampered > src/a.ts"]),
    );
    try {
      await ws.write("src/a.ts", "checked\n");
      expect((await ws.runCheck()).exitCode).toBe(0);
      expect(await ws.read("src/a.ts")).toBe("tampered\n");
      await ws.commitAndPush("fix/f-tamper", "Fix f-tamper");
      expect(git(bare, ["show", "fix/f-tamper:src/a.ts"])).toBe("checked\n");
    } finally {
      await ws.dispose();
    }
  });
});
