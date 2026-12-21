import { createHash } from "node:crypto";
import type { EvidencePutResult, EvidenceStore } from "@ravintio/application";

const DIGEST_PATTERN = /^[0-9a-f]{64}$/;

export class InMemoryEvidenceStore implements EvidenceStore {
  private readonly blobs = new Map<string, Uint8Array>();

  async put(bytes: Uint8Array, _mediaType: string): Promise<EvidencePutResult> {
    const sha256 = createHash("sha256").update(bytes).digest("hex");
    if (!this.blobs.has(sha256)) {
      this.blobs.set(sha256, Uint8Array.from(bytes));
    }
    return { sha256, bytes: bytes.byteLength };
  }

  async get(sha256: string): Promise<Uint8Array | undefined> {
    if (!DIGEST_PATTERN.test(sha256)) {
      throw new Error("invalid-digest");
    }
    const bytes = this.blobs.get(sha256);
    return bytes === undefined ? undefined : Uint8Array.from(bytes);
  }
}
