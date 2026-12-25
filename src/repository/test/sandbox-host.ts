// Sandbox options for the host that runs the tests: a root host drops the check to user 65534.
import { statSync } from "node:fs";
import path from "node:path";
import type { CheckSandboxOptions, SandboxProbe } from "../src/index.ts";
import { probeCheckSandbox } from "../src/index.ts";

export const RUN_AS_TEST_USER = { uid: 65534, gid: 65534 } as const;

export const isRoot = process.getuid?.() === 0;

export function hostSandbox(extra: CheckSandboxOptions = {}): CheckSandboxOptions {
  return isRoot ? { runAs: RUN_AS_TEST_USER, ...extra } : extra;
}

export const sandboxRequired = process.env["REQUIRE_SANDBOX"] === "1";

let probed: SandboxProbe | undefined;

export async function hostProbe(): Promise<SandboxProbe> {
  probed ??= await probeCheckSandbox(hostSandbox());
  return probed;
}

// True when every folder on the path, and the file, lets any user pass or run it.
function openToAll(file: string): boolean {
  try {
    let current = path.resolve(file);
    if ((statSync(current).mode & 0o001) === 0) return false;
    while (path.dirname(current) !== current) {
      current = path.dirname(current);
      if ((statSync(current).mode & 0o001) === 0) return false;
    }
    return true;
  } catch {
    return false;
  }
}

/** A Node binary that the run-as user can start. A root host may keep the test runner's Node in a private folder. */
export function sandboxNode(): string {
  if (!isRoot || openToAll(process.execPath)) return process.execPath;
  const shared = ["/usr/local/bin/node", "/usr/bin/node"].find(openToAll);
  return shared ?? process.execPath;
}
