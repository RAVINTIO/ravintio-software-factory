import { createHash, randomBytes } from "node:crypto";
import { access, mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { EvidencePutResult, EvidenceStore } from "@ravintio/application";

const DIGEST_PATTERN = /^[0-9a-f]{64}$/;

function hasErrorCode(error: unknown, code: string): boolean {
  return typeof error === "object" && error !== null && "code" in error && error.code === code;
}

async function exists(path: string): Promise<boolean> {
  try {
    await access(path);
    return true;
  } catch (error) {
    if (hasErrorCode(error, "ENOENT")) {
      return false;
    }
    throw error;
  }
}

// Stores each blob as a file named by its digest inside rootDir.
export class FileEvidenceStore implements EvidenceStore {
  private readonly rootDir: string;

  constructor(rootDir: string) {
    this.rootDir = rootDir;
  }

  async put(bytes: Uint8Array, _mediaType: string): Promise<EvidencePutResult> {
    const sha256 = createHash("sha256").update(bytes).digest("hex");
    await mkdir(this.rootDir, { recursive: true });
    const target = join(this.rootDir, sha256);
    if (!(await exists(target))) {
      // Write a temp file first, so a cut-off write never leaves a partial file under the digest.
      const temp = join(this.rootDir, `.tmp-${randomBytes(8).toString("hex")}`);
      await writeFile(temp, bytes, { flag: "wx" });
      await rename(temp, target);
    }
    return { sha256, bytes: bytes.byteLength };
  }

  async get(sha256: string): Promise<Uint8Array | undefined> {
    if (!DIGEST_PATTERN.test(sha256)) {
      throw new Error("invalid-digest");
    }
    try {
      return new Uint8Array(await readFile(join(this.rootDir, sha256)));
    } catch (error) {
      if (hasErrorCode(error, "ENOENT")) {
        return undefined;
      }
      throw error;
    }
  }
}
