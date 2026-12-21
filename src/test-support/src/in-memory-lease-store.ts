import type { LeasePutResult, LeaseStore } from "@ravintio/application";
import type { Lease } from "@ravintio/domain";

const copy = <T>(value: T): T => structuredClone(value);

export class InMemoryLeaseStore implements LeaseStore {
  private readonly leases = new Map<string, Lease>();

  async get(findingId: string): Promise<Lease | undefined> {
    const lease = this.leases.get(findingId);
    return lease === undefined ? undefined : copy(lease);
  }

  async put(lease: Lease, expectedToken: string | null): Promise<LeasePutResult> {
    const stored = this.leases.get(lease.findingId);
    const matches = stored === undefined ? expectedToken === null : stored.token === expectedToken;
    if (!matches) {
      return { kind: "conflict" };
    }
    this.leases.set(lease.findingId, copy(lease));
    return { kind: "ok" };
  }

  async remove(findingId: string, token: string): Promise<boolean> {
    const stored = this.leases.get(findingId);
    if (stored === undefined || stored.token !== token) {
      return false;
    }
    this.leases.delete(findingId);
    return true;
  }
}
