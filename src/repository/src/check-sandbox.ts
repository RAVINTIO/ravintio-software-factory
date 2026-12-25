import { execFile } from "node:child_process";
import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";

/** Resource limits for one check. `cpuSeconds` defaults to the check timeout in whole seconds. */
export type CheckLimits = {
  readonly cpuSeconds: number;
  readonly processes: number;
  readonly fileSizeBytes: number;
  readonly openFiles: number;
  readonly addressSpaceBytes: number | undefined;
};

export type CheckSandboxOptions = {
  /** The user that a root worker gives the check (ADR-0040). A non-root worker ignores it. */
  readonly runAs?: { readonly uid: number; readonly gid: number };
  readonly limits?: Partial<CheckLimits>;
  /** Paths of the util-linux tools. Each defaults to its bare name on PATH. */
  readonly tools?: { readonly unshare?: string; readonly prlimit?: string; readonly setpriv?: string; readonly sh?: string };
};

export type SandboxProbe = { readonly kind: "ready" } | { readonly kind: "unavailable"; readonly reason: string };

export const DEFAULT_CHECK_LIMITS: Omit<CheckLimits, "cpuSeconds"> = Object.freeze({
  processes: 256,
  fileSizeBytes: 104_857_600,
  openFiles: 1024,
  addressSpaceBytes: undefined,
});

export const ROOT_REFUSAL = "check sandbox refuses to run as root without runAs";

const NAMESPACE_FLAGS = [
  "--user",
  "--map-root-user",
  "--mount",
  "--mount-proc",
  "--net",
  "--pid",
  "--fork",
  "--kill-child",
  "--ipc",
  "--uts",
  "--",
] as const;

// Runs inside the new namespaces, before the capability drop.
// 1. An empty tmpfs covers each folder that commonly holds a Unix socket. A network namespace does not cut a
//    socket with a file path, so this keeps the check away from local services such as PostgreSQL.
// 2. A bind mount puts the clone back at its own path, through the descriptor opened before the cover.
// 3. An empty tmpfs with mode 000 covers .git, so the check can neither read the clone's config nor plant a hook.
const SANDBOX_MOUNTS = [
  'exec 3<.; c=$(pwd -P); for d in /tmp /var/tmp /run /dev/shm; do if [ -d "$d" ] && [ ! -L "$d" ]; then mount -t tmpfs -o mode=1777 tmpfs "$d" || exit 125; fi; done',
  'mkdir -p "$c" && mount --no-canonicalize --bind /proc/self/fd/3 "$c" && cd "$c" || exit 125; exec 3<&-',
  'if [ -e .git ]; then mount -t tmpfs -o size=1m,mode=000 tmpfs .git || exit 125; fi; unset PWD OLDPWD; exec "$@"',
].join("; ");

function limit(name: keyof CheckLimits, value: number): number {
  if (!Number.isInteger(value) || value <= 0) throw new Error(`invalid check limit ${name}`);
  return value;
}

/** Builds the argument list that runs a check in new namespaces and inside its limits (ADR-0039). No shell runs. */
export function sandboxCommand(
  command: string,
  args: readonly string[],
  context: { readonly timeoutMs: number; readonly uid: number; readonly options: CheckSandboxOptions },
): { file: string; args: string[] } {
  const { options } = context;
  const limits = { cpuSeconds: Math.max(1, Math.ceil(context.timeoutMs / 1000)), ...DEFAULT_CHECK_LIMITS, ...options.limits };
  const prlimit = [
    options.tools?.prlimit ?? "prlimit",
    `--cpu=${limit("cpuSeconds", limits.cpuSeconds)}`,
    `--nproc=${limit("processes", limits.processes)}`,
    `--fsize=${limit("fileSizeBytes", limits.fileSizeBytes)}`,
    `--nofile=${limit("openFiles", limits.openFiles)}`,
    ...(limits.addressSpaceBytes === undefined ? [] : [`--as=${limit("addressSpaceBytes", limits.addressSpaceBytes)}`]),
    "--",
    command,
    ...args,
  ];
  const setpriv = options.tools?.setpriv ?? "setpriv";
  const inner = [
    ...NAMESPACE_FLAGS,
    options.tools?.sh ?? "sh",
    "-c",
    SANDBOX_MOUNTS,
    "sandbox",
    setpriv,
    "--inh-caps=-all",
    "--bounding-set=-all",
    "--no-new-privs",
    "--",
    ...prlimit,
  ];
  const unshare = options.tools?.unshare ?? "unshare";
  if (context.uid !== 0) return { file: unshare, args: inner };
  const runAs = options.runAs;
  if (runAs === undefined) throw new Error(ROOT_REFUSAL);
  for (const key of ["uid", "gid"] as const) {
    if (!Number.isInteger(runAs[key]) || runAs[key] <= 0) throw new Error(`invalid runAs ${key}`);
  }
  return {
    file: setpriv,
    args: [`--reuid=${runAs.uid}`, `--regid=${runAs.gid}`, "--clear-groups", "--inh-caps=-all", "--", unshare, ...inner],
  };
}

/** Runs `true` in the sandbox in a scratch folder, and says whether this host can sandbox a check. */
export async function probeCheckSandbox(options: CheckSandboxOptions): Promise<SandboxProbe> {
  let built: { file: string; args: string[] };
  try {
    built = sandboxCommand("true", [], { timeoutMs: 10_000, uid: process.getuid?.() ?? 0, options });
  } catch (error) {
    return { kind: "unavailable", reason: (error as Error).message };
  }
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "ravintio-probe-"));
  try {
    await fs.chmod(dir, 0o755);
    return await new Promise<SandboxProbe>((resolve) => {
      execFile(built.file, built.args, { cwd: dir, env: { PATH: process.env["PATH"] ?? "" }, timeout: 10_000, encoding: "utf8" }, (error, stdout, stderr) => {
        if (error === null) {
          resolve({ kind: "ready" });
          return;
        }
        // execFile gives a number for an exit code, and a string such as ENOENT when the program cannot start.
        const code: unknown = (error as NodeJS.ErrnoException).code;
        const reason =
          typeof code === "number" ? `exit ${String(code)}: ${(stdout + stderr).trim().slice(0, 200)}` : error.message.slice(0, 200);
        resolve({ kind: "unavailable", reason });
      });
    });
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
}
