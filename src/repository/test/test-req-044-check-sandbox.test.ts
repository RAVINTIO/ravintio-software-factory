// REGRESSION-CANDIDATE: covers the check sandbox command, its limits, its network cut, and the probe
import { execFile } from "node:child_process";
import { promises as fs } from "node:fs";
import http from "node:http";
import net, { type AddressInfo } from "node:net";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { DEFAULT_CHECK_LIMITS, probeCheckSandbox, sandboxCommand } from "../src/index.ts";
import { hostProbe, hostSandbox, isRoot, sandboxNode, sandboxRequired } from "./sandbox-host.ts";

const NAMESPACES = ["unshare", "--user", "--map-root-user", "--mount", "--mount-proc", "--net", "--pid", "--fork", "--kill-child", "--ipc", "--uts", "--"];
const HIDE_GIT = [
  "sh",
  "-c",
  [
    'exec 3<.; c=$(pwd -P); for d in /tmp /var/tmp /run /dev/shm; do if [ -d "$d" ] && [ ! -L "$d" ]; then mount -t tmpfs -o mode=1777 tmpfs "$d" || exit 125; fi; done',
    'mkdir -p "$c" && mount --no-canonicalize --bind /proc/self/fd/3 "$c" && cd "$c" || exit 125; exec 3<&-',
    'if [ -e .git ]; then mount -t tmpfs -o size=1m,mode=000 tmpfs .git || exit 125; fi; unset PWD OLDPWD; exec "$@"',
  ].join("; "),
  "sandbox",
];
const DROP_CAPS = ["setpriv", "--inh-caps=-all", "--bounding-set=-all", "--no-new-privs", "--"];
const PREFIX = [...NAMESPACES.slice(1), ...HIDE_GIT, ...DROP_CAPS];

function run(file: string, args: readonly string[], cwd: string): Promise<{ code: number | null; output: string }> {
  return new Promise((resolve) => {
    execFile(file, [...args], { cwd, env: { PATH: process.env["PATH"] ?? "" }, timeout: 20_000, encoding: "utf8" }, (error, stdout, stderr) => {
      const code = error === null ? 0 : typeof (error as NodeJS.ErrnoException).code === "number" ? Number((error as NodeJS.ErrnoException).code) : null;
      resolve({ code, output: stdout + stderr });
    });
  });
}

describe("req-044 check-sandbox: AC-1 the builder lists the namespaces and limits", () => {
  it("req-044 AC-1 a non-root worker gets unshare, the .git mount, the capability drop, then prlimit and the check", () => {
    const built = sandboxCommand("pnpm", ["test"], { timeoutMs: 60_000, uid: 1000, options: {} });
    expect(built).toEqual({
      file: "unshare",
      args: [...PREFIX, "prlimit", "--cpu=60", "--nproc=256", "--fsize=104857600", "--nofile=1024", "--", "pnpm", "test"],
    });
  });

  it("req-044 AC-1 the defaults are frozen and hold no address space limit", () => {
    expect(DEFAULT_CHECK_LIMITS).toEqual({ processes: 256, fileSizeBytes: 104_857_600, openFiles: 1024, addressSpaceBytes: undefined });
    expect(Object.isFrozen(DEFAULT_CHECK_LIMITS)).toBe(true);
  });

  it("req-044 AC-1 cpu seconds round the timeout up and stay at least 1", () => {
    const cpu = (timeoutMs: number) => sandboxCommand("t", [], { timeoutMs, uid: 1000, options: {} }).args.find((a) => a.startsWith("--cpu="));
    expect(cpu(60_001)).toBe("--cpu=61");
    expect(cpu(1)).toBe("--cpu=1");
    expect(cpu(0)).toBe("--cpu=1");
  });

  it("req-044 AC-1 options set each limit, and an address space limit adds --as", () => {
    const built = sandboxCommand("t", ["a b", "$HOME"], {
      timeoutMs: 1000,
      uid: 1000,
      options: { limits: { cpuSeconds: 5, processes: 9, fileSizeBytes: 7, openFiles: 3, addressSpaceBytes: 8 } },
    });
    expect(built.args.slice(PREFIX.length)).toEqual(["prlimit", "--cpu=5", "--nproc=9", "--fsize=7", "--nofile=3", "--as=8", "--", "t", "a b", "$HOME"]);
  });

  it("req-044 AC-1 tool paths replace the bare names", () => {
    const built = sandboxCommand("t", [], {
      timeoutMs: 1000,
      uid: 1000,
      options: { tools: { unshare: "/opt/u", prlimit: "/opt/p", setpriv: "/opt/s", sh: "/opt/sh" } },
    });
    expect(built.file).toBe("/opt/u");
    expect(built.args).toContain("/opt/p");
    expect(built.args).toContain("/opt/s");
    expect(built.args).toContain("/opt/sh");
    expect(built.args).not.toContain("prlimit");
    expect(built.args).not.toContain("setpriv");
  });

  it.each(["cpuSeconds", "processes", "fileSizeBytes", "openFiles", "addressSpaceBytes"] as const)(
    "req-044 AC-1 a %s limit of 0, a fraction, or a negative throws",
    (name) => {
      for (const bad of [0, 1.5, -1]) {
        expect(() => sandboxCommand("t", [], { timeoutMs: 1000, uid: 1000, options: { limits: { [name]: bad } } })).toThrow(
          `invalid check limit ${name}`,
        );
      }
    },
  );
});

describe("req-044 check-sandbox: AC-2 the check has no network and stays in its limits", () => {
  let dir = "";
  let server: http.Server;
  let port = 0;
  let ready = false;
  let reason = "";

  beforeAll(async () => {
    const probe = await hostProbe();
    ready = probe.kind === "ready";
    reason = probe.kind === "unavailable" ? probe.reason : "";
    dir = await fs.mkdtemp(path.join(os.tmpdir(), "sandbox-044-"));
    await fs.chmod(dir, 0o777);
    server = http.createServer((_req, res) => res.end("open"));
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    port = (server.address() as AddressInfo).port;
  });

  afterAll(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await fs.rm(dir, { recursive: true, force: true });
  });

  it("req-044 AC-2 the host sandbox is ready, or REQUIRE_SANDBOX is off", () => {
    if (!ready && sandboxRequired) expect.fail(`sandbox unavailable and REQUIRE_SANDBOX=1: ${reason}`);
    expect(ready || !sandboxRequired).toBe(true);
  });

  it("req-044 AC-2 loopback and a public address both fail from the check, though loopback answers outside", async (ctx) => {
    if (!ready) ctx.skip();
    const script = `const net=require("node:net");const go=(p,h)=>new Promise(r=>{const s=net.connect(p,h);s.setTimeout(3000);s.on("connect",()=>{s.destroy();r("connected")});s.on("timeout",()=>{s.destroy();r("timeout")});s.on("error",e=>r(e.code))});Promise.all([go(${port},"127.0.0.1"),go(80,"1.1.1.1")]).then(r=>console.log(JSON.stringify(r)));`;
    const outside = await run(process.execPath, ["-e", script], dir);
    expect(JSON.parse(outside.output.trim())[0]).toBe("connected");
    const built = sandboxCommand(sandboxNode(), ["-e", script], { timeoutMs: 20_000, uid: process.getuid?.() ?? 0, options: hostSandbox() });
    const inside = await run(built.file, built.args, dir);
    const [loopback, internet] = JSON.parse(inside.output.trim()) as string[];
    expect(loopback).not.toBe("connected");
    expect(internet).not.toBe("connected");
  });

  it("req-044 AC-2 a loop of 300 forks stops at the process limit", async (ctx) => {
    if (!ready) ctx.skip();
    const loop = "n=0; while [ $n -lt 300 ]; do sleep 5 & n=$((n+1)); done; echo started $n";
    const built = sandboxCommand("sh", ["-c", loop], { timeoutMs: 20_000, uid: process.getuid?.() ?? 0, options: hostSandbox() });
    const result = await run(built.file, built.args, dir);
    expect(result.output).not.toContain("started 300");
    expect(result.output.toLowerCase()).toContain("fork");
  });

  it("req-044 AC-2 a file that the check writes belongs to a non-root host user", async (ctx) => {
    if (!ready) ctx.skip();
    const built = sandboxCommand("sh", ["-c", "echo x > owned.txt"], { timeoutMs: 20_000, uid: process.getuid?.() ?? 0, options: hostSandbox() });
    const result = await run(built.file, built.args, dir);
    expect(result.code).toBe(0);
    expect((await fs.stat(path.join(dir, "owned.txt"))).uid).not.toBe(0);
  });

  it("req-044 AC-2 the check cannot read or write .git, cannot unmount it, and holds no capability", async (ctx) => {
    if (!ready) ctx.skip();
    await fs.mkdir(path.join(dir, ".git", "hooks"), { recursive: true });
    await fs.writeFile(path.join(dir, ".git", "config"), "[core]\n");
    await fs.chmod(path.join(dir, ".git"), 0o777);
    await fs.chmod(path.join(dir, ".git", "hooks"), 0o777);
    const script = [
      "cat .git/config >/dev/null 2>&1 && echo read-config",
      "echo hook > .git/hooks/pre-commit 2>/dev/null && echo wrote-hook",
      "umount .git 2>/dev/null && echo unmounted",
      "grep CapEff /proc/self/status",
      "echo done",
    ].join("; ");
    const built = sandboxCommand("sh", ["-c", script], { timeoutMs: 20_000, uid: process.getuid?.() ?? 0, options: hostSandbox() });
    const result = await run(built.file, built.args, dir);
    expect(result.output).toContain("done");
    expect(result.output).not.toContain("read-config");
    expect(result.output).not.toContain("wrote-hook");
    expect(result.output).not.toContain("unmounted");
    expect(result.output).toMatch(/CapEff:\s+0+\n/);
    await expect(fs.access(path.join(dir, ".git", "hooks", "pre-commit"))).rejects.toThrow();
  });

  it("req-044 AC-2 the check cannot reach a Unix socket under /tmp, and still sees its clone", async (ctx) => {
    if (!ready) ctx.skip();
    const sockets = await fs.mkdtemp(path.join(os.tmpdir(), "ravintio-sock-"));
    await fs.chmod(sockets, 0o755);
    const socket = path.join(sockets, "service.sock");
    const service = net.createServer((c) => c.end("open"));
    await new Promise<void>((resolve) => service.listen(socket, resolve));
    try {
      await fs.chmod(socket, 0o777);
      await fs.writeFile(path.join(dir, "seen.txt"), "x");
      const script = `require("node:fs").readFileSync("seen.txt");const s=require("node:net").connect(${JSON.stringify(socket)});s.on("connect",()=>{console.log("connected");s.destroy()});s.on("error",(e)=>console.log(e.code))`;
      const built = sandboxCommand(sandboxNode(), ["-e", script], { timeoutMs: 20_000, uid: process.getuid?.() ?? 0, options: hostSandbox() });
      const result = await run(built.file, built.args, dir);
      expect(result.code).toBe(0);
      expect(result.output.trim()).toBe("ENOENT");
    } finally {
      await new Promise((resolve) => service.close(resolve));
      await fs.rm(sockets, { recursive: true, force: true });
    }
  });

  it("req-044 AC-2 the check sees only its own processes", async (ctx) => {
    if (!ready) ctx.skip();
    const built = sandboxCommand("sh", ["-c", "ls /proc | grep -c '^[0-9]'"], { timeoutMs: 20_000, uid: process.getuid?.() ?? 0, options: hostSandbox() });
    const result = await run(built.file, built.args, dir);
    expect(Number(result.output.trim())).toBeLessThan(10);
  });
});

describe("req-044 check-sandbox: AC-3 the probe reports the host", () => {
  it("req-044 AC-3 the host probe is ready, unless REQUIRE_SANDBOX is off", async () => {
    const probe = await probeCheckSandbox(hostSandbox());
    if (sandboxRequired) expect(probe).toEqual({ kind: "ready" });
    else expect(["ready", "unavailable"]).toContain(probe.kind);
  });

  it("req-044 AC-3 a missing unshare gives unavailable with a reason", async () => {
    const probe = await probeCheckSandbox(hostSandbox({ tools: { unshare: "/nonexistent/unshare" } }));
    expect(probe.kind).toBe("unavailable");
    if (probe.kind === "unavailable") expect(probe.reason).toMatch(/unshare|ENOENT/);
  });

  it("req-044 AC-3 a root host with no runAs gives unavailable with the refusal", async (ctx) => {
    if (!isRoot) ctx.skip();
    const probe = await probeCheckSandbox({});
    expect(probe).toEqual({ kind: "unavailable", reason: "check sandbox refuses to run as root without runAs" });
  });

  it("req-044 AC-3 the probe removes its scratch folder", async () => {
    const before = (await fs.readdir(os.tmpdir())).filter((n) => n.startsWith("ravintio-probe-"));
    await probeCheckSandbox(hostSandbox());
    // Other test files probe at the same time, so a folder new since before must vanish once their probes end.
    const scratch = async () =>
      (await fs.readdir(os.tmpdir())).filter((n) => n.startsWith("ravintio-probe-") && !before.includes(n));
    await expect.poll(scratch, { timeout: 5000, interval: 100 }).toEqual([]);
  });
});
