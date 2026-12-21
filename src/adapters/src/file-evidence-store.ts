import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { EvidencePutResult, EvidenceStore } from "@ravintio/application";

const DIGEST_PATTERN = /^[0-9a-f]{64}$/;

function hasErrorCode(error: unknown, code: string): boolean {
  return typeof error === "object" && error !== null && "code" in error && error.code === code;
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
    try {
      await writeFile(join(this.rootDir, sha256), bytes, { flag: "wx" });
    } catch (error) {
      // The same bytes are already stored under this digest.
      if (!hasErrorCode(error, "EEXIST")) {
        throw error;
      }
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
