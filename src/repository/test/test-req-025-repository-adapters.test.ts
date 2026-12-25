// REGRESSION-CANDIDATE: covers the git workspace and GitHub host adapter bounds (no shell, env allowlist, path containment, two endpoints only)
import { execFileSync } from "node:child_process";
import { promises as fs } from "node:fs";
import http from "node:http";
import type { AddressInfo } from "node:net";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { FixWorkspace, WorkspaceSpec } from "@ravintio/application";
import { GitFixWorkspaceFactory, GitHubPullRequestHost } from "../src/index.ts";
import { hostSandbox, sandboxNode } from "./sandbox-host.ts";

const ID = { "user.name": "t", "user.email": "t@t" };
function git(cwd: string, args: readonly string[]): string {
  return execFileSync("git", ["-c", `user.name=${ID["user.name"]}`, "-c", `user.email=${ID["user.email"]}`, ...args], {
    cwd,
    encoding: "utf8",
  });
}

let root = "";
let bare = "";
let workRoot = "";
const CHECK = [sandboxNode(), "check.mjs"];

function spec(over: Partial<WorkspaceSpec> = {}): WorkspaceSpec {
  return { remoteUrl: bare, baseBranch: "main", checkCommand: CHECK, checkTimeoutMs: 20000, ...over };
}
function factory(): GitFixWorkspaceFactory {
  return new GitFixWorkspaceFactory({ workRoot, sandbox: hostSandbox() });
}

beforeAll(async () => {
  root = await fs.mkdtemp(path.join(os.tmpdir(), "req025-"));
  await fs.chmod(root, 0o755);
  bare = path.join(root, "remote.git");
  workRoot = path.join(root, "work");
  await fs.mkdir(workRoot);
  const seed = path.join(root, "seed");
  await fs.mkdir(seed);
  git(root, ["init", "--bare", "-b", "main", bare]);
  git(seed, ["init", "-b", "main"]);
  await fs.mkdir(path.join(seed, "src"));
  await fs.mkdir(path.join(seed, "test"));
  await fs.writeFile(path.join(seed, "src", "a.ts"), "broken\n");
  await fs.writeFile(path.join(seed, "test", ".gitkeep"), "");
  await fs.writeFile(
    path.join(seed, "check.mjs"),
    'import { readFileSync } from "node:fs";\nprocess.exit(readFileSync("src/a.ts", "utf8").includes("fixed") ? 0 : 1);\n',
  );
  git(seed, ["add", "."]);
  git(seed, ["commit", "-m", "seed"]);
  git(seed, ["remote", "add", "origin", bare]);
  git(seed, ["push", "origin", "main"]);
});

afterAll(async () => {
  await fs.rm(root, { recursive: true, force: true });
});

async function cloneDirs(): Promise<string[]> {
  return fs.readdir(workRoot);
}

describe("req-025-repository-adapters: GitFixWorkspaceFactory", () => {
  it("AC-1: works in a temporary clone, pushes only written paths, and dispose removes the folder", async () => {
    const ws = await factory().prepare(spec());
    expect(await cloneDirs()).toHaveLength(1);
    await ws.write("src/a.ts", "fixed\n");
    const result = await ws.runCheck();
    expect(result.exitCode).toBe(0);
    expect(result.timedOut).toBe(false);
    await ws.commitAndPush("fix/f-1", "fix: a");
    expect(git(bare, ["diff", "--name-only", "main", "fix/f-1"]).trim()).toBe("src/a.ts");
    expect(git(bare, ["show", "fix/f-1:src/a.ts"])).toBe("fixed\n");
    await ws.dispose();
    expect(await cloneDirs()).toHaveLength(0);
  });

  it("AC-2: check env holds only PATH, HOME, and CI", async () => {
    const ws = await factory().prepare(
      spec({ checkCommand: [sandboxNode(), "-e", "console.log(JSON.stringify(Object.keys(process.env)))"] }),
    );
    try {
      const result = await ws.runCheck();
      const keys = JSON.parse(result.output.trim()) as string[];
      for (const k of ["PATH", "HOME", "CI"]) expect(keys).toContain(k);
      for (const k of keys) expect(["PATH", "HOME", "CI"]).toContain(k);
    } finally {
      await ws.dispose();
    }
  });

  it("AC-2: a check that outlives its timeout is killed and reports timedOut", async () => {
    const ws = await factory().prepare(
      spec({ checkCommand: [sandboxNode(), "-e", "setTimeout(()=>{},10000)"], checkTimeoutMs: 300 }),
    );
    try {
      const started = Date.now();
      const result = await ws.runCheck();
      expect(result.timedOut).toBe(true);
      expect(result.exitCode).toBeNull();
      expect(Date.now() - started).toBeLessThan(8000);
    } finally {
      await ws.dispose();
    }
  });

  it("AC-2: a write outside the clone throws", async () => {
    const ws = await factory().prepare(spec());
    try {
      await expect(ws.write("../x", "no")).rejects.toThrow();
      await expect(ws.read("../x")).rejects.toThrow();
    } finally {
      await ws.dispose();
    }
  });

  it("read of a missing file gives undefined", async () => {
    const ws = await factory().prepare(spec());
    try {
      expect(await ws.read("src/missing.ts")).toBeUndefined();
      expect(await ws.read("src/a.ts")).toBe("broken\n");
    } finally {
      await ws.dispose();
    }
  });

  it("read and write into .git throw", async () => {
    const ws = await factory().prepare(spec());
    try {
      await expect(ws.read(".git/config")).rejects.toThrow();
      await expect(ws.write(".git/hooks/pre-commit", "x")).rejects.toThrow();
    } finally {
      await ws.dispose();
    }
  });

  it("read and write through a link that leaves the clone throw", async () => {
    const before = new Set(await fs.readdir(workRoot));
    const ws = await factory().prepare(spec());
    const outside = await fs.mkdtemp(path.join(os.tmpdir(), "outside-"));
    try {
      const clone = (await fs.readdir(workRoot)).find((name) => !before.has(name));
      expect(clone).toBeDefined();
      await fs.writeFile(path.join(outside, "secret.txt"), "keep\n");
      await fs.symlink(outside, path.join(workRoot, clone ?? "", "out"));
      await expect(ws.write("out/x.ts", "no")).rejects.toThrow(/link/);
      await expect(ws.read("out/secret.txt")).rejects.toThrow(/link/);
      await expect(fs.access(path.join(outside, "x.ts"))).rejects.toThrow();
    } finally {
      await ws.dispose();
      await fs.rm(outside, { recursive: true, force: true });
    }
  });

  it("write creates parent folders", async () => {
    const ws = await factory().prepare(spec());
    try {
      await ws.write("src/deep/er/b.ts", "b\n");
      expect(await ws.read("src/deep/er/b.ts")).toBe("b\n");
    } finally {
      await ws.dispose();
    }
  });

  it("runCheck passes arguments literally with no shell", async () => {
    const ws = await factory().prepare(
      spec({ checkCommand: [sandboxNode(), "-e", "console.log(process.argv.slice(1).join('|'))", "$HOME;echo pwned"] }),
    );
    try {
      const result = await ws.runCheck();
      expect(result.output.trim()).toBe("$HOME;echo pwned");
    } finally {
      await ws.dispose();
    }
  });

  it("runCheck cuts output at 20,000 characters", async () => {
    const ws = await factory().prepare(
      spec({ checkCommand: [sandboxNode(), "-e", "process.stdout.write('x'.repeat(30000))"] }),
    );
    try {
      const result = await ws.runCheck();
      expect(result.output).toHaveLength(20000);
    } finally {
      await ws.dispose();
    }
  });

  it("runCheck passes the exit code through", async () => {
    const ws = await factory().prepare(spec({ checkCommand: [sandboxNode(), "-e", "process.exit(3)"] }));
    try {
      const result = await ws.runCheck();
      expect(result.exitCode).toBe(3);
      expect(result.timedOut).toBe(false);
    } finally {
      await ws.dispose();
    }
  });

  it("commitAndPush adds only written paths when another untracked file exists", async () => {
    const ws = await factory().prepare(spec());
    try {
      const [dir] = await cloneDirs();
      expect(dir).toBeDefined();
      await fs.writeFile(path.join(workRoot, dir as string, "stray.txt"), "stray\n");
      await ws.write("src/c.ts", "c\n");
      await ws.commitAndPush("fix/f-stray", "fix: c");
      expect(git(bare, ["diff", "--name-only", "main", "fix/f-stray"]).trim()).toBe("src/c.ts");
    } finally {
      await ws.dispose();
    }
  });

  it("commit author is ravintio-fixer", async () => {
    const ws = await factory().prepare(spec());
    try {
      await ws.write("src/d.ts", "d\n");
      await ws.commitAndPush("fix/f-author", "fix: d");
      expect(git(bare, ["log", "-1", "--format=%an|%ae|%cn|%ce", "fix/f-author"]).trim()).toBe(
        "ravintio-fixer|ravintio-fixer|ravintio-fixer|ravintio-fixer",
      );
    } finally {
      await ws.dispose();
    }
  });

  it("push replaces an existing remote branch", async () => {
    const first: FixWorkspace = await factory().prepare(spec());
    const second: FixWorkspace = await factory().prepare(spec());
    try {
      await first.write("src/e.ts", "one\n");
      await first.commitAndPush("fix/f-force", "fix: one");
      await second.write("src/e.ts", "two\n");
      await second.commitAndPush("fix/f-force", "fix: two");
      expect(git(bare, ["show", "fix/f-force:src/e.ts"])).toBe("two\n");
    } finally {
      await first.dispose();
      await second.dispose();
    }
  });

  it("a failing git call throws naming the subcommand", async () => {
    await expect(factory().prepare(spec({ remoteUrl: path.join(root, "no-such.git") }))).rejects.toThrow(/clone/);
  });

  it("dispose twice is safe", async () => {
    const ws = await factory().prepare(spec());
    await ws.dispose();
    await expect(ws.dispose()).resolves.toBeUndefined();
  });
});

type Seen = { method: string; url: string; headers: http.IncomingHttpHeaders; body: string };

describe("req-025-repository-adapters: GitHubPullRequestHost", () => {
  let server: http.Server;
  let baseURL = "";
  const seen: Seen[] = [];
  let responses: Array<{ status: number; body: string }> = [];

  beforeAll(async () => {
    server = http.createServer((req, res) => {
      const chunks: Buffer[] = [];
      req.on("data", (c: Buffer) => chunks.push(c));
      req.on("end", () => {
        seen.push({
          method: req.method ?? "",
          url: req.url ?? "",
          headers: req.headers,
          body: Buffer.concat(chunks).toString("utf8"),
        });
        const next = responses.shift() ?? { status: 500, body: "{}" };
        res.writeHead(next.status, { "content-type": "application/json" });
        res.end(next.body);
      });
    });
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    baseURL = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });
  afterAll(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  function host(): GitHubPullRequestHost {
    return new GitHubPullRequestHost({ owner: "acme", repo: "widgets", token: "test-token", baseURL });
  }
  function reset(...r: Array<{ status: number; body: string }>): void {
    seen.length = 0;
    responses = r;
  }

  it("AC-3: findOpen twice and open once call the two endpoints only", async () => {
    reset(
      { status: 200, body: JSON.stringify([{ number: 7, html_url: "https://example.test/acme/widgets/pull/7" }]) },
      { status: 200, body: "[]" },
      { status: 201, body: JSON.stringify({ number: 9, html_url: "https://example.test/acme/widgets/pull/9" }) },
    );
    const h = host();
    const first = await h.findOpen("fix/f-1");
    const second = await h.findOpen("fix/f-2");
    const created = await h.open({ branch: "fix/f-1", base: "main", title: "T", body: "B" });
    expect(first).toEqual({ number: 7, url: "https://example.test/acme/widgets/pull/7" });
    expect(second).toBeUndefined();
    expect(created).toEqual({ number: 9, url: "https://example.test/acme/widgets/pull/9" });
    expect(seen.map((s) => s.method)).toEqual(["GET", "GET", "POST"]);
    for (const s of seen) {
      expect(s.url.split("?")[0]).toBe("/repos/acme/widgets/pulls");
      expect(s.headers["authorization"]).toBe("Bearer test-token");
    }
  });

  it("sends accept and api version headers", async () => {
    reset({ status: 200, body: "[]" });
    await host().findOpen("fix/f-1");
    expect(seen[0]?.headers["accept"]).toBe("application/vnd.github+json");
    expect(seen[0]?.headers["x-github-api-version"]).toBe("2022-11-28");
  });

  it("findOpen queries state=open and head owner:branch", async () => {
    reset({ status: 200, body: "[]" });
    await host().findOpen("fix/f-1");
    const url = new URL(seen[0]?.url ?? "", "http://x");
    expect(url.searchParams.get("state")).toBe("open");
    expect(url.searchParams.get("head")).toBe("acme:fix/f-1");
  });

  it("open posts title, head, base, body, and maintainer_can_modify false", async () => {
    reset({ status: 201, body: JSON.stringify({ number: 3, html_url: "https://example.test/p/3" }) });
    await host().open({ branch: "fix/f-1", base: "main", title: "Title", body: "Body" });
    expect(seen[0]?.method).toBe("POST");
    expect(JSON.parse(seen[0]?.body ?? "{}")).toEqual({
      title: "Title",
      head: "fix/f-1",
      base: "main",
      body: "Body",
      maintainer_can_modify: false,
    });
  });

  it("a 422 throws naming the method and status but not the body text", async () => {
    reset({ status: 422, body: JSON.stringify({ message: "SECRET-BODY-TEXT" }) });
    const err = await host()
      .open({ branch: "fix/f-1", base: "main", title: "T", body: "B" })
      .then(
        () => undefined,
        (e: unknown) => e as Error,
      );
    expect(err).toBeInstanceOf(Error);
    expect(err?.message).toContain("POST");
    expect(err?.message).toContain("422");
    expect(err?.message).not.toContain("SECRET-BODY-TEXT");
    expect(err?.message).not.toContain("test-token");
  });
});
