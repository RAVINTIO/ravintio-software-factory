// REGRESSION-CANDIDATE: covers the check sandbox command, its limits, its network cut, and the probe
import { execFile } from "node:child_process";
import { promises as fs } from "node:fs";
import http from "node:http";
import type { AddressInfo } from "node:net";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { DEFAULT_CHECK_LIMITS, probeCheckSandbox, sandboxCommand } from "../src/index.ts";
import { hostProbe, hostSandbox, isRoot, sandboxNode, sandboxRequired } from "./sandbox-host.ts";

const NAMESPACES = ["unshare", "--user", "--map-current-user", "--net", "--pid", "--fork", "--kill-child", "--ipc", "--uts", "--"];

function run(file: string, args: readonly string[], cwd: string): Promise<{ code: number | null; output: string }> {
  return new Promise((resolve) => {
    execFile(file, [...args], { cwd, env: { PATH: process.env["PATH"] ?? "" }, timeout: 20_000, encoding: "utf8" }, (error, stdout, stderr) => {
      const code = error === null ? 0 : typeof (error as NodeJS.ErrnoException).code === "number" ? Number((error as NodeJS.ErrnoException).code) : null;
      resolve({ code, output: stdout + stderr });
    });
  });
}

describe("req-044 check-sandbox: AC-1 the builder lists the namespaces and limits", () => {
  it("req-044 AC-1 a non-root worker gets unshare, then prlimit with the defaults, then the check", () => {
    const built = sandboxCommand("pnpm", ["test"], { timeoutMs: 60_000, uid: 1000, options: {} });
    expect(built).toEqual({
      file: "unshare",
      args: [...NAMESPACES.slice(1), "prlimit", "--cpu=60", "--nproc=256", "--fsize=104857600", "--nofile=1024", "--", "pnpm", "test"],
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
    expect(built.args.slice(NAMESPACES.length - 1)).toEqual(["prlimit", "--cpu=5", "--nproc=9", "--fsize=7", "--nofile=3", "--as=8", "--", "t", "a b", "$HOME"]);
  });

  it("req-044 AC-1 tool paths replace the bare names", () => {
    const built = sandboxCommand("t", [], { timeoutMs: 1000, uid: 1000, options: { tools: { unshare: "/opt/u", prlimit: "/opt/p" } } });
    expect(built.file).toBe("/opt/u");
    expect(built.args).toContain("/opt/p");
    expect(built.args).not.toContain("prlimit");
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

  it("req-044 AC-2 the check runs as a non-root user", async (ctx) => {
    if (!ready) ctx.skip();
    const built = sandboxCommand("id", ["-u"], { timeoutMs: 20_000, uid: process.getuid?.() ?? 0, options: hostSandbox() });
    const result = await run(built.file, built.args, dir);
    expect(result.code).toBe(0);
    expect(result.output.trim()).not.toBe("0");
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
    const after = (await fs.readdir(os.tmpdir())).filter((n) => n.startsWith("ravintio-probe-"));
    expect(after).toEqual(before);
  });
});
